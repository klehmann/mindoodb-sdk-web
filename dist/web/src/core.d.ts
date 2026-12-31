import { Held, type Watcher } from './line.ts';
import type { OnePart, With } from './worker.ts';
export interface SyncProgress {
    /** Of all databases, from 0 to 1. */
    fraction: number;
    /** Which one it is at. */
    database: string;
    /** Its files, not its documents. */
    isFiles: boolean;
    isSending: boolean;
    /** Transferred so far. */
    entries: number;
    bytes: number;
}
export interface SyncResult {
    received: number;
    sent: number;
    /** The server did not take them, because of the rights there. They stay on this device. */
    refused: number;
    /** What came goes on being there, and the next sync goes on from here. */
    cancelled: boolean;
}
/** As the original has them. */
export interface Refusal {
    id: string;
    reason: string;
    rejectionClass: string;
}
/** Another device of the tenant that can be reached directly. */
export interface Device {
    id: string;
    name: string;
    label: string;
    isMine: boolean;
    /** Never true in a browser, which knows nothing of its network. */
    isNearby: boolean;
}
/** A database of which there is something on this device. */
export interface LocalDatabase {
    name: string;
    /** So many changes of documents and files are not on the server, also those in drafts. */
    unsent: number;
}
export interface OwnDevice {
    id: string;
    label: string;
    /** What `deviceCode` says there. */
    code: string;
}
export interface JoinRequest {
    id: string;
    name: string;
    device: string;
    /** To compare with what their device shows, unless `isProven`. */
    code: string;
    /** It came through the link of this very person. */
    isProven: boolean;
    /** It names the person at this device, who can add it without an administrator: `addOwnDevice`. */
    isOwnName: boolean;
    /** Why it cannot be accepted. Empty if it can. */
    problems: string[];
}
export declare enum Storage {
    Encrypted = 0,
    Plain = 1,
    Files = 2
}
export declare enum Reach {
    Everywhere = 0,
    Network = 1,
    Machine = 2
}
export declare const takesBlobs: boolean;
/** The worker says so with the kind of the error. */
export declare const isPanic: (_: unknown) => boolean;
export declare const newPassword: () => string;
export declare const hasTenant: (dir: string) => Promise<boolean>;
export declare function setStorage(_: string, storage: Storage): Promise<void>;
export declare const askToJoin: (dir: string, link: string, name: string, password: string, device: string) => Promise<string>;
export declare const requestToJoin: (dir: string, name: string, password: string, device: string) => Promise<string>;
export declare const guest: (request: string) => Promise<string>;
export declare const waitingRequest: (dir: string) => Promise<string | undefined>;
export declare const waitingCode: (dir: string) => Promise<string | undefined>;
export declare const secondsToWait: (dir: string) => Promise<number | undefined>;
/** What the worker says about an open tenant. */
interface About {
    handle: number;
    id: string;
    isAdmin: boolean;
    code: string;
}
export declare const createTenant: (dir: string, label: string, name: string, password: string) => Promise<Mindoo>;
export declare const openTenant: (dir: string, password: string) => Promise<Mindoo>;
export declare const enter: (dir: string, password: string, server?: string) => Promise<Mindoo | undefined>;
export declare const recover: (dir: string, password: string, device: string, help: string, server?: string) => Promise<Mindoo | undefined>;
/** What a tenant left in `dir`, without its password. Whoever has it open loses it. */
export declare const deleteAt: (dir: string) => Promise<void>;
/** For an app that keeps the keys itself, see `App::open_with` of the core. It is asked for them again when another tab runs it. */
export declare function openWith(dir: string, keys: () => Promise<string>): Promise<Mindoo>;
export declare class Mindoo {
    constructor(about: About, held: Held, secret?: {
        password: string;
    });
    private about;
    private held;
    private secret?;
    private syncing;
    private ask;
    tenantId: () => string;
    isAdmin: () => boolean;
    deviceCode: () => string;
    uniffiDestroy(): void;
    label: () => Promise<string>;
    createDoc: (db: string, fields: string) => Promise<string>;
    doc: (db: string, id: string) => Promise<string | undefined>;
    updateDoc: (db: string, id: string, fields: string) => Promise<void>;
    changeDoc: (db: string, id: string, update: string) => Promise<void>;
    changeDocs: (db: string, updates: string) => Promise<string>;
    editDoc: (db: string, id: string, steps: string, since?: string) => Promise<void>;
    text: (db: string, id: string, field: string) => Promise<string | undefined>;
    deleteDoc: (db: string, id: string) => Promise<void>;
    undeleteDoc: (db: string, id: string) => Promise<void>;
    undeleteDocs: (db: string, ids: string) => Promise<string>;
    createDraft: (label?: string) => Promise<string>;
    drafts: () => Promise<string>;
    draftChanges: (draft: string, db?: string) => Promise<string>;
    draftDiff: (draft: string, db: string, id: string) => Promise<string>;
    commitDraft: (draft: string, db?: string, docs?: string[]) => Promise<string>;
    forgetPast: (db: string, at: number) => Promise<void>;
    discardDraft: (draft: string, db?: string, docs?: string[]) => Promise<void>;
    query: (db: string, query: string) => Promise<string>;
    changesSince: (db: string, after: string | undefined, limit: number) => Promise<string>;
    aggregate: (db: string, query: string) => Promise<string>;
    view: (db: string, design: string, page: string) => Promise<string>;
    walk: (db: string, design: string, options: string) => Promise<ViewWalk>;
    setFields: (db: string, config: string) => Promise<void>;
    setSearch: (db: string, config: string) => Promise<void>;
    search: (db: string, words: string, limit: number) => Promise<string>;
    history: (db: string, id: string, from: number, limit: number) => Promise<string>;
    docAfter: (db: string, id: string, change: string) => Promise<string | undefined>;
    restoreDoc: (db: string, id: string, change: string) => Promise<void>;
    files: (db: string, id: string) => Promise<string>;
    addFile: (db: string, id: string, name: string, mimeType: string, content: ArrayBuffer | Blob) => Promise<string>;
    addFileFrom: (..._: string[]) => Promise<string>;
    file: (db: string, id: string, file: string) => Promise<ArrayBuffer>;
    fileRange: (db: string, id: string, file: string, start: number, end: number) => Promise<ArrayBuffer>;
    saveFile: (..._: string[]) => Promise<void>;
    openFile: (db: string, id: string, file: string) => Promise<FileReader>;
    writeFile: (db: string, id: string, name: string, mimeType: string) => Promise<FileWriter>;
    appendFile: (db: string, id: string, file: string) => Promise<FileWriter>;
    removeFile: (db: string, id: string, file: string) => Promise<void>;
    server: () => Promise<string | undefined>;
    changePassword: (old: string, next: string) => Promise<void>;
    publish: (url: string, user?: string, password?: string) => Promise<void>;
    invite: (label: string | undefined, days: number, person?: string) => Promise<string>;
    joinRequests: () => Promise<JoinRequest[]>;
    readRequest: (text: string) => Promise<JoinRequest>;
    decideJoinRequest: (id: string, accept: boolean) => Promise<void>;
    isApproved: () => Promise<boolean>;
    waitingDevices: () => Promise<OwnDevice[]>;
    decideDevice: (id: string, approve: boolean) => Promise<void>;
    databases: () => Promise<LocalDatabase[]>;
    deleteDatabase: (db: string, unsentToo: boolean) => Promise<void>;
    deleteTenant: (anyway: boolean) => Promise<void>;
    canAddDevices: () => Promise<boolean>;
    addOwnDevice: (request: string) => Promise<void>;
    ownDevices: () => Promise<OwnDevice[]>;
    removeOwnDevice: (id: string) => Promise<void>;
    documents: (db: string, request: string) => Promise<string>;
    exportDocs: (db: string, docs: string[]) => Promise<ArrayBuffer>;
    importDocs: (db: string, archive: ArrayBuffer) => Promise<string[]>;
    manage: (request: string) => Promise<string>;
    /** The calls of `MindooTenantDirectory`, for a client that uses those. Nothing: there is no such call. */
    directory: (request: string) => Promise<string | undefined>;
    person: (request: string) => Promise<string | undefined>;
    pause: () => Promise<void>;
    changes: (db: string) => Promise<Changes>;
    queryChanges: (db: string, query: string) => Promise<Changes>;
    viewChanges: (db: string, design: string) => Promise<Changes>;
    serverChanges: () => Promise<Changes>;
    liveMessages: (db: string, key?: string) => Promise<Messages>;
    sync(device: string | undefined, dbs: string[]): SyncRun;
    /** With `carry` the program connects to an address with `iroh:` itself: it gets the address and a frame for a stream of its own. */
    syncOf(db: string, only: OnePart, carry?: Watcher['carry']): SyncRun;
    takeKeys: (keys: string) => Promise<void>;
    keysSince: (cursor: number) => Promise<any>;
    entryMetas: (db: string, files: boolean, doc?: string) => Promise<any[]>;
    entryIds: (db: string, files: boolean) => Promise<string[]>;
    entries: (db: string, files: boolean, ids: string[]) => Promise<ArrayBuffer>;
    waitingIds: (db: string, files: boolean) => Promise<string[]>;
    takeReceipts: (db: string, files: boolean, metas: string) => Promise<void>;
    askStore: (db: string, files: boolean, method: string, args: string) => Promise<string>;
    isGenuine: (db: string | undefined, entry: Uint8Array) => Promise<boolean>;
    refusesFromDevice: (db: string, entries: Uint8Array) => Promise<string | undefined>;
    database: (db: string, request: string) => Promise<string | undefined>;
    /** Fields and files as one change. `data` has the content of the files, one after the other. */
    writeDoc: (db: string, id: string, change: string, how: string, data: Blob) => Promise<void>;
    exportArchive: (db: string, docs: string[], options: string) => Promise<ArrayBuffer>;
    importArchive: (db: string, files: Uint8Array, options: string, check: boolean) => Promise<any>;
    takeEntries: (db: string, files: boolean, entries: Uint8Array) => Promise<number>;
    readChunks: (db: string, id: string, file: string, entries: Uint8Array) => Promise<ArrayBuffer>;
    takeDraft: (info: string) => Promise<void>;
    taken: (what: string, place?: string) => Promise<string | undefined>;
    changedDocs: (db: string, after: number, limit: number) => Promise<any>;
    docIds: (db: string, deleted: boolean) => Promise<string[]>;
    docState: (db: string, id: string) => Promise<any>;
    docStateAt: (db: string, id: string, at: number) => Promise<any>;
    revisions: (db: string, id: string, from: number, limit: number) => Promise<any[]>;
    created: (db: string) => Promise<any[]>;
    unreadable: (db: string) => Promise<any[]>;
    may: (db: string, what: 'create' | 'change' | 'delete' | 'undelete', id?: string, fields?: string) => Promise<any>;
    createDocWith: (db: string, options: string) => Promise<string>;
    cancelSync(): void;
    /** The watcher starts it again when the core runs in another tab. */
    private direct?;
    startDirect: (reach: Reach, label: string) => Promise<void>;
    stopDirect: () => Promise<void>;
    private forgetDirect;
    isDirect: () => boolean;
    devices: () => Promise<Device[]>;
}
/**
 * From now on `startDirect` uses this relay, such as `https://relay.example.com`, instead of those of n0. Only devices with
 * the same one reach each other.
 */
