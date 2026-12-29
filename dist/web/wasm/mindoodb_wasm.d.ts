/* tslint:disable */
/* eslint-disable */

/**
 * Methods by the names that the other bindings generate for theirs.
 */
export class WebAhead {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Once.
     */
    packet(): Uint8Array;
    readonly next: number | undefined;
}

export class WebApp {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * What does not change: `[id, whether it is an administrator's, code of this device]`
     */
    about(): Array<any>;
    /**
     * Documents that a query of this database will need, for `read_packet` in other workers. `after` is `next` of the one
     * before. Nothing if there are too few.
     */
    ahead(db: string, after?: number | null): WebAhead | undefined;
    call(name: string, args: Array<any>): any;
    endpoint_key(): Uint8Array;
    /**
     * Before the next part: `[address, frame]` for an endpoint. It needs `take_answer`.
     */
    question(): Array<any> | undefined;
    reply(peer: string, frame: Uint8Array | number[]): Uint8Array;
    /**
     * The endpoint with that key has this id. `reply` answers what others ask it.
     */
    start_direct(id: string, label: string): void;
    /**
     * Then `sync_part` until it returns something.
     */
    start_sync(dbs: string[]): void;
    /**
     * As `start_sync`, with another device.
     */
    start_sync_device(id: string, dbs: string[]): void;
    /**
     * One database with one server, as somebody else with `who`, or with a device. The parts are 0 for fetching documents, 1
     * for sending them, 2 and 3 the same for files.
     */
    start_sync_of(url: string | null | undefined, who: string | null | undefined, device: string | null | undefined, db: string, first: number, last: number): void;
    stop_direct(): void;
    /**
     * The batch that takes longer than this many milliseconds is the last one for now.
     */
    sync_part(budget: number, cancel: boolean): any;
    /**
     * Between two parts: is there when it makes sense to go on, because the server answered.
     */
    sync_waits(): Promise<any> | undefined;
    /**
     * The frame that came back, or why none did.
     */
    take_answer(frame?: Uint8Array | number[] | null, error?: string | null): void;
    /**
     * In their order. Without an answer they are read here.
     */
    take_in(db: string, ahead: WebAhead, answer?: Uint8Array | number[] | null): void;
}

/**
 * Signatures that the sync needs soon.
 */
export class WebChecks {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    checked(answer: Uint8Array | number[]): void;
    /**
     * Once.
     */
    packet(): Uint8Array;
}

export class WebFile {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    read(start: number, length: number): Uint8Array;
    size(): number;
}

export class WebSession {
    free(): void;
    [Symbol.dispose](): void;
    create_doc(title: string): string;
    doc_ids(after: string, limit: number): string[];
    doc_json(id: string): string;
    constructor(config_json: string, path: string);
    set_title(id: string, title: string): void;
    /**
     * `[received, sent]`
     */
    sync(): Uint32Array;
}

export class WebWalk {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    ask(request: string): string;
}

/**
 * Reports changes under its number until it is freed.
 */
export class WebWatch {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
}

export function ask_to_join(dir: string, link: string, name: string, password: string, device: string): string;

/**
 * Whether there are other workers for `to_check`.
 */
export function check_ahead(is_on: boolean): void;

export function check_packet(packet: Uint8Array | number[]): Uint8Array;

export function create_tenant(dir: string, label: string, name: string, password: string): WebApp;

export function delete_at(dir: string): void;

export function enter(dir: string, password: string, server?: string | null): WebApp | undefined;

/**
 * What guests do with a link, see `App::guest`.
 */
export function guest(request: string): string;

export function has_tenant(dir: string): boolean;

/**
 * Why nothing works any more, with the place in the source. The error itself only says `unreachable`.
 */
export function last_panic(): string | undefined;

/**
 * `changed` is called with the number of a watch, during a write: it may only take a note. The same
 * goes for `progress`, which gets JSON.
 */
export function listen(changed: Function, progress: Function): void;

export function new_password(): string;

export function open_tenant(dir: string, password: string): WebApp;

/**
 * The app keeps the keys, see `App::open_with`.
 */
export function open_with(dir: string, keys: string): WebApp;

/**
 * Needs no tenant and no files.
 */
export function read_packet(packet: Uint8Array | number[]): Uint8Array;

export function recover(dir: string, password: string, device: string, help: string, server?: string | null): WebApp | undefined;

export function request_to_join(dir: string, name: string, password: string, device: string): string;

export function seconds_to_wait(dir: string): number | undefined;

/**
 * The most memory that reading one document may need. A browser gives a worker 4 GB, and
 * whatever goes beyond that ends it.
 */
export function set_document_budget(bytes?: number | null): void;

export function to_check(most: number): WebChecks | undefined;

/**
 * Makes OPFS the storage for all databases opened afterwards.
 */
export function use_opfs(directory: string): Promise<void>;

