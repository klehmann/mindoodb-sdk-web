import * as core from '#core';
import { manage } from './administration.js';
import { follow } from './follow.js';
import { agentOf, agentRuns, encodeHistoryQuery, encodeRange, encodeRuns, encodeSetup, entriesOf, groupOf, historyRows, markOf, setupOf, trendPoints, } from './history.js';
import { LiveChannel } from './live.js';
import { MergedList, rowOf, ViewNavigator } from './navigator.js';
import { encodeQuery } from './query.js';
import { Edits, encodeValues } from './values.js';
const buffer = (b) => (b.byteLength === b.buffer.byteLength ? b.buffer : b.slice().buffer);
const bytes = (b) => new Uint8Array(b);
/** A file that is open. It stays as it is now, whatever happens to its document. */
export class ReadableFile {
    /** @internal */
    constructor(core) {
        this.core = core;
        this.size = core.size();
    }
    core;
    size;
    /** At most `count` bytes from `start` on: fewer at the end of the file, none behind it. */
    async read(start, count) {
        return bytes(await this.core.read(start, count));
    }
    /** The rest of the file, read as fast as somebody takes the pieces. */
    async *pieces(start = 0) {
        for (let at = start; at < this.size;) {
            const piece = await this.read(at, 256 * 1024);
            at += piece.length;
            yield piece;
        }
    }
    close() {
        this.core.uniffiDestroy();
    }
}
/** One database of a tenant. `T` is what its documents look like, if they are all alike. */
export class Database {
    /** @internal */
    constructor(core, name) {
        this.core = core;
        this.name = name;
    }
    core;
    name;
    // ---- documents
    /**
     * Returns the id of the new document. With `readers` only they and the person at this device can read it, not even
     * the administrator. They are people of the tenant, by their names. Or with a `key`, all who have that one: see
     * `Tenant.keys`. With `idPrefix` the id starts with it and `_`: small letters and digits, a letter first, at most ten.
     * For databases with several kinds of documents, see `idPrefix` of {@link Query}.
     */
    create(fields, { readers, key, idPrefix } = {}) {
        if (readers || key !== undefined || idPrefix !== undefined)
            return this.ask('create', { fields: JSON.parse(encodeValues(fields)), readers, key, idPrefix });
        return this.core.createDoc(this.name, encodeValues(fields));
    }
    /** Undefined if there is no such document. */
    async document(id) {
        return parsed(await this.core.doc(this.name, id));
    }
    /** Sets these fields and leaves the others alone. `null` takes one away. */
    update(id, fields) {
        return this.core.updateDoc(this.name, id, encodeValues(fields));
    }
    /**
     * Several changes as one, all or nothing:
     *
     * ```ts
     * await films.edit(id, (film) => film.set('title', 'The Sea').add('likes').append('tags', 'blue'));
     * ```
     * `since` is the text that was on the screen: what others wrote in the meantime stays.
     */
    async edit(id, change, since) {
        const edits = new Edits();
        change(edits);
        await this.core.editDoc(this.name, id, encodeValues(edits.steps), since?.version);
    }
    /** A text to be edited. Undefined if there is no such document. */
    async text(id, field) {
        return parsed(await this.core.text(this.name, id, JSON.stringify(field)));
    }
    /** `applyDocumentUpdate` of mindoodb for Node.js and browsers. {@link edit} is easier. */
    change(id, update) {
        return this.core.changeDoc(this.name, id, JSON.stringify(update));
    }
    /**
     * The same for many documents, by id, much faster than one by one. They are written in parts, in this order; of a part
     * where one fails nothing is written.
     */
    async changeAll(updates) {
        return JSON.parse(await this.core.changeDocs(this.name, JSON.stringify(updates)));
    }
    delete(id) {
        return this.core.deleteDoc(this.name, id);
    }
    undelete(id) {
        return this.core.undeleteDoc(this.name, id);
    }
    /** The same for many documents, written like in {@link changeAll}. Skipped are also those that are not deleted. */
    async undeleteAll(ids) {
        return JSON.parse(await this.core.undeleteDocs(this.name, JSON.stringify(ids)));
    }
    /**
     * Whether the person at this device may do it, without doing it: for a button that is missing otherwise. `create`
     * with the fields, others with the id of the document, `change` also with the fields that change. Without them it is
     * about any document, and rules with conditions are left out.
     */
    can(what, { id, fields } = {}) {
        return manage(this.core, { do: 'can', operation: what, database: this.name, id, fields: fields && JSON.parse(encodeValues(fields)) });
    }
    async ask(what, more) {
        return JSON.parse(await this.core.documents(this.name, JSON.stringify({ do: what, ...more })));
    }
    // ---- who may read
    /** Undefined if everybody can read it who can read the database. */
    async readers(id) {
        return (await this.ask('readers', { id })) ?? undefined;
    }
    /** They can read all of it from now on, with its history and files. Only for documents that have readers. */
    async addReaders(id, ...readers) {
        await this.ask('addReaders', { id, readers });
    }
    /** They keep what they have, but cannot read what is written from now on. */
    async removeReaders(id, ...readers) {
        await this.ask('removeReaders', { id, readers });
    }
    // ---- copies
    /**
     * Copies a document into this or another database, also one of another tenant that is open. Returns the id of the
     * copy. `keepId`: if it is there already, both are merged. `history`: with all changes, and not only as it is now.
     * `readers`: as in {@link create}.
     */
    copy(id, to, options = {}) {
        const { keepId = false, history = false, readers } = options;
        return this.ask('copy', { id, to: to.name, tenant: to.core.tenantId(), sameId: keepId, history, readers });
    }
    /** Documents with their history and files, for a file of your own. It is not encrypted: whoever has it can read them. */
    async exportDocuments(ids) {
        return bytes(await this.core.exportDocs(this.name, ids));
    }
    /** Takes in what {@link exportDocuments} returned and returns the ids. What is there already is merged with it. */
    importDocuments(archive) {
        return this.core.importDocs(this.name, buffer(archive));
    }
    // ---- earlier, and at the same time
    /**
     * The database as it was, only for reading. Dates are what the devices said when they wrote; with `confirmed` only
     * what a server had received by then counts.
     */
    asOf(date, { confirmed = false } = {}) {
        return new Database(this.core, `past${confirmed ? '.trusted' : ''}:${date.getTime()}/${this.name}`);
    }
    /** Fields that nobody has decided about yet. Setting such a field decides. Texts and counters merge and have none. */
    async conflicts(id) {
        const all = await this.ask('conflicts', { id });
        return all.map(({ field, at, values }) => ({ field, date: new Date(at), values }));
    }
    // ---- words in files
    /**
     * Asks the app for the words in files it has not read yet, such as PDFs, so that {@link search} finds them. For
     * databases with `enableSearch([], { files: true })`, before searching or after a sync. `text` returns undefined if
     * there is nothing to read. If it fails, the file comes again the next time; returns how many those are.
     */
    async readFiles(text) {
        for (let after = '', left = 0;;) {
            const files = await this.ask('unreadFiles', { after, limit: 50 });
            if (!files.length)
                return left;
            for (const { attachmentId: id, ...file } of files) {
                after = id;
                try {
                    await this.ask('takeFileText', { file: id, text: await text({ ...file, id }) });
                }
                catch {
                    left++;
                }
            }
        }
    }
    // ---- queries
    /**
     * ```ts
     * await db.query({ filter: gt(field('likes'), 10), sortBy: [{ field: 'title' }], limit: 20 });
     * ```
     */
    async query(query = {}) {
        const { rows } = JSON.parse(await this.core.query(this.name, encodeQuery(query)));
        return rows.map(({ docId, fields, nearness, distance, includes, related }) => ({
            id: docId,
            fields,
            ...(nearness === undefined ? {} : { nearness }),
            ...(distance === undefined ? {} : { distance }),
            ...(includes === undefined ? {} : { includes }),
            ...(related === undefined ? {} : { related }),
        }));
    }
    /**
     * The result now and after every change, until somebody calls what this returns. In a component
     * `useQuery` is easier.
     */
    observe(query, show, failed) {
        return follow(() => this.core.queryChanges(this.name, encodeQuery(query)), async (stopped) => {
            const rows = await this.query(query);
            if (!stopped())
                show(rows);
        }, { now: true, failed });
    }
    /** Something changed, here or by a sync. */
    onChange(changed, failed) {
        return follow(() => this.core.changes(this.name), changed, { failed });
    }
    /**
     * Messages to whoever uses this database right now, such as "is typing" or who looks at what. The server passes them on
     * encrypted, and nobody keeps them: what has to last belongs in a document. With `key`, one of `Tenant.keys`, only
     * those get them who listen with the same one.
     *
     * ```ts
     * const live = team.database('chat').live();
     * const stop = live.onMessage(({ from, kind, data }) => console.log(from, kind, data));
     * await live.send('typing', { room: 'lobby' });
     * ```
     */
    live({ key } = {}) {
        return new LiveChannel(this.core, this.name, key);
    }
    /**
     * The documents that changed since the last time, each once and as it is now, to keep something else up
     * to date, such as a search index of the system or a server of your own. Keep `next` for the next time;
     * it is only good for the database on this device. Without `since` all documents come.
     */
    async changedDocuments({ since, limit = 200 } = {}) {
        const { docs, next, more } = JSON.parse(await this.core.changesSince(this.name, since, limit));
        return { docs: docs.map(({ docId, at, ...d }) => ({ ...d, id: docId, date: new Date(at) })), next, more };
    }
    /** Totals by groups. `total` is how many documents there are in all of them. */
    async aggregate(query) {
        return JSON.parse(await this.core.aggregate(this.name, JSON.stringify(query)));
    }
    /**
     * A page of documents below categories. `design` is as in `queryView` of mindoodb. The rows stay on
     * this device, so the next time only reads what changed. Views that nobody asks for any more go by
     * themselves.
     */
    async view(design, page = {}) {
        const asked = { toggled: [], allOpen: false, category: null, after: null, count: 50, ...page };
        const { rows, next } = JSON.parse(await this.core.view(this.name, JSON.stringify(design), JSON.stringify(asked)));
        return { rows: rows.map(rowOf), next };
    }
    /**
     * To go through a view step by step. `category`: only what is below it; it may also come later. `ids`: only
     * these documents and the categories they are in.
     */
    async navigate(design, options = {}) {
        return new ViewNavigator(await this.core.walk(this.name, JSON.stringify(design), JSON.stringify(options)));
    }
    /** The documents of several categories as one list, sorted as in the view: `[['Spain'], ['France', 'Paris']]`. */
    async merge(design, categories, { ids } = {}) {
        return new MergedList(await this.core.walk(this.name, JSON.stringify(design), JSON.stringify({ merge: categories, ids })));
    }
    /** The page now and after every change, until somebody calls what this returns. Easier: `useView`. */
    observeView(design, page, show, failed) {
        return follow(() => this.core.viewChanges(this.name, JSON.stringify(design)), async (stopped) => {
            const rows = await this.view(design, page);
            if (!stopped())
                show(rows);
        }, { now: true, failed });
    }
    /**
     * `fields` inside of others that queries can ask for on this device, such as `address.city`; the others are
     * always there. `indexes` make queries fast in databases with very many documents, each for an order or for
     * places: `[['state', 'date'], ['lat', 'lng']]`. To be said at each start.
     */
    enableQueries(fields = [], { indexes = [] } = {}) {
        return this.core.setFields(this.name, JSON.stringify({ include: fields, indexes }));
    }
    /**
     * Which fields can be searched on this device; none stands for all. To be said at each start. `vectors` are fields for
     * {@link Near}. Without others only these are searched. `files`: also the words in files, which the app reads with
     * {@link readFiles}.
     */
    enableSearch(fields = [], { vectors = [], files = false } = {}) {
        return this.core.setSearch(this.name, JSON.stringify({ include: fields, vectors, attachments: files, enabled: files }));
    }
    /** The best documents first. */
    async search(words, limit = 50) {
        const hits = JSON.parse(await this.core.search(this.name, words, limit));
        return hits.map((h) => ({ id: h.docId, score: h.score }));
    }
    // ---- history
    /** Changes of a document, the oldest first. */
    async history(id, from = 0, limit = 50) {
        const { changes, next } = JSON.parse(await this.core.history(this.name, id, from, limit));
        const one = ({ at, attribution, ...c }) => ({ ...c, date: new Date(at), ...(attribution ? { agent: agentOf(attribution) } : {}) });
        return { changes: changes.map(one), next };
    }
    /** The document as it was after a change. */
    async documentAfter(id, change) {
        return parsed(await this.core.docAfter(this.name, id, change.id));
    }
    /** The document reads as it did after a change. What came in between stays in its history. */
    restore(id, change) {
        return this.core.restoreDoc(this.name, id, change.id);
    }
    /**
     * The same database for an agent that acts for the person at this device: all that is written with it says so, also
     * files and what is deleted. Others see it in the {@link history}. Works with a database of a draft, too. It says what
     * your program claims; the signature is still that of this device.
     *
     * ```ts
     * await deals.asAgent({ via: 'mcp', model: 'large-1', runId }).update(id, { state: 'won' });
     * ```
     */
    asAgent(agent) {
        return new Database(this.core, `agent:${markOf(agent)}/${this.name}`);
    }
    // ---- history of all documents
    /** Undefined if there is no history index. */
    async historySetup() {
        return setupOf(await this.ask('historySetup', {}));
    }
    /**
     * Says which fields have a history index, for everybody and also for what was written before: each device builds its
     * own when somebody asks. What follows here needs it. `null` removes it.
     */
    async setHistorySetup(setup) {
        await this.ask('setHistorySetup', { setup: setup && encodeSetup(setup) });
    }
    /** The values that fields had, with who set them and how long they were there. */
    async queryHistory(query = {}) {
        return historyRows(await this.ask('queryHistory', { query: encodeHistoryQuery(query) }));
    }
    /** What agents did, one entry for each request. Finds those that were marked with {@link asAgent}. */
    async agentRuns(query = {}) {
        return agentRuns(await this.ask('agentRuns', { query: encodeRuns(query) }));
    }
    /** For how long the field had each of its values. */
    durations(field, range) {
        return this.ask('durations', { query: { ...encodeRange(range), field } });
    }
    /** From which value to which others the field went. */
    transitions(field, range) {
        return this.ask('transitions', { query: { ...encodeRange(range), field } });
    }
    /** How many documents there were at the end of each day, week or longer. None for times and groups without documents. */
    async trend(query) {
        return trendPoints(await this.ask('trend', { query: encodeRange(query) }));
    }
    /** How often fields were changed, the most changed first. Without `fields` all of the setup. */
    async changeStats(by, { fields, limit, ...range }) {
        return this.ask('changeStats', { query: { ...encodeRange(range), groupBy: groupOf(by), fields, limit } });
    }
    /**
     * The signed changes that came to this device since the last time, in the order they came, for a log or a check of
     * your own. Keep `next` for the next time; it is only good for the database on this device. One comes again when a
     * server has confirmed it, now with `receivedAt`.
     */
    async scanEntries({ since, limit = 200 } = {}) {
        return entriesOf(await this.ask('scanEntries', { since, limit }));
    }
    // ---- files
    async files(id) {
        const files = JSON.parse(await this.core.files(this.name, id));
        return files.map((f) => ({ id: f.attachmentId, fileName: f.fileName, mimeType: f.mimeType, size: f.size }));
    }
    /** Of any size, by its path or `file://` address. Returns the id of the file. */
    addFileFrom(id, path, { fileName, mimeType }) {
        return this.core.addFileFrom(this.name, id, fileName, mimeType, toPath(path));
    }
    /** In a browser also a `File` of any size. */
    async addFile(id, content, { fileName, mimeType }) {
        const isBlob = !(content instanceof Uint8Array);
        const data = isBlob ? (core.takesBlobs ? content : await content.arrayBuffer()) : buffer(content);
        return this.core.addFile(this.name, id, fileName, mimeType, data);
    }
    async readFile(id, file) {
        return bytes(await this.core.file(this.name, id, file));
    }
    /** Bytes `start` until `end`. */
    async readFileRange(id, file, start, end) {
        return bytes(await this.core.fileRange(this.name, id, file, start, end));
    }
    /** For reading here and there, or piece by piece. */
    async openFile(id, file) {
        return new ReadableFile(await this.core.openFile(this.name, id, file));
    }
    /**
     * Adds a file that comes piece by piece, from a camera or the network. If `pieces` breaks off,
     * nothing of it stays.
     */
    async addFileStream(id, pieces, { fileName, mimeType }) {
        return upload(pieces, await this.core.writeFile(this.name, id, fileName, mimeType));
    }
    /**
     * More at the end of a file. There is no other way to change one: add the new version and remove the
     * old.
     */
    async appendToFile(id, file, pieces) {
        await upload(pieces, await this.core.appendFile(this.name, id, file));
    }
    saveFile(id, file, path) {
        return this.core.saveFile(this.name, id, file, toPath(path));
    }
    removeFile(id, file) {
        return this.core.removeFile(this.name, id, file);
    }
}
const parsed = (json) => (json === undefined ? undefined : JSON.parse(json));
/** Libraries of React Native name files `file:///var/a%20b`. */
export const toPath = (path) => (path.startsWith('file://') ? decodeURIComponent(path.slice(7)) : path);
async function upload(pieces, writer) {
    try {
        // Waits for the disk, so nothing piles up.
        for await (const piece of pieces)
            await writer.write(buffer(piece));
        return await writer.finish();
    }
    catch (e) {
        await writer.cancel();
        throw e;
    }
    finally {
        writer.uniffiDestroy();
    }
}
