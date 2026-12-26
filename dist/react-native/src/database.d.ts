import * as core from '#core';
import { type AccessOperation } from './administration.ts';
import { type Stop } from './follow.ts';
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
/** A file of a document. */
export interface Attachment {
    id: string;
    fileName: string;
    mimeType: string;
    size: number;
}
/** A change of a document. */
export interface Change {
    id: string;
    kind: string;
    date: Date;
    /** Empty if the device is not known here. */
    by: string;
    deleted: boolean;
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
    /** Returns the id of the new document. */
    create(fields: {
        [F in keyof T]: unknown;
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
    delete(id: string): Promise<void>;
    undelete(id: string): Promise<void>;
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
     * The documents that changed since the last time, each once and as it is now, to keep something else up
     * to date, such as a search index of the system or a server of your own. Keep `next` for the next time;
     * it is only good for the database on this device. Without `since` all documents come.
     */
    changedDocuments({ since, limit }?: {
        since?: string;
        limit?: number;
    }): Promise<ChangedDocuments<T>>;
    /** Totals by groups. */
    aggregate(query: object): Promise<Fields>;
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
    enableQueriesIn({ fields, indexes }: {
        fields?: string[];
        indexes?: string[][];
    }): Promise<void>;
    /** Which fields can be searched on this device; none stands for all. To be said at each start. */
    enableSearch(...fields: string[]): Promise<void>;
    /** `vectors` are fields for {@link Near}. Without `fields` only these are searched. */
    enableSearchIn({ fields, vectors }: {
        fields?: string[];
        vectors?: string[];
    }): Promise<void>;
    /** The best documents first. */
    search(words: string, limit?: number): Promise<Hit[]>;
    /** Changes of a document, the oldest first. */
    history(id: string, from?: number, limit?: number): Promise<History>;
    /** The document as it was after a change. */
    documentAfter(id: string, change: Change): Promise<T | undefined>;
    /** The document reads as it did after a change. What came in between stays in its history. */
    restore(id: string, change: Change): Promise<void>;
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