export function waiting_code(dir: string): string | undefined;

export function waiting_request(dir: string): string | undefined;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly mindoodb_cipher_setup: (a: number) => number;
    readonly __wbg_get_webahead_next: (a: number) => [number, number];
    readonly __wbg_webahead_free: (a: number, b: number) => void;
    readonly __wbg_webapp_free: (a: number, b: number) => void;
    readonly __wbg_webchecks_free: (a: number, b: number) => void;
    readonly __wbg_webfile_free: (a: number, b: number) => void;
    readonly __wbg_websession_free: (a: number, b: number) => void;
    readonly __wbg_webwalk_free: (a: number, b: number) => void;
    readonly __wbg_webwatch_free: (a: number, b: number) => void;
    readonly ask_to_join: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number, number];
    readonly check_ahead: (a: number) => void;
    readonly check_packet: (a: number, b: number) => [number, number, number, number];
    readonly create_tenant: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number];
    readonly delete_at: (a: number, b: number) => [number, number];
    readonly enter: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly guest: (a: number, b: number) => [number, number, number, number];
    readonly has_tenant: (a: number, b: number) => number;
    readonly last_panic: () => [number, number];
    readonly listen: (a: any, b: any) => void;
    readonly new_password: () => [number, number];
    readonly open_tenant: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly open_with: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly read_packet: (a: number, b: number) => [number, number, number, number];
    readonly recover: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number];
    readonly request_to_join: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number, number];
    readonly seconds_to_wait: (a: number, b: number) => number;
    readonly set_document_budget: (a: number, b: number) => [number, number];
    readonly to_check: (a: number) => number;
    readonly use_opfs: (a: number, b: number) => any;
    readonly waiting_code: (a: number, b: number) => [number, number, number, number];
    readonly waiting_request: (a: number, b: number) => [number, number, number, number];
    readonly webahead_packet: (a: number) => [number, number];
    readonly webapp_about: (a: number) => any;
    readonly webapp_ahead: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly webapp_call: (a: number, b: number, c: number, d: any) => [number, number, number];
    readonly webapp_endpoint_key: (a: number) => [number, number];
    readonly webapp_question: (a: number) => any;
    readonly webapp_reply: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly webapp_start_direct: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly webapp_start_sync: (a: number, b: number, c: number) => [number, number];
    readonly webapp_start_sync_device: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly webapp_start_sync_of: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => [number, number];
    readonly webapp_stop_direct: (a: number) => void;
    readonly webapp_sync_part: (a: number, b: number, c: number) => [number, number, number];
    readonly webapp_sync_waits: (a: number) => any;
    readonly webapp_take_answer: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly webapp_take_in: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly webchecks_checked: (a: number, b: number, c: number) => void;
    readonly webchecks_packet: (a: number) => [number, number];
    readonly webfile_read: (a: number, b: number, c: number) => [number, number, number];
    readonly webfile_size: (a: number) => number;
    readonly websession_create_doc: (a: number, b: number, c: number) => [number, number, number, number];
    readonly websession_doc_ids: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly websession_doc_json: (a: number, b: number, c: number) => [number, number, number, number];
    readonly websession_new: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly websession_set_title: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly websession_sync: (a: number) => [number, number, number, number];
    readonly webwalk_ask: (a: number, b: number, c: number) => [number, number, number, number];
    readonly rust_sqlite_wasm_abort: () => void;
    readonly rust_sqlite_wasm_assert_fail: (a: number, b: number, c: number, d: number) => void;
    readonly rust_sqlite_wasm_calloc: (a: number, b: number) => number;
    readonly rust_sqlite_wasm_free: (a: number) => void;
    readonly rust_sqlite_wasm_getentropy: (a: number, b: number) => number;
    readonly rust_sqlite_wasm_localtime: (a: number) => number;
    readonly rust_sqlite_wasm_malloc: (a: number) => number;
    readonly rust_sqlite_wasm_realloc: (a: number, b: number) => number;
    readonly sqlite3_os_end: () => number;
    readonly sqlite3_os_init: () => number;
    readonly wasm_bindgen_9486f0f8c404d2e2___convert__closures_____invoke___js_sys_27ea16bc6d78901a___Function_fn_wasm_bindgen_9486f0f8c404d2e2___JsValue_____wasm_bindgen_9486f0f8c404d2e2___sys__Undefined___js_sys_27ea16bc6d78901a___Function_fn_wasm_bindgen_9486f0f8c404d2e2___JsValue_____wasm_bindgen_9486f0f8c404d2e2___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_9486f0f8c404d2e2___convert__closures_____invoke___wasm_bindgen_9486f0f8c404d2e2___JsValue__core_9b3796e30d99ddb7___result__Result_____wasm_bindgen_9486f0f8c404d2e2___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
