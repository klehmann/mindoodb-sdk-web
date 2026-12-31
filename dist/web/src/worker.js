// Runs the core. It does one thing after the other; a sync in parts, so that queries get their turn.
// A request to the server is waited for here: until it is answered, nothing else happens.
import init, * as wasm from '../wasm/mindoodb_wasm.js';
import { MindooError } from '../../react-native/src/mindooError.js';
import { Direct } from './direct.js';
import { CORE, DIRECTORY, isWrite, PAGE } from './names.js';
/** Milliseconds for a part of a sync. One batch is the least. */
const PART = 100;
/** For a page before to let go of the files. Its lock may go first. */
const PATIENCE = 5000;
/** Of this core. */
const NAME = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const own = (message, transfer = []) => self.postMessage(message, transfer);
let ownPage = '';
/** The pages of other tabs. They get it from here, so that they know what was begun when this page is gone already. */
const pages = new Map();
function post(to, message, transfer = []) {
    const page = pages.get(to);
    if (page)
        page.postMessage(message);
    else
        own(message, transfer);
}
const shared = new Map();
const apps = new Map();
/** The page that has it, and of which tenant it is. */
const owners = new Map();
const files = new Map();
const walks = new Map();
const watches = new Map();
let handles = 0;
let progressOf;
/** The syncs that run or wait for their turn. */
const running = new Set();
function handle(from, of) {
    owners.set(++handles, { from, of });
    return handles;
}
function forgetHandle(on) {
    owners.delete(on);
    files.get(on)?.free();
    files.delete(on);
    walks.get(on)?.free();
    walks.delete(on);
    const s = apps.get(on);
    if (!s)
        return;
    apps.delete(on);
    s.handles.delete(on);
    stopDirect(on, s);
    if (s.handles.size)
        return;
    if (shared.get(s.dir) === s)
        shared.delete(s.dir);
    void s.direct?.then((d) => d.close()).catch(() => { });
    s.app.free();
}
function unwatch(from, number) {
    for (const [n, w] of watches) {
        if (w.from !== from || (number !== undefined && w.number !== number))
            continue;
        watches.delete(n);
        w.end?.();
    }
}
/** A page is not there any more. */
function forget(from) {
    pages.get(from)?.close();
    pages.delete(from);
    unwatch(from);
    for (const sync of running)
        if (owners.get(sync.on)?.from === from)
            sync.cancel();
    for (const [on, owner] of [...owners])
        if (owner.from === from)
            forgetHandle(on);
}
/** Whoever has it open. */
function forgetTenant(s) {
    for (const [n, w] of watches)
        if (w.of === s)
            (watches.delete(n), w.end?.());
    for (const [on, owner] of [...owners])
        if (owner.of === s)
            forgetHandle(on);
}
async function start() {
    if (!navigator.storage?.getDirectory)
        throw new MindooError('This browser has no private files for MindooDB.', { kind: 'storage' });
    code = (await init(), init.__wbindgen_wasm_module);
    wasm.check_ahead(HELPERS > 0);
    wasm.listen((watch) => {
        const w = watches.get(watch);
        if (w)
            post(w.from, { watch: w.number });
    }, (progress) => progressOf && post(progressOf.from, { watch: progressOf.number, progress }));
    // The browser itself only says that it was a "transient reason".
    await navigator.storage.getDirectory().catch(() => {
        throw new MindooError('This browser keeps no files here. It may be a private window.', { kind: 'storage' });
    });
    for (const began = Date.now();;) {
        try {
            return await wasm.use_opfs(DIRECTORY);
        }
        catch (e) {
            if (Date.now() - began > PATIENCE)
                throw e;
            await new Promise((ok) => setTimeout(ok, 50));
        }
    }
}
/** The core's errors have the fields, see `err` in `crates/wasm`. */
function problem(e) {
    if (e instanceof WebAssembly.RuntimeError)
        return { message: wasm.last_panic() ?? e.message, kind: 'bug' };
    if (!(e instanceof Error))
        return { message: String(e), kind: 'other' };
    const { message, kind = 'other', retryAfter, attemptsLeft, isLocked } = e;
    return { message, kind, retryAfter, attemptsLeft, isLocked };
}
/** The files go with it. */
function leave(why = {}) {
    own({ over: true, ...why });
    self.close();
}
let tellKnown = (_) => { };
/** To its own page, which must not take it for another one. */
const known = new Promise((ok) => (tellKnown = ok));
/** As long as this worker lives. When it is the first of all, it runs the core. */
void navigator.locks.request(DIRECTORY, async () => {
    try {
        await start();
    }
    catch (e) {
        return leave({ failed: problem(e) });
    }
    own({ leads: NAME });
    ownPage = await known;
    await new Promise((ok) => void navigator.locks.request(CORE + NAME, () => (ok(), new Promise(() => { }))));
    own({ isOpen: true });
    return new Promise(() => { });
});
/** Compiled, for the helpers. */
let code;
/** What the page gets of an open tenant. */
function use(s, from) {
    const [id, isAdmin, code] = s.app.about();
    const on = handle(from, s);
    s.handles.add(on);
    apps.set(on, s);
    return { handle: on, id, isAdmin, code };
}
function opened(from, dir, secret, open) {
    const there = shared.get(dir);
    if (there?.secret === secret)
        return use(there, from);
    const app = open();
    if (!app)
        return undefined;
    const s = { app, dir, secret, handles: new Set(), open: new Set() };
    shared.set(dir, s);
    return use(s, from);
}
const without = {
    hasTenant: (_, dir) => wasm.has_tenant(dir),
    deleteAt(_, dir) {
        const there = shared.get(dir);
        if (there)
            forgetTenant(there);
        return wasm.delete_at(dir);
    },
    askToJoin: (_, dir, link, name, password, device) => wasm.ask_to_join(dir, link, name, password, device),
    requestToJoin: (_, dir, name, password, device) => wasm.request_to_join(dir, name, password, device),
    guest: (_, request) => wasm.guest(request),
    waitingRequest: (_, dir) => wasm.waiting_request(dir),
    waitingCode: (_, dir) => wasm.waiting_code(dir),
    secondsToWait: (_, dir) => wasm.seconds_to_wait(dir),
    createTenant(from, dir, label, name, password) {
        const app = wasm.create_tenant(dir, label, name, password);
        return opened(from, dir, password, () => app);
    },
    openTenant: (from, dir, password) => opened(from, dir, password, () => wasm.open_tenant(dir, password)),
    openWith(from, dir, text) {
        // One tab may know more keys of this person than another one.
        const { keys, userKey: _, selfGrant: __, ...who } = JSON.parse(text);
        const there = shared.get(dir);
        const got = opened(from, dir, JSON.stringify(who), () => wasm.open_with(dir, text));
        // The other tab may not know all of them.
        if (there && shared.get(dir) === there)
            there.app.call('takeKeys', [JSON.stringify(keys)]);
        return got;
    },
    enter: (from, dir, password, server) => opened(from, dir, password, () => wasm.enter(dir, password, server)),
    recover: (from, dir, password, device, help, server) => opened(from, dir, password, () => wasm.recover(dir, password, device, help, server)),
    unwatch: (from, number) => unwatch(from, number),
};
const WATCHES = ['changes', 'queryChanges', 'viewChanges'];
function run({ call, args, on, from }) {
    if (on === undefined)
        return without[call](from, ...args);
    if (call === 'close')
        return forgetHandle(on);
    const file = files.get(on);
    if (file)
        return file.read(args[0], args[1]).buffer;
    const walk = walks.get(on);
    if (walk)
        return walk.ask(args[0]);
    const s = apps.get(on);
    if (!s)
        throw new Error('This tenant is closed.');
    const { app } = s;
    switch (call) {
        case 'stopDirect':
            return stopDirect(on, s);
        case 'changePassword':
            app.call(call, args);
            s.secret = args[1];
            return;
        case 'deleteTenant':
            app.call(call, args);
            // Whoever opens it now gets another one.
            shared.delete(s.dir);
            return;
        case 'walk': {
            const walk = app.call(call, args);
            const mine = handle(from, s);
            walks.set(mine, walk);
            return mine;
        }
        case 'openFile': {
            const file = app.call(call, args);
            const mine = handle(from, s);
            files.set(mine, file);
            return { handle: mine, size: file.size() };
        }
    }
    const isServer = call === 'serverChanges' || call === 'liveMessages';
    if (!isServer && !WATCHES.includes(call))
        return app.call(call, args);
    const number = args.at(-1);
    const watch = { from, number, of: s };
    const mine = ++handles;
    watches.set(mine, watch);
    try {
        if (isServer)
            watch.end = listen(on, watch, call === 'liveMessages' ? { db: args[0], key: args[1] } : undefined);
        else {
            const guard = app.call(call, [...args.slice(0, -1), mine]);
            watch.end = () => guard.free();
        }
    }
    catch (e) {
        watches.delete(mine);
        throw e;
    }
}
const turn = () => new Promise((ok) => setTimeout(ok));
/** One at a time, and `calls` in between. */
let syncs = Promise.resolve();
function sync(from, on, dbs, number, only) {
    let [isCancelled, cancel] = [false, () => { }];
    const cancelled = new Promise((ok) => (cancel = () => ((isCancelled = true), ok())));
    const mine = { on, cancel };
    running.add(mine);
    const all = async () => {
        const of = apps.get(on);
        if (!of)
            throw new Error('This tenant is closed.');
        const { app } = of;
        // This core may be a new one.
        if (only && 'direct' in only && !of.open.has(on))
            await startDirect(on, ...only.direct);
        await inTurn(() => {
            if (!only)
                return app.start_sync(dbs);
            if ('direct' in only)
                return app.start_sync_device(only.device, dbs);
            app.start_sync_of(only.url, only.who, only.device, dbs[0], only.first, only.last);
        });
        const bring = (q) => (only && 'isCarried' in only && only.isCarried ? carry(from, number, q) : endpoint(of).then((d) => d.ask(q)));
        for (;;) {
            // For calls that came meanwhile, and for answers of the server.
            await turn();
            if (apps.has(on))
                await app.sync_waits();
            const result = await inTurn(() => {
                if (!apps.has(on))
                    throw new Error('This tenant was closed.');
                progressOf = { from, number };
                const result = app.sync_part(PART, isCancelled);
                if (HELPERS > 0)
                    checkAhead();
                return result;
            });
            if (result)
                return result;
            const question = apps.has(on) && app.question();
            if (!question)
                continue;
            // Others get their turn until it is there.
            const [answer, error] = await Promise.race([
                cancelled.then(() => [undefined, 'cancelled']),
                bring(question).then((a) => [a, undefined], (e) => [undefined, e instanceof Error ? e.message : String(e)]),
            ]);
            await inTurn(() => apps.has(on) && app.take_answer(answer, error));
        }
    };
    const done = syncs.then(all, all).finally(() => running.delete(mine));
    syncs = done.catch(() => { });
    return done;
}
// ---- direct connections
function endpoint(s, relay) {
    if (!s.direct) {
        const direct = (s.direct = inTurn(() => s.app.endpoint_key()).then((key) => Direct.start(key, relay)));
        direct.catch(() => s.direct === direct && (s.direct = undefined));
    }
    return s.direct;
}
async function startDirect(on, label, relay) {
    const s = apps.get(on);
    if (!s)
        throw new Error('This tenant is closed.');
    const direct = await endpoint(s, relay);
    await inTurn(() => {
        if (!apps.has(on))
            throw new Error('This tenant was closed.');
        s.app.start_direct(direct.id(), label);
        s.open.add(on);
        if (s.isServed)
            return;
        s.isServed = true;
        direct.serve((peer, frame) => inTurn(() => {
            if (!s.open.size)
                throw new MindooError('This device is not connected directly.', { kind: 'network' });
            return s.app.reply(peer, frame);
        }));
    });
}
/** When nobody wants it any more. The endpoint stays for syncs, but answers nobody. */
function stopDirect(on, s) {
    if (s.open.delete(on) && !s.open.size)
        s.app.stop_direct();
}
const carried = new Map();
let carries = 0;
function carry(from, watch, question) {
    const id = ++carries;
    const answer = new Promise((done, failed) => carried.set(id, { done, failed }));
    post(from, { watch, carry: { id, question } });
    return answer.finally(() => carried.delete(id));
}
// ---- news of the server
/** The server says something twice a minute. */
const SILENCE = 75_000;
/** With `live` for the messages of a database, otherwise for what is new. */
function listen(on, { from, number, of }, live) {
    if (of.app.call('server', []) == null)
        throw new MindooError('no server is set', { kind: 'noServer' });
    const over = new AbortController();
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    void (async () => {
        let refused;
        for (let pause = 1000; !over.signal.aborted; pause = Math.min(pause * 2, 60_000)) {
            try {
                const address = await inTurn(() => {
                    const [what, args] = live ? ['liveAddress', [live.db, refused]] : ['newsAddress', [refused]];
                    return apps.get(on)?.app.call(what, args);
                });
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
                let kind = '';
                for (let line = '';;) {
                    const timer = setTimeout(() => quiet.abort(), SILENCE);
                    const { value, done } = await reader.read().finally(() => clearTimeout(timer));
                    if (done)
                        break;
                    const lines = (line + value).split(/\r?\n/);
                    line = lines.pop();
                    const events = lines.flatMap((l) => /^event:\s*(\w+)\s*$/.exec(l)?.[1] ?? []);
                    if (events.includes('hello'))
                        pause = 500;
                    if (live) {
                        for (const l of lines) {
                            if (l === '')
                                kind = '';
                            else if (l.startsWith('event:'))
                                kind = l.slice(6).trim();
                            else if (kind === 'live' && l.startsWith('data:')) {
                                const message = await inTurn(() => apps.get(on)?.app.call('openLive', [live.db, live.key, l.slice(5).trim()]));
                                if (message && !over.signal.aborted)
                                    post(from, { watch: number, message });
                            }
                        }
                        // Also at the beginning: something may have happened before.
                    }
                    else if (events.some((e) => e === 'hello' || e === 'change')) {
                        if (!over.signal.aborted)
                            post(from, { watch: number });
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
/** After what was asked for before. */
function inTurn(work) {
    const next = last.then(work);
    last = next.catch(() => { });
    return next;
}
// ---- helpers
/** Calls that need the fields of all documents of the database they name first. */
const READS = ['query', 'aggregate', 'view', 'walk', 'queryChanges', 'viewChanges'];
/** Phones end a page that takes too much memory. Only Chromium says how much there is; an iPad says it is a Mac. */
const isSmall = (navigator.deviceMemory ?? 8) <= 4 || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent);
const HELPERS = Math.min(isSmall ? 2 : 4, (navigator.hardwareConcurrency || 2) - 1);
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
    crew ??= new Promise((ok) => ((arrived = ok), own({ hire: HELPERS })));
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
                const part = await inTurn(() => apps.get(on)?.app.ahead(db, after));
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
            await inTurn(() => (apps.has(on) ? apps.get(on).app.take_in(db, part, found) : part.free()));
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
        own({ hire: 0 });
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
async function answer(data) {
    const { id, call, args, on, from } = data;
    try {
        let value;
        if (HELPERS > 0 && on !== undefined && READS.includes(call))
            await prepare(on, args[0]);
        if (isLeaving)
            return;
        if (call === 'cancelSync') {
            for (const sync of running)
                if (sync.on === on)
                    sync.cancel();
        }
        else if (call === 'sync')
            value = await sync(from, on, args[0], args[1], args[2]);
        else if (call === 'startDirect')
            await startDirect(on, ...args);
        else if (call === 'carried') {
            const [id, frame, error] = args;
            if (frame)
                carried.get(id)?.done(frame);
            else
                carried.get(id)?.failed(new Error(error ?? 'no answer'));
        }
        else {
            const isIgnored = await inTurn(() => {
                if (isLeaving)
                    return true;
                if (isWrite(call))
                    post(from, { id, isBegun: true });
                value = run(data);
            });
            if (isIgnored)
                return;
        }
        post(from, { id, value }, value instanceof ArrayBuffer ? [value] : []);
    }
    catch (e) {
        const error = problem(e);
        post(from, { id, error });
        // Nothing works any more. Another tab can start again.
        if (e instanceof WebAssembly.RuntimeError)
            leave(pages.has(from) ? {} : { broken: error });
    }
}
/** Nothing new is begun. Whoever asked asks the next one. */
let isLeaving = false;
self.onmessage = ({ data }) => {
    if ('crew' in data)
        return hired(data);
    if ('page' in data)
        return tellKnown(data.page);
    if (!('leave' in data)) {
        if (data.from !== ownPage && !pages.has(data.from)) {
            pages.set(data.from, new BroadcastChannel(PAGE + data.from));
            void navigator.locks.request(PAGE + data.from, () => void inTurn(() => forget(data.from)));
        }
        return void answer(data);
    }
    isLeaving = true;
    void last.then(() => leave());
};
