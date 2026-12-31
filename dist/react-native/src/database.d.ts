import * as core from '#core';
import { type AccessOperation } from './administration.ts';
import { type Stop } from './follow.ts';
import type { Agent, AgentRuns, AgentRunsQuery, ChangesBy, ChangeStat, Entries, HistoryCoverage, HistoryQuery, HistoryRange, HistoryRows, HistorySetup, Transition, TrendPoint, TrendQuery, ValueDuration } from './history.ts';
import { LiveChannel } from './live.ts';
import { MergedList, ViewNavigator } from './navigator.ts';
import { type Query } from './query.ts';
import { Edits, type EditableText, type Fields, type Place } from './values.ts';
/** A document in the result of a query. */
export interface Doc<T = Fields> {
    id: string;
    fields: T;
    /** For a query with `near`: 1 has the same direction, 0 has nothing to do with it. */
    nearness?: number;
    /** For a query with `geo.around`: meters to the point. */
    distance?: number;
    /** The documents of `include`, by the names there: one, null or a list, each with `docId` and `fields`. */
    includes?: Record<string, any>;
    /** The numbers of `related`, by the names there. */
    related?: Record<string, any>;
}
export interface Hit {
    id: string;
    score: number;
}
/** Documents that changed; see {@link Database.changedDocuments}. */
export interface ChangedDocuments<T = Fields> {
    /** Without `fields` it was deleted, or its key is not here. */
    docs: {
        id: string;
        deleted: boolean;
        date: Date;
        fields?: T;
    }[];
    /** For `since` in the next call. */
    next: string;
    /** There are more right now. */
    more: boolean;
}
/** What {@link Database.changeAll} did, by id. */
export interface BulkChange {
    changed: string[];
    /** Missing, deleted, or encrypted with a key that is not here. */
    skipped: string[];
}
/** A file of a document. */
export interface Attachment {
    id: string;
    fileName: string;
    mimeType: string;
    size: number;
}
/** A file whose words only the app can read; see {@link Database.readFiles}. */
export interface UnreadFile extends Attachment {
    docId: string;
}
/** Somebody who can read a document that not everybody can read. */
export interface Reader {
    /** The name of a person, such as `cn=Anna Smith/o=Acme`, or the key of a device. */
    id: string;
    label: string | null;
    isDevice: boolean;
}
/** Two people set the same field without knowing of each other. */
export interface Conflict {
    /** Such as `rows[0].name` */
    field: string;
    date: Date;
    /** The one that the document shows comes first. */
    values: unknown[];
}
/** A change of a document. */
export interface Change {
    id: string;
    kind: string;
    date: Date;
    /** Empty if the device is not known here. */
    by: string;
    deleted: boolean;
    /** Who wrote it for them, see {@link Database.asAgent}. */
    agent?: Agent;
}
/** `next` is where the next page starts. */
export interface History {
    changes: Change[];
    next: number | null;
}
export interface EntryId {
    origin: string;
    id: string;
}
/** Which rows of a view. */
export interface ViewPage {
    /** The {@link ViewRow.entry} of the categories somebody opened, or with `allOpen` those they closed. */
    toggled?: EntryId[];
    allOpen?: boolean;
    /** Also open are the categories of so many levels. */
    openLevels?: number;
    /** Only what is below this category, such as `Spain\\Madrid`. No rows if there is none. */
    category?: string;
    /**
     * Of what is directly below `category`, or at the top, only those with this value: that of a category,
     * or of a document in the first sorted column. Texts compare without case and accents, dates are texts
     * such as `2026-01-31T00:00:00.000Z`.
     */
    key?: string | number | boolean;
    /** The same with all values from `from` to `to`. */
    from?: string | number | boolean;
    to?: string | number | boolean;
    /** The same with all that start so. */
    startsWith?: string;
    /** Only these documents and the categories they are in, whose totals stay those of all. */
    ids?: string[];
    /** `next` of the page before. */
    after?: string | null;
    count?: number;
}
export interface ViewRow {
    /** For {@link ViewPage.toggled}. */
    entry: EntryId;
    /** The database of a document, unless the design has another name for it. */
    origin: string;
    /** Of the document, or of the category. */
    id: string;
    isCategory: boolean;
    isOpen: boolean;
    level: number;
    /** Such as `2.1.4` */
    place: string;
    /** Of a category. */
    value: unknown;
    values: Fields;
    totals: Record<string, number>;
    children: number;
    descendants: number;
    /** How many rows are on its level, with itself. */
    siblings: number;
    /** The values of the categories around it, and its own. */
    path: unknown[];
    /** From a {@link ViewNavigator}. */
    isSelected?: boolean;
    /** From a {@link MergedList}, for its `goToCursor`. */
    cursor?: string;
}
export interface ViewRows {
    rows: ViewRow[];
    next: string | null;
}
export interface FileName {
    fileName: string;
    mimeType: string;
}
export type Pieces = Iterable<Uint8Array> | AsyncIterable<Uint8Array>;
/** A file that is open. It stays as it is now, whatever happens to its document. */
export declare class ReadableFile {
    /** @internal */
    constructor(core: core.FileReaderLike);
    private core;
    readonly size: number;
    /** At most `count` bytes from `start` on: fewer at the end of the file, none behind it. */
    read(start: number, count: number): Promise<Uint8Array>;
    /** The rest of the file, read as fast as somebody takes the pieces. */
    pieces(start?: number): AsyncGenerator<Uint8Array>;
    close(): void;
}
/** One database of a tenant. `T` is what its documents look like, if they are all alike. */
export declare class Database<T extends object = Fields> {
    /** @internal */
    constructor(core: core.MindooLike, name: string);
    private core;
    readonly name: string;
    /**
     * Returns the id of the new document. With `readers` only they and the person at this device can read it, not even
     * the administrator. They are people of the tenant, by their names. Or with a `key`, all who have that one: see
     * `Tenant.keys`. With `idPrefix` the id starts with it and `_`: small letters and digits, a letter first, at most ten.
     * For databases with several kinds of documents, see `idPrefix` of {@link Query}.
     */
    create(fields: {
        [F in keyof T]: unknown;
    }, { readers, key, idPrefix }?: {
        readers?: string[];
        key?: string;
        idPrefix?: string;
    }): Promise<string>;
    /** Undefined if there is no such document. */
    document(id: string): Promise<T | undefined>;
    /** Sets these fields and leaves the others alone. `null` takes one away. */
    update(id: string, fields: {
        [F in keyof T]?: unknown;
    }): Promise<void>;
    /**
     * Several changes as one, all or nothing:
     *
     * ```ts
     * await films.edit(id, (film) => film.set('title', 'The Sea').add('likes').append('tags', 'blue'));
     * ```
     * `since` is the text that was on the screen: what others wrote in the meantime stays.
     */
    edit(id: string, change: (edits: Edits) => void, since?: EditableText): Promise<void>;
    /** A text to be edited. Undefined if there is no such document. */
    text(id: string, field: Place): Promise<EditableText | undefined>;
    /** `applyDocumentUpdate` of mindoodb for Node.js and browsers. {@link edit} is easier. */
    change(id: string, update: object): Promise<void>;
    /**
     * The same for many documents, by id, much faster than one by one. They are written in parts, in this order; of a part
     * where one fails nothing is written.
     */
    changeAll(updates: {
        id: string;
        update: object;
    }[]): Promise<BulkChange>;
    delete(id: string): Promise<void>;
    undelete(id: string): Promise<void>;
    /** The same for many documents, written like in {@link changeAll}. Skipped are also those that are not deleted. */
    undeleteAll(ids: string[]): Promise<BulkChange>;
    /**
     * Whether the person at this device may do it, without doing it: for a button that is missing otherwise. `create`
     * with the fields, others with the id of the document, `change` also with the fields that change. Without them it is
     * about any document, and rules with conditions are left out.
     */
    can(what: AccessOperation, { id, fields }?: {
        id?: string;
        fields?: {
            [F in keyof T]?: unknown;
        };
    }): Promise<boolean>;
    private ask;
    /** Undefined if everybody can read it who can read the database. */
    readers(id: string): Promise<Reader[] | undefined>;
    /** They can read all of it from now on, with its history and files. Only for documents that have readers. */
    addReaders(id: string, ...readers: string[]): Promise<void>;
    /** They keep what they have, but cannot read what is written from now on. */
    removeReaders(id: string, ...readers: string[]): Promise<void>;
    /**
     * Copies a document into this or another database, also one of another tenant that is open. Returns the id of the
     * copy. `keepId`: if it is there already, both are merged. `history`: with all changes, and not only as it is now.
     * `readers`: as in {@link create}.
     */
    copy(id: string, to: Database<any>, options?: {
        keepId?: boolean;
        history?: boolean;
        readers?: string[];
    }): Promise<string>;
    /** Documents with their history and files, for a file of your own. It is not encrypted: whoever has it can read them. */
    exportDocuments(ids: string[]): Promise<Uint8Array>;
    /** Takes in what {@link exportDocuments} returned and returns the ids. What is there already is merged with it. */
    importDocuments(archive: Uint8Array): Promise<string[]>;
    /**
     * The database as it was, only for reading. Dates are what the devices said when they wrote; with `confirmed` only
     * what a server had received by then counts.
     */
    asOf(date: Date, { confirmed }?: {
        confirmed?: boolean | undefined;
    }): Database<T>;
    /** Fields that nobody has decided about yet. Setting such a field decides. Texts and counters merge and have none. */
    conflicts(id: string): Promise<Conflict[]>;
    /**
     * Asks the app for the words in files it has not read yet, such as PDFs, so that {@link search} finds them. For
     * databases with `enableSearch([], { files: true })`, before searching or after a sync. `text` returns undefined if
     * there is nothing to read. If it fails, the file comes again the next time; returns how many those are.
     */
    readFiles(text: (file: UnreadFile) => Promise<string | undefined>): Promise<number>;
    /**
     * ```ts
     * await db.query({ filter: gt(field('likes'), 10), sortBy: [{ field: 'title' }], limit: 20 });
     * ```
     */
    query(query?: Query): Promise<Doc<T>[]>;
    /**
     * The result now and after every change, until somebody calls what this returns. In a component
     * `useQuery` is easier.
     */
    observe(query: Query, show: (rows: Doc<T>[]) => void, failed?: (e: unknown) => void): Stop;
    /** Something changed, here or by a sync. */
    onChange(changed: () => void, failed?: (e: unknown) => void): Stop;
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
    live({ key }?: {
        key?: string;
    }): LiveChannel;
    /**
     * The documents that changed since the last time, each once and as it is now, to keep something else up
     * to date, such as a search index of the system or a server of your own. Keep `next` for the next time;
     * it is only good for the database on this device. Without `since` all documents come.
     */
    changedDocuments({ since, limit }?: {
        since?: string;
        limit?: number;
    }): Promise<ChangedDocuments<T>>;
    /** Totals by groups. `total` is how many documents there are in all of them. */
    aggregate(query: object): Promise<{
        groups: {
            key: unknown[];
            count: number;
            totals: Record<string, number>;
        }[];
        total: number;
    }>;
    /**
     * A page of documents below categories. `design` is as in `queryView` of mindoodb. The rows stay on
     * this device, so the next time only reads what changed. Views that nobody asks for any more go by
     * themselves.
     */
    view(design: object, page?: ViewPage): Promise<ViewRows>;
    /**
     * To go through a view step by step. `category`: only what is below it; it may also come later. `ids`: only
     * these documents and the categories they are in.
     */
    navigate(design: object, options?: {
        category?: string;
        only?: 'categories' | 'documents';
        ids?: string[];
    }): Promise<ViewNavigator>;
    /** The documents of several categories as one list, sorted as in the view: `[['Spain'], ['France', 'Paris']]`. */
    merge(design: object, categories: unknown[][], { ids }?: {
        ids?: string[];
    }): Promise<MergedList>;
    /** The page now and after every change, until somebody calls what this returns. Easier: `useView`. */
    observeView(design: object, page: ViewPage, show: (page: ViewRows) => void, failed?: (e: unknown) => void): Stop;
    /**
     * `fields` inside of others that queries can ask for on this device, such as `address.city`; the others are
     * always there. `indexes` make queries fast in databases with very many documents, each for an order or for
     * places: `[['state', 'date'], ['lat', 'lng']]`. To be said at each start.
     */
    enableQueries(fields?: string[], { indexes }?: {
        indexes?: string[][];
    }): Promise<void>;
    /**
     * Which fields can be searched on this device; none stands for all. To be said at each start. `vectors` are fields for
     * {@link Near}. Without others only these are searched. `files`: also the words in files, which the app reads with
     * {@link readFiles}.
     */
    enableSearch(fields?: string[], { vectors, files }?: {
        vectors?: string[];
        files?: boolean;
    }): Promise<void>;
    /** The best documents first. */
    search(words: string, limit?: number): Promise<Hit[]>;
    /** Changes of a document, the oldest first. */
    history(id: string, from?: number, limit?: number): Promise<History>;
    /** The document as it was after a change. */
    documentAfter(id: string, change: Change): Promise<T | undefined>;
    /** The document reads as it did after a change. What came in between stays in its history. */
    restore(id: string, change: Change): Promise<void>;
    /**
     * The same database for an agent that acts for the person at this device: all that is written with it says so, also
     * files and what is deleted. Others see it in the {@link history}. Works with a database of a draft, too. It says what
     * your program claims; the signature is still that of this device.
     *
     * ```ts
     * await deals.asAgent({ via: 'mcp', model: 'large-1', runId }).update(id, { state: 'won' });
     * ```
     */
    asAgent(agent: Agent): Database<T>;
    /** Undefined if there is no history index. */
    historySetup(): Promise<HistorySetup | undefined>;
    /**
     * Says which fields have a history index, for everybody and also for what was written before: each device builds its
     * own when somebody asks. What follows here needs it. `null` removes it.
     */
    setHistorySetup(setup: HistorySetup | null): Promise<void>;
    /** The values that fields had, with who set them and how long they were there. */
    queryHistory(query?: HistoryQuery): Promise<HistoryRows>;
    /** What agents did, one entry for each request. Finds those that were marked with {@link asAgent}. */
    agentRuns(query?: AgentRunsQuery): Promise<AgentRuns>;
    /** For how long the field had each of its values. */
    durations(field: string, range: HistoryRange): Promise<{
        values: ValueDuration[];
        coverage: HistoryCoverage;
    }>;
    /** From which value to which others the field went. */
    transitions(field: string, range: HistoryRange): Promise<{
        transitions: Transition[];
        coverage: HistoryCoverage;
    }>;
    /** How many documents there were at the end of each day, week or longer. None for times and groups without documents. */
    trend(query: TrendQuery): Promise<{
        points: TrendPoint[];
        coverage: HistoryCoverage;
    }>;
    /** How often fields were changed, the most changed first. Without `fields` all of the setup. */
    changeStats(by: ChangesBy, { fields, limit, ...range }: HistoryRange & {
        fields?: string[];
        limit?: number;
    }): Promise<{
        stats: ChangeStat[];
        coverage: HistoryCoverage;
    }>;
    /**
     * The signed changes that came to this device since the last time, in the order they came, for a log or a check of
     * your own. Keep `next` for the next time; it is only good for the database on this device. One comes again when a
     * server has confirmed it, now with `receivedAt`.
     */
    scanEntries({ since, limit }?: {
        since?: string;
        limit?: number;
    }): Promise<Entries>;
    files(id: string): Promise<Attachment[]>;
    /** Of any size, by its path or `file://` address. Returns the id of the file. */
    addFileFrom(id: string, path: string, { fileName, mimeType }: FileName): Promise<string>;
    /** In a browser also a `File` of any size. */
    addFile(id: string, content: Uint8Array | Blob, { fileName, mimeType }: FileName): Promise<string>;
    readFile(id: string, file: string): Promise<Uint8Array>;
    /** Bytes `start` until `end`. */
    readFileRange(id: string, file: string, start: number, end: number): Promise<Uint8Array>;
    /** For reading here and there, or piece by piece. */
    openFile(id: string, file: string): Promise<ReadableFile>;
    /**
     * Adds a file that comes piece by piece, from a camera or the network. If `pieces` breaks off,
     * nothing of it stays.
     */
    addFileStream(id: string, pieces: Pieces, { fileName, mimeType }: FileName): Promise<string>;
    /**
     * More at the end of a file. There is no other way to change one: add the new version and remove the
     * old.
     */
    appendToFile(id: string, file: string, pieces: Pieces): Promise<void>;
    saveFile(id: string, file: string, path: string): Promise<void>;
    removeFile(id: string, file: string): Promise<void>;
}
/** Libraries of React Native name files `file:///var/a%20b`. */
export declare const toPath: (path: string) => string;