export declare const useRelay: (address: string | undefined) => void;
export declare class Changes {
    private constructor();
    private number;
    private news;
    static of(on: Held, call: string, ...args: string[]): Promise<Changes>;
    private isStopped;
    next(): Promise<boolean>;
    stop(): Promise<void>;
    uniffiDestroy(): void;
}
/** What others send. */
export declare class Messages {
    private constructor();
    private number;
    private waiting;
    private news;
    static of(on: Held, db: string, key?: string): Promise<Messages>;
    private isStopped;
    next(): Promise<string | undefined>;
    stop(): Promise<void>;
    uniffiDestroy(): void;
}
export declare class SyncRun {
    constructor(on: Held, dbs: string[], over: () => void, only?: With, carry?: Watcher['carry']);
    private steps;
    private end;
    next(): Promise<SyncProgress | undefined>;
    result(): Promise<SyncResult & {
        refusals?: Refusal[];
    }>;
    uniffiDestroy(): void;
}
export declare class FileReader {
    constructor(held: Held, size: number);
    private held;
    private length;
    size: () => number;
    read: (start: number, length: number) => Promise<ArrayBuffer>;
    uniffiDestroy(): void;
}
/** It remembers what it needs to be at the same place with another core. */
export declare class ViewWalk {
    private constructor();
    private held;
    private marks;
    private at?;
    static of(on: Held, args: string[]): Promise<ViewWalk>;
    ask(request: string): Promise<string>;
    uniffiDestroy(): void;
}
export declare class FileWriter {
    constructor(add: (all: Blob) => Promise<string>);
    private add;
    private parts;
    private pieces;
    private size;
    private collect;
    write(bytes: ArrayBuffer): Promise<void>;
    finish(): Promise<string>;
    cancel(): Promise<void>;
    uniffiDestroy(): void;
}
export type MindooLike = Mindoo;
export type ChangesLike = Changes;
export type MessagesLike = Messages;
export type FileReaderLike = FileReader;
export type FileWriterLike = FileWriter;
export type ViewWalkLike = ViewWalk;
export {};
