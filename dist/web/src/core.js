// What the other bindings generate for their platform, for browsers: every call goes to a worker, see line.ts, which is the
// only place where files can be used without waiting, see worker.ts.
import { ask, Held, nextNumber, watchers } from './line.js';
import { MindooError } from '../../react-native/src/mindooError.js';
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
/** The worker says so with the kind of the error. */
export const isPanic = (_) => false;
// ---- before there is a tenant
export const newPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
export const hasTenant = (dir) => ask('hasTenant', [dir]);
export async function setStorage(_, storage) {
    if (storage !== Storage.Encrypted)
        throw new MindooError('In browsers everything is encrypted.', { kind: 'invalid' });
}
export const askToJoin = (dir, link, name, password, device) => ask('askToJoin', [dir, link, name, password, device]);
export const requestToJoin = (dir, name, password, device) => ask('requestToJoin', [dir, name, password, device]);
export const guest = (request) => ask('guest', [request]);
export const waitingRequest = (dir) => ask('waitingRequest', [dir]);
export const waitingCode = (dir) => ask('waitingCode', [dir]);
export const secondsToWait = (dir) => ask('secondsToWait', [dir]);
/** `secret` opens it again. */
async function opened(call, args, dir, secret) {
    const [held, about] = await Held.of(call !== 'openTenant', (core) => core.send(call, args), (core) => core.send('openTenant', [dir, secret.password]));
    return about && new Mindoo(about, held, secret);
}
export const createTenant = async (dir, label, name, password) => (await opened('createTenant', [dir, label, name, password], dir, { password }));
export const openTenant = async (dir, password) => (await opened('openTenant', [dir, password], dir, { password }));
export const enter = (dir, password, server) => opened('enter', [dir, password, server], dir, { password });
export const recover = (dir, password, device, help, server) => opened('recover', [dir, password, device, help, server], dir, { password });
/** What a tenant left in `dir`, without its password. Whoever has it open loses it. */
export const deleteAt = (dir) => ask('deleteAt', [dir]);
/** For an app that keeps the keys itself, see `App::open_with` of the core. It is asked for them again when another tab runs it. */
export async function openWith(dir, keys) {
    const open = async (core) => core.send('openWith', [dir, await keys()]);
    const [held, about] = await Held.of(false, open, open);
    return new Mindoo(about, held);
}
// ---- with one
export class Mindoo {
    constructor(about, held, secret) {
        this.about = about;
        this.held = held;
        this.secret = secret;
    }
    about;
    held;
    secret;
    syncing = new Set();
    ask(call, ...args) {
        return ask(call, args, this.held);
    }
    tenantId = () => this.about.id;
    isAdmin = () => this.about.isAdmin;
    deviceCode = () => this.about.code;
    uniffiDestroy() {
        this.forgetDirect();
        this.held.close();
    }
    label = () => this.ask('label');
    createDoc = (db, fields) => this.ask('createDoc', db, fields);
    doc = (db, id) => this.ask('doc', db, id);
    updateDoc = (db, id, fields) => this.ask('updateDoc', db, id, fields);
    changeDoc = (db, id, update) => this.ask('changeDoc', db, id, update);
    changeDocs = (db, updates) => this.ask('changeDocs', db, updates);
    editDoc = (db, id, steps, since) => this.ask('editDoc', db, id, steps, since);
    text = (db, id, field) => this.ask('text', db, id, field);
    deleteDoc = (db, id) => this.ask('deleteDoc', db, id);
    undeleteDoc = (db, id) => this.ask('undeleteDoc', db, id);
    undeleteDocs = (db, ids) => this.ask('undeleteDocs', db, ids);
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
    walk = (db, design, options) => ViewWalk.of(this.held, [db, design, options]);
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
    openFile = async (db, id, file) => {
        const open = async (core) => core.send('openFile', [db, id, file], await this.held.at(core));
        const [held, { size }] = await Held.of(false, open, open);
        return new FileReader(held, size);
    };
    writeFile = async (db, id, name, mimeType) => new FileWriter((all) => this.addFile(db, id, name, mimeType, all));
    appendFile = async (db, id, file) => new FileWriter((all) => this.ask('appendFile', db, id, file, all).then(() => file));
    removeFile = (db, id, file) => this.ask('removeFile', db, id, file);
    server = () => this.ask('server');
    changePassword = async (old, next) => {
        await this.ask('changePassword', old, next);
        if (this.secret)
            this.secret.password = next;
    };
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
    changes = (db) => Changes.of(this.held, 'changes', db);
    queryChanges = (db, query) => Changes.of(this.held, 'queryChanges', db, query);
    viewChanges = (db, design) => Changes.of(this.held, 'viewChanges', db, design);
    serverChanges = () => Changes.of(this.held, 'serverChanges');
    liveMessages = (db, key) => Messages.of(this.held, db, key);
    sync(device, dbs) {
        const direct = this.direct?.with;
        if (device !== undefined && !direct)
            throw new MindooError('This device is not connected directly.', { kind: 'network' });
        const run = new SyncRun(this.held, dbs, () => this.syncing.delete(run), device === undefined ? undefined : { device, direct: direct });
        this.syncing.add(run);
        return run;
    }
    /** With `carry` the program connects to an address with `iroh:` itself: it gets the address and a frame for a stream of its own. */
    syncOf(db, only, carry) {
        const run = new SyncRun(this.held, [db], () => this.syncing.delete(run), { ...only, isCarried: !!carry }, carry);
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
    readChunks = (db, id, file, entries) => this.ask('readChunks', db, id, file, entries);
    takeDraft = (info) => this.ask('takeDraft', info);
    taken = (what, place) => this.ask('taken', what, place);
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
    /** The watcher starts it again when the core runs in another tab. */
    direct;
    startDirect = async (reach, label) => {
        if (reach !== Reach.Everywhere)
            throw new MindooError('A browser reaches other devices only over the internet, with a relay.', { kind: 'invalid' });
        const how = [label, relay];
        const again = () => this.ask('startDirect', ...how);
        await again();
        this.forgetDirect();
        this.direct = { watcher: nextNumber(), with: how };
        watchers.set(this.direct.watcher, { again });
    };
    stopDirect = async () => {
        if (this.forgetDirect())
            await this.ask('stopDirect');
    };
    forgetDirect() {
        const was = this.direct;
        if (was)
            watchers.delete(was.watcher);
        this.direct = undefined;
        return !!was;
    }
    isDirect = () => this.direct !== undefined;
    devices = () => this.ask('devices');
}
let relay;
/**
 * From now on `startDirect` uses this relay, such as `https://relay.example.com`, instead of those of n0. Only devices with
 * the same one reach each other.
 */
export const useRelay = (address) => void (relay = address);
const noPaths = () => Promise.reject(new MindooError('Browsers have no paths. Use addFile, which takes a File, and openFile or fileAsBlob.', { kind: 'invalid' }));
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
    static async of(on, call, ...args) {
        const number = nextNumber();
        const changes = new Changes(number);
        const again = () => ask(call, [...args, number], on);
        watchers.set(number, { changed: () => changes.news.put(true), again });
        try {
            await again();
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
/** What others send. */
export class Messages {
    constructor(number) {
        this.number = number;
    }
    number;
    waiting = [];
    news = new Latest();
    static async of(on, db, key) {
        const number = nextNumber();
        const messages = new Messages(number);
        const again = () => ask('liveMessages', [db, key, number], on);
        const heard = (message) => {
            // Whoever does not even fetch those does not need more.
            if (messages.waiting.length < 1000)
                messages.waiting.push(message);
            messages.news.put(true);
        };
        watchers.set(number, { heard, again });
        try {
            await again();
        }
        catch (e) {
            watchers.delete(number);
            throw e;
        }
        return messages;
    }
    isStopped = false;
    async next() {
        while (!this.isStopped) {
            if (this.waiting.length > 0)
                return this.waiting.shift();
            if (!(await this.news.next()))
                break;
        }
        return undefined;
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
    constructor(on, dbs, over, only, carry) {
        const number = nextNumber();
        watchers.set(number, { progressed: (p) => this.steps.put(p), carry });
        this.end = ask('sync', [dbs, number, only], on).finally(() => {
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
    constructor(held, size) {
        this.held = held;
        this.length = size;
    }
    held;
    length;
    size = () => this.length;
    read = (start, length) => ask('readFile', [start, length], this.held);
    uniffiDestroy() {
        this.held.close();
    }
}
const MOVES = 'first last next prev nextSibling prevSibling parent firstChild lastChild nextSelected prevSelected goTo goToCursor read'.split(' ');
/** What an operation replaces. The others that mark something add to it. */
const MARKS = {
    select: [],
    expand: [],
    expandToLevel: [],
    selectAll: ['select', 'selectAll', 'setSelection'],
    setSelection: ['select', 'selectAll', 'setSelection'],
    expandAll: ['expand', 'expandToLevel', 'expandAll', 'setExpansion'],
    setExpansion: ['expand', 'expandToLevel', 'expandAll', 'setExpansion'],
};
/** It remembers what it needs to be at the same place with another core. */
export class ViewWalk {
    constructor() { }
    held;
    marks = [];
    at;
    static async of(on, args) {
        const walk = new ViewWalk();
        const open = async (core) => core.send('walk', args, await on.at(core));
        const [held] = await Held.of(false, open, async (core) => {
            const handle = await open(core);
            for (const step of [...walk.marks, ...(walk.at ? [walk.at] : [])])
                await core.send('askWalk', [JSON.stringify(step)], handle);
            return handle;
        });
        walk.held = held;
        return walk;
    }
    async ask(request) {
        const answer = await ask('askWalk', [request], this.held);
        const step = JSON.parse(request);
        const replaced = MARKS[step.op];
        if (replaced)
            this.marks = [...this.marks.filter((m) => !replaced.includes(m.op)), step];
        if (!MOVES.includes(step.op))
            return answer;
        // After it read rows it is at the last one.
        const row = [JSON.parse(answer)].flat().at(-1);
        if (row)
            this.at = row.cursor ? { op: 'goToCursor', cursor: row.cursor } : { op: 'goTo', place: row.place };
        return answer;
    }
    uniffiDestroy() {
        this.held.close();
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
