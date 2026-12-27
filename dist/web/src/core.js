export var Storage;
(function (Storage) {
    Storage[Storage["Encrypted"] = 0] = "Encrypted";
    Storage[Storage["Plain"] = 1] = "Plain";
    Storage[Storage["Files"] = 2] = "Files";
})(Storage || (Storage = {}));
export var Reach;
(function (Reach) {
    Reach[Reach["Everywhere"] = 0] = "Everywhere";
    Reach[Reach["Network"] = 1] = "Network";
    Reach[Reach["Machine"] = 2] = "Machine";
})(Reach || (Reach = {}));
export const takesBlobs = true;
let worker;
let broken;
let count = 0;
const waiting = new Map();
const watchers = new Map();
/** Only this side can start them in every browser, and bundlers find them here. */
let helpers = [];
function hire(core, many) {
    helpers.forEach((h) => h.terminate());
    helpers = Array.from({ length: many }, () => {
        const helper = new Worker(new URL('./helper.js', import.meta.url), { type: 'module', name: 'mindoodb-helper' });
        // Then the core does it alone.
        helper.onerror = (e) => (e.preventDefault(), core.postMessage({ crew: [] }));
        return helper;
    });
    if (!many)
        return;
    const crew = helpers.map((helper) => {
        const { port1, port2 } = new MessageChannel();
        helper.postMessage(undefined, [port1]);
        return port2;
    });
    core.postMessage({ crew }, crew);
}
function start() {
    // Bundlers know this form.
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: 'mindoodb' });
    const end = (e) => {
        broken = e;
        waiting.forEach((w) => w.failed(e));
        waiting.clear();
    };
    w.onerror = (e) => end(new Error(e.message || 'The worker of MindooDB could not be started.'));
    w.onmessage = ({ data }) => {
        if ('hire' in data)
            return hire(w, data.hire);
        if ('watch' in data) {
            const watcher = watchers.get(data.watch);
            if (watcher && 'changed' in watcher)
                watcher.changed();
            else if (watcher && data.progress)
                watcher.progressed(data.progress);
            return;
        }
        const asked = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.error === undefined)
            asked?.done(data.value);
        else {
            const e = new Error(data.error);
            asked?.failed(e);
            // Nothing works after the core itself broke off.
            if (data.isBroken)
                end(e);
        }
    };
    return w;
}
function ask(call, args = [], on, transfer = []) {
    if (broken)
        return Promise.reject(broken);
    worker ??= start();
    const id = ++count;
    return new Promise((done, failed) => {
        waiting.set(id, { done, failed });
        worker.postMessage({ id, call, args, on }, transfer);
    });
}
// ---- before there is a tenant
export const newPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
export const hasTenant = (dir) => ask('hasTenant', [dir]);
export async function setStorage(_, storage) {
    if (storage !== Storage.Encrypted)
        throw new Error('In browsers everything is encrypted.');
}
export const askToJoin = (dir, link, name, password, device) => ask('askToJoin', [dir, link, name, password, device]);
export const requestToJoin = (dir, name, password, device) => ask('requestToJoin', [dir, name, password, device]);
export const waitingRequest = (dir) => ask('waitingRequest', [dir]);
export const waitingCode = (dir) => ask('waitingCode', [dir]);
export const secondsToWait = (dir) => ask('secondsToWait', [dir]);
export const createTenant = async (dir, label, name, password) => new Mindoo(await ask('createTenant', [dir, label, name, password]));
export const openTenant = async (dir, password) => new Mindoo(await ask('openTenant', [dir, password]));
/** For an app that keeps the keys itself, see `App::open_with` of the core. */
/** What a tenant left in `dir`, without its password. Nobody may have it open. */
export const deleteAt = (dir) => ask('deleteAt', [dir]);
export const openWith = async (dir, keys) => new Mindoo(await ask('openWith', [dir, keys]));
export async function enter(dir, password, server) {
    const about = await ask('enter', [dir, password, server]);
    return about && new Mindoo(about);
}
// ---- with one
export class Mindoo {
    constructor(about) {
        this.about = about;
    }
    about;
    syncing = new Set();
    ask(call, ...args) {
        return ask(call, args, this.about.handle);
    }
    tenantId = () => this.about.id;
    isAdmin = () => this.about.isAdmin;
    deviceCode = () => this.about.code;
    uniffiDestroy() {
        void this.ask('close');
    }
    label = () => this.ask('label');
    createDoc = (db, fields) => this.ask('createDoc', db, fields);
    doc = (db, id) => this.ask('doc', db, id);
    updateDoc = (db, id, fields) => this.ask('updateDoc', db, id, fields);
    changeDoc = (db, id, update) => this.ask('changeDoc', db, id, update);
    editDoc = (db, id, steps, since) => this.ask('editDoc', db, id, steps, since);
    text = (db, id, field) => this.ask('text', db, id, field);
    deleteDoc = (db, id) => this.ask('deleteDoc', db, id);
    undeleteDoc = (db, id) => this.ask('undeleteDoc', db, id);
    createDraft = (label) => this.ask('createDraft', label);
    drafts = () => this.ask('drafts');
    draftChanges = (draft, db) => this.ask('draftChanges', draft, db);
    draftDiff = (draft, db, id) => this.ask('draftDiff', draft, db, id);
    commitDraft = (draft, db, docs) => this.ask('commitDraft', draft, db, docs);
    forgetPast = (db, at) => this.ask('forgetPast', db, at);
    discardDraft = (draft, db, docs) => this.ask('discardDraft', draft, db, docs);
    query = (db, query) => this.ask('query', db, query);
    changesSince = (db, after, limit) => this.ask('changesSince', db, after, limit);
    aggregate = (db, query) => this.ask('aggregate', db, query);
    view = (db, design, page) => this.ask('view', db, design, page);
    walk = async (db, design, options) => new ViewWalk(await this.ask('walk', db, design, options));
    setFields = (db, config) => this.ask('setFields', db, config);
    setSearch = (db, config) => this.ask('setSearch', db, config);
    search = (db, words, limit) => this.ask('search', db, words, limit);
    history = (db, id, from, limit) => this.ask('history', db, id, from, limit);
    docAfter = (db, id, change) => this.ask('docAfter', db, id, change);
    restoreDoc = (db, id, change) => this.ask('restoreDoc', db, id, change);
    files = (db, id) => this.ask('files', db, id);
    addFile = (db, id, name, mimeType, content) => this.ask('addFile', db, id, name, mimeType, content instanceof Blob ? content : new Blob([content]));
    addFileFrom = (..._) => noPaths();
    file = (db, id, file) => this.ask('file', db, id, file);
    fileRange = (db, id, file, start, end) => this.ask('fileRange', db, id, file, start, end);
    saveFile = (..._) => noPaths();
    openFile = async (db, id, file) => new FileReader(await this.ask('openFile', db, id, file));
    writeFile = async (db, id, name, mimeType) => new FileWriter((all) => this.addFile(db, id, name, mimeType, all));
    appendFile = async (db, id, file) => new FileWriter((all) => this.ask('appendFile', db, id, file, all).then(() => file));
    removeFile = (db, id, file) => this.ask('removeFile', db, id, file);
    server = () => this.ask('server');
    changePassword = (old, next) => this.ask('changePassword', old, next);
    publish = (url, user, password) => this.ask('publish', url, user, password);
    invite = (label, days, person) => this.ask('invite', label, days, person);
    joinRequests = () => this.ask('joinRequests');
    readRequest = (text) => this.ask('readRequest', text);
    decideJoinRequest = (id, accept) => this.ask('decideJoinRequest', id, accept);
    isApproved = () => this.ask('isApproved');
    waitingDevices = () => this.ask('waitingDevices');
    decideDevice = (id, approve) => this.ask('decideDevice', id, approve);
    databases = () => this.ask('databases');
    deleteDatabase = (db, unsentToo) => this.ask('deleteDatabase', db, unsentToo);
    deleteTenant = (anyway) => this.ask('deleteTenant', anyway);
    canAddDevices = () => this.ask('canAddDevices');
    addOwnDevice = (request) => this.ask('addOwnDevice', request);
    ownDevices = () => this.ask('ownDevices');
    removeOwnDevice = (id) => this.ask('removeOwnDevice', id);
    documents = (db, request) => this.ask('documents', db, request);
    exportDocs = (db, docs) => this.ask('exportDocs', db, docs);
    importDocs = (db, archive) => this.ask('importDocs', db, new Uint8Array(archive));
    manage = (request) => this.ask('manage', request);
    /** The calls of `MindooTenantDirectory`, for a client that uses those. Nothing: there is no such call. */
    directory = (request) => this.ask('directory', request);
    person = (request) => this.ask('person', request);
    pause = () => this.ask('pause');
    changes = (db) => Changes.of(this.about.handle, 'changes', db);
    queryChanges = (db, query) => Changes.of(this.about.handle, 'queryChanges', db, query);
    viewChanges = (db, design) => Changes.of(this.about.handle, 'viewChanges', db, design);
    serverChanges = () => Changes.of(this.about.handle, 'serverChanges');
    sync(device, dbs) {
        if (device !== undefined)
            throw new Error(NOT_DIRECT);
        const run = new SyncRun(this.about.handle, dbs, () => this.syncing.delete(run));
        this.syncing.add(run);
        return run;
    }
    syncOf(db, only) {
        const run = new SyncRun(this.about.handle, [db], () => this.syncing.delete(run), only);
        this.syncing.add(run);
        return run;
    }
    takeKeys = (keys) => this.ask('takeKeys', keys);
    keysSince = (cursor) => this.ask('keysSince', cursor);
    entryMetas = (db, files, doc) => this.ask('entryMetas', db, files, doc);
    entryIds = (db, files) => this.ask('entryIds', db, files);
    entries = (db, files, ids) => this.ask('entries', db, files, ids);
    waitingIds = (db, files) => this.ask('waitingIds', db, files);
    takeReceipts = (db, files, metas) => this.ask('takeReceipts', db, files, metas);
    askStore = (db, files, method, args) => this.ask('askStore', db, files, method, args);
    isGenuine = (db, entry) => this.ask('isGenuine', db, entry);
    refusesFromDevice = (db, entries) => this.ask('refusesFromDevice', db, entries);
    database = (db, request) => this.ask('database', db, request);
    /** Fields and files as one change. `data` has the content of the files, one after the other. */
    writeDoc = (db, id, change, how, data) => this.ask('writeDoc', db, id, change, how, data);
    exportArchive = (db, docs, options) => this.ask('exportArchive', db, docs, options);
    importArchive = (db, files, options, check) => this.ask('importArchive', db, files, options, check);
    takeEntries = (db, files, entries) => this.ask('takeEntries', db, files, entries);
    changedDocs = (db, after, limit) => this.ask('changedDocs', db, after, limit);
    docIds = (db, deleted) => this.ask('docIds', db, deleted);
    docState = (db, id) => this.ask('docState', db, id);
    docStateAt = (db, id, at) => this.ask('docStateAt', db, id, at);
    revisions = (db, id, from, limit) => this.ask('revisions', db, id, from, limit);
    created = (db) => this.ask('created', db);
    unreadable = (db) => this.ask('unreadable', db);
    may = (db, what, id, fields) => this.ask('may', db, what, id, fields);
    createDocWith = (db, options) => this.ask('createDocWith', db, options);
    cancelSync() {
        void this.ask('cancelSync');
    }
    startDirect = async (_, __) => Promise.reject(new Error(NOT_DIRECT));
    stopDirect = async () => { };
    isDirect = () => false;
    devices = async () => [];
}
const NOT_DIRECT = 'Browsers cannot reach other devices directly, only a server.';
const noPaths = () => Promise.reject(new Error('Browsers have no paths. Use addFile, which takes a File, and openFile or fileAsBlob.'));
/** Room for one: whoever is told once looks at everything that changed so far. */
class Latest {
    value;
    wake;
    isOver = false;
    put(it) {
        this.value = { it };
        this.wake?.();
    }
    end() {
        this.isOver = true;
        this.wake?.();
    }
    /** Undefined at the end. What was put before comes first. */
    async next() {
        while (!this.value && !this.isOver)
            await new Promise((ok) => (this.wake = ok));
        const value = this.value;
        this.value = undefined;
        return value;
    }
}
export class Changes {
    constructor(number) {
        this.number = number;
    }
    number;
    news = new Latest();
    static async of(handle, call, ...args) {
        const number = ++count;
        const changes = new Changes(number);
        watchers.set(number, { changed: () => changes.news.put(true) });
        try {
            await ask(call, [...args, number], handle);
        }
        catch (e) {
            watchers.delete(number);
            throw e;
        }
        return changes;
    }
    isStopped = false;
    async next() {
        return !this.isStopped && !!(await this.news.next()) && !this.isStopped;
    }
    async stop() {
        if (this.isStopped)
            return;
        this.isStopped = true;
        watchers.delete(this.number);
        this.news.end();
        await ask('unwatch', [this.number]);
    }
    uniffiDestroy() { }
}
export class SyncRun {
    constructor(handle, dbs, over, only) {
        const number = ++count;
        watchers.set(number, { progressed: (p) => this.steps.put(p) });
        this.end = ask('sync', [dbs, number, only], handle).finally(() => {
            watchers.delete(number);
            this.steps.end();
            over();
        });
        // Whoever asks for the result hears of it.
        this.end.catch(() => { });
    }
    steps = new Latest();
    end;
    async next() {
        return (await this.steps.next())?.it;
    }
    result() {
        return this.end;
    }
    uniffiDestroy() { }
}
export class FileReader {
    constructor({ handle, size }) {
        this.handle = handle;
        this.length = size;
    }
    handle;
    length;
    size = () => this.length;
    read = (start, length) => ask('readFile', [start, length], this.handle);
    uniffiDestroy() {
        void ask('close', [], this.handle);
    }
}
export class ViewWalk {
    constructor(handle) {
        this.handle = handle;
    }
    handle;
    ask = (request) => ask('askWalk', [request], this.handle);
    uniffiDestroy() {
        void ask('close', [], this.handle);
    }
}
/** Collects the pieces first: the browser keeps large blobs on the disk. */
const PART = 16 * 2 ** 20;
export class FileWriter {
    constructor(add) {
        this.add = add;
    }
    add;
    parts = [];
    pieces = [];
    size = 0;
    collect() {
        this.parts.push(new Blob(this.pieces));
        [this.pieces, this.size] = [[], 0];
    }
    async write(bytes) {
        this.pieces.push(bytes);
        this.size += bytes.byteLength;
        if (this.size >= PART)
            this.collect();
    }
    finish() {
        this.collect();
        return this.add(new Blob(this.parts));
    }
    async cancel() {
        this.parts = [];
        this.pieces = [];
    }
    uniffiDestroy() { }
}
