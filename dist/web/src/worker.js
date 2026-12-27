// Runs the core. It does one thing after the other; a sync in parts, so that queries get their turn.
// A request to the server is waited for here: until it is answered, nothing else happens.
import init, * as wasm from '../wasm/mindoodb_wasm.js';
/** Of the files in the browser's private storage. */
const DIRECTORY = 'mindoodb';
/** Milliseconds for a part of a sync. One batch is the least. */
const PART = 100;
/** Files that a call may need at most, and how many are made in one go. */
const ROOM = 48;
const MORE = 128;
/** For another tab, or this page before it was loaded again, to let go of the files. */
const PATIENCE = 5000;
const post = (message, transfer = []) => self.postMessage(message, transfer);
const apps = new Map();
const files = new Map();
const walks = new Map();
/** What ends each watch. */
const watches = new Map();
let handles = 0;
let progressOf = 0;
/** The syncs that run or wait for their turn. */
const running = new Set();
async function start() {
    if (!navigator.storage?.getDirectory)
        throw new Error('This browser has no private files for MindooDB.');
    // As long as this worker lives.
    await new Promise((ok, failed) => {
        const isBusy = () => failed(new Error('MindooDB is open in another tab or window of this browser.'));
        navigator.locks
            .request(DIRECTORY, { signal: AbortSignal.timeout(PATIENCE) }, () => (ok(), new Promise(() => { })))
            .catch(isBusy);
    });
    code = (await init(), init.__wbindgen_wasm_module);
    wasm.check_ahead(HELPERS > 0);
    wasm.listen((watch) => post({ watch }), (progress) => post({ watch: progressOf, progress }));
    // The browser itself only says that it was a "transient reason".
    await navigator.storage.getDirectory().catch(() => {
        throw new Error('This browser keeps no files here. It may be a private window.');
    });
    await wasm.use_opfs(DIRECTORY);
}
let started;
/** Compiled, for the helpers. */
let code;
function opened(app) {
    if (!app)
        return undefined;
    const [id, isAdmin, code] = app.about();
    apps.set(++handles, app);
    return { handle: handles, id, isAdmin, code };
}
const without = {
    hasTenant: (dir) => wasm.has_tenant(dir),
    deleteAt: (dir) => wasm.delete_at(dir),
    askToJoin: (dir, link, name, password, device) => wasm.ask_to_join(dir, link, name, password, device),
    requestToJoin: (dir, name, password, device) => wasm.request_to_join(dir, name, password, device),
    waitingRequest: (dir) => wasm.waiting_request(dir),
    waitingCode: (dir) => wasm.waiting_code(dir),
    secondsToWait: (dir) => wasm.seconds_to_wait(dir),
    createTenant: (dir, label, name, password) => opened(wasm.create_tenant(dir, label, name, password)),
    openTenant: (dir, password) => opened(wasm.open_tenant(dir, password)),
    openWith: (dir, keys) => opened(wasm.open_with(dir, keys)),
    enter: (dir, password, server) => opened(wasm.enter(dir, password, server)),
    unwatch(number) {
        watches.get(number)?.();
        watches.delete(number);
    },
};
const WATCHES = ['changes', 'queryChanges', 'viewChanges'];
function run({ call, args, on }) {
    if (on === undefined)
        return without[call](...args);
    const file = files.get(on);
    if (file) {
        if (call === 'close')
            return files.delete(on), file.free();
        return file.read(args[0], args[1]).buffer;
    }
    const walk = walks.get(on);
    if (walk) {
        if (call === 'close')
            return walks.delete(on), walk.free();
        return walk.ask(args[0]);
    }
    const app = apps.get(on);
    if (!app) {
        if (call === 'close')
            return;
        throw new Error('This tenant is closed.');
    }
    switch (call) {
        case 'close':
            apps.delete(on);
            return app.free();
        case 'serverChanges':
            watches.set(args[0], listen(on, args[0]));
            return;
        case 'walk':
            walks.set(++handles, app.call(call, args));
            return handles;
        case 'openFile': {
            const opened = app.call(call, args);
            files.set(++handles, opened);
            return { handle: handles, size: opened.size() };
        }
    }
    const value = app.call(call, args);
    if (!WATCHES.includes(call))
        return value;
    watches.set(args.at(-1), () => value.free());
}
const turn = () => new Promise((ok) => setTimeout(ok));
/** One at a time, and `calls` in between. */
let syncs = Promise.resolve();
function sync(on, dbs, number, only) {
    const mine = { on, isCancelled: false };
    running.add(mine);
    const all = async () => {
        const app = apps.get(on);
        if (!app)
            throw new Error('This tenant is closed.');
        await inTurn(() => (only ? app.start_sync_of(only.url, dbs[0], only.first, only.last) : app.start_sync(dbs)));
        for (;;) {
            // For calls that came meanwhile, and for answers of the server.
            await turn();
            if (apps.has(on))
                await app.sync_waits();
            const result = await inTurn(() => {
                if (!apps.has(on))
                    throw new Error('This tenant was closed.');
                progressOf = number;
                const result = app.sync_part(PART, mine.isCancelled);
                if (HELPERS > 0)
                    checkAhead();
                return result;
            });
            if (result)
                return result;
        }
    };
    const done = syncs.then(all, all).finally(() => running.delete(mine));
    syncs = done.catch(() => { });
    return done;
}
// ---- news of the server
/** The server says something twice a minute. */
const SILENCE = 75_000;
function listen(on, number) {
    const over = new AbortController();
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    void (async () => {
        let refused;
        for (let pause = 1000; !over.signal.aborted; pause = Math.min(pause * 2, 60_000)) {
            try {
                const address = await inTurn(() => apps.get(on)?.call('newsAddress', [refused]));
                // The server cannot do it, or the tenant was closed.
                if (!address)
                    return;
                const [url, token] = address;
                const quiet = new AbortController();
                const headers = { authorization: `Bearer ${token}`, accept: 'text/event-stream' };
                const answer = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.any([over.signal, quiet.signal]) });
                refused = answer.status === 401 ? token : undefined;
                if (!answer.ok || !answer.body)
                    throw new Error(`HTTP ${answer.status}`);
                const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
                for (let line = '';;) {
                    const timer = setTimeout(() => quiet.abort(), SILENCE);
                    const { value, done } = await reader.read().finally(() => clearTimeout(timer));
                    if (done)
                        break;
                    const lines = (line + value).split(/\r?\n/);
                    line = lines.pop();
                    // Also at the beginning: something may have happened before.
                    if (lines.some((l) => /^event:\s*(hello|change)\s*$/.test(l))) {
                        pause = 500;
                        if (!over.signal.aborted)
                            post({ watch: number });
                    }
                }
            }
            catch {
                // It comes back some time.
            }
            if (!over.signal.aborted)
                await wait(pause);
        }
    })();
    return () => over.abort();
}
// ---- one after the other
let last = Promise.resolve();
/** After what was asked for before. There is room for new files whenever something runs. */
function inTurn(work) {
    const next = last.then(async () => {
        await (started ??= start());
        if (wasm.free_opfs() < ROOM)
            await wasm.reserve_opfs(MORE);
        return work();
    });
    last = next.catch(() => { });
    return next;
}
// ---- helpers
/** Calls that need the fields of all documents of the database they name first. */
const READS = ['query', 'aggregate', 'view', 'walk', 'queryChanges', 'viewChanges'];
const HELPERS = Math.min(4, (navigator.hardwareConcurrency || 2) - 1);
/** They need memory, so they go after so many milliseconds without work. */
const IDLE = 10_000;
let crew;
let arrived;
let asked = 0;
let hands = 0;
let leaving;
/** Whoever waits for a packet. */
const packets = new Map();
function hired({ crew: ports }) {
    if (!ports.length) {
        // One broke. Nobody is asked again.
        crew = Promise.resolve([]);
        packets.forEach((done) => done());
        packets.clear();
    }
    for (const port of ports) {
        port.onmessage = ({ data }) => {
            packets.get(data.id)?.(data.answer);
            packets.delete(data.id);
        };
        port.postMessage({ module: code });
    }
    arrived?.(ports);
}
/** What a helper makes of it, or nothing. */
async function handOver(packet, isChecks = false) {
    crew ??= new Promise((ok) => ((arrived = ok), post({ hire: HELPERS })));
    const ports = await crew;
    if (!ports.length)
        return undefined;
    const id = ++asked;
    return new Promise((ok) => {
        packets.set(id, ok);
        ports[id % ports.length].postMessage({ id, packet, isChecks }, [packet.buffer]);
    });
}
const preparing = new Map();
/** The first query of a large database, or the one after a large sync, reads documents. Helpers do most of that. */
function prepare(on, db) {
    const name = `${on} ${db}`;
    let work = preparing.get(name);
    if (!work)
        preparing.set(name, (work = readAhead(on, db).finally(() => preparing.delete(name))));
    return work;
}
async function readAhead(on, db) {
    const under = [];
    hands++;
    try {
        for (let after, more = true; more || under.length;) {
            if (more) {
                const part = await inTurn(() => apps.get(on)?.ahead(db, after));
                if (!part)
                    more = false;
                else {
                    under.push({ part, answer: handOver(part.packet()) });
                    after = part.next;
                    more = after !== undefined;
                }
            }
            if (!under.length || (more && under.length < 2 * HELPERS))
                continue;
            const { part, answer } = under[0];
            const found = await answer;
            under.shift();
            await inTurn(() => (apps.has(on) ? apps.get(on).take_in(db, part, found) : part.free()));
        }
    }
    catch {
        // Whatever it is, the call itself runs into it, too.
        under.forEach(({ part }) => part.free());
    }
    release();
}
function release() {
    clearTimeout(leaving);
    if (--hands)
        return;
    leaving = setTimeout(async () => {
        if (hands || !(await crew)?.length)
            return;
        crew = undefined;
        post({ hire: 0 });
    }, IDLE);
}
/** So many signatures at a time. For fewer nobody is asked. */
const CHECKS = 250;
/** The sync goes on meanwhile. What has no answer when it is needed, the core checks itself. */
function checkAhead() {
    for (let checks = wasm.to_check(CHECKS); checks; checks = wasm.to_check(CHECKS)) {
        const mine = checks;
        hands++;
        void handOver(mine.packet(), true)
            .then((answer) => inTurn(() => (answer ? mine.checked(answer) : mine.free())))
            .finally(release);
    }
}
self.onmessage = async ({ data }) => {
    if ('crew' in data)
        return hired(data);
    const { id, call, args, on } = data;
    try {
        let value;
        if (HELPERS > 0 && on !== undefined && READS.includes(call))
            await prepare(on, args[0]);
        if (call === 'cancelSync') {
            for (const sync of running)
                if (sync.on === on)
                    sync.isCancelled = true;
        }
        else if (call === 'sync')
            value = await sync(on, args[0], args[1], args[2]);
        else
            value = await inTurn(() => run(data));
        post({ id, value }, value instanceof ArrayBuffer ? [value] : []);
    }
    catch (e) {
        const isBroken = e instanceof WebAssembly.RuntimeError;
        post({ id, error: e instanceof Error ? e.message : String(e), isBroken });
        // It can be tried again: another tab may be closed by then.
        if (apps.size === 0 && !isBroken)
            await started?.catch(() => (started = undefined));
    }
};
