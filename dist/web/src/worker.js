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
    await init();
    wasm.listen((watch) => post({ watch }), (progress) => post({ watch: progressOf, progress }));
    // The browser itself only says that it was a "transient reason".
    await navigator.storage.getDirectory().catch(() => {
        throw new Error('This browser keeps no files here. It may be a private window.');
    });
    await wasm.use_opfs(DIRECTORY);
}
let started;
function opened(app) {
    if (!app)
        return undefined;
    const [id, isAdmin, code] = app.about();
    apps.set(++handles, app);
    return { handle: handles, id, isAdmin, code };
}
const without = {
    hasTenant: (dir) => wasm.has_tenant(dir),
    askToJoin: (dir, link, name, password, device) => wasm.ask_to_join(dir, link, name, password, device),
    requestToJoin: (dir, name, password, device) => wasm.request_to_join(dir, name, password, device),
    waitingRequest: (dir) => wasm.waiting_request(dir),
    waitingCode: (dir) => wasm.waiting_code(dir),
    createTenant: (dir, label, name, password) => opened(wasm.create_tenant(dir, label, name, password)),
    openTenant: (dir, password) => opened(wasm.open_tenant(dir, password)),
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
// ---- syncing
const turn = () => new Promise((ok) => setTimeout(ok));
/** One at a time, and `calls` in between. */
let syncs = Promise.resolve();
function sync(on, dbs, number) {
    const mine = { on, isCancelled: false };
    running.add(mine);
    const all = async () => {
        const app = apps.get(on);
        if (!app)
            throw new Error('This tenant is closed.');
        await inTurn(() => app.start_sync(dbs));
        for (;;) {
            // For calls that came meanwhile.
            await turn();
            const result = await inTurn(() => {
                if (!apps.has(on))
                    throw new Error('This tenant was closed.');
                progressOf = number;
                return app.sync_part(PART, mine.isCancelled);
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
self.onmessage = async ({ data }) => {
    const { id, call, args, on } = data;
    try {
        let value;
        if (call === 'cancelSync') {
            for (const sync of running)
                if (sync.on === on)
                    sync.isCancelled = true;
        }
        else if (call === 'sync')
            value = await sync(on, args[0], args[1]);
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
