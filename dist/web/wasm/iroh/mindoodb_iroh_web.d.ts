/* tslint:disable */
/* eslint-disable */
/**
 * The `ReadableStreamType` enum.
 *
 * *This API requires the following crate features to be activated: `ReadableStreamType`*
 */

export type ReadableStreamType = "bytes";

export class IntoUnderlyingByteSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableByteStreamController): Promise<any>;
    start(controller: ReadableByteStreamController): void;
    readonly autoAllocateChunkSize: number;
    readonly type: ReadableStreamType;
}

export class IntoUnderlyingSink {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    abort(reason: any): Promise<any>;
    close(): Promise<any>;
    write(chunk: any): Promise<any>;
}

export class IntoUnderlyingSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableStreamDefaultController): Promise<any>;
}

export class WebEndpoint {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The frame that comes back for this one, on a stream of its own.
     */
    ask(address: string, frame: Uint8Array | number[]): Promise<Uint8Array>;
    /**
     * Nobody can connect any more, and what is running breaks off.
     */
    close(): Promise<void>;
    id(): string;
    /**
     * Each frame that comes back, until the stream ends or `each` returns true.
     */
    listen(address: string, frame: Uint8Array | number[], each: Function): Promise<void>;
    /**
     * From now on others can connect. `answer` gets who asks and the frame, and promises one. It is asked again for each.
     */
    serve(answer: Function): void;
    ticket(): string;
}

/**
 * With `relay` nobody else is asked for anything, and all that connect with each other have to use it.
 */
export function bind(key: Uint8Array | number[], relay?: string | null): Promise<WebEndpoint>;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_intounderlyingbytesource_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsink_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsource_free: (a: number, b: number) => void;
    readonly __wbg_webendpoint_free: (a: number, b: number) => void;
    readonly bind: (a: number, b: number, c: number, d: number) => any;
    readonly intounderlyingbytesource_autoAllocateChunkSize: (a: number) => number;
    readonly intounderlyingbytesource_cancel: (a: number) => void;
    readonly intounderlyingbytesource_pull: (a: number, b: any) => any;
    readonly ring_core_0_17_14__bn_mul_mont: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly intounderlyingbytesource_start: (a: number, b: any) => void;
    readonly intounderlyingbytesource_type: (a: number) => number;
    readonly intounderlyingsink_abort: (a: number, b: any) => any;
    readonly intounderlyingsink_close: (a: number) => any;
    readonly intounderlyingsink_write: (a: number, b: any) => any;
    readonly intounderlyingsource_cancel: (a: number) => void;
    readonly intounderlyingsource_pull: (a: number, b: any) => any;
    readonly webendpoint_ask: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly webendpoint_close: (a: number) => any;
    readonly webendpoint_id: (a: number) => [number, number];
    readonly webendpoint_listen: (a: number, b: number, c: number, d: number, e: number, f: any) => any;
    readonly webendpoint_serve: (a: number, b: any) => void;
    readonly webendpoint_ticket: (a: number) => [number, number];
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke___js_sys_b22df98f576dd013___Function_fn_wasm_bindgen_98e8009614cc0ac8___JsValue_____wasm_bindgen_98e8009614cc0ac8___sys__Undefined___js_sys_b22df98f576dd013___Function_fn_wasm_bindgen_98e8009614cc0ac8___JsValue_____wasm_bindgen_98e8009614cc0ac8___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke___wasm_bindgen_98e8009614cc0ac8___JsValue__core_9b3796e30d99ddb7___result__Result_____wasm_bindgen_98e8009614cc0ac8___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke___wasm_bindgen_98e8009614cc0ac8___JsValue______true_: (a: number, b: number, c: any) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke___web_sys_129b457bad333f2d___features__gen_CloseEvent__CloseEvent______true_: (a: number, b: number, c: any) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke___web_sys_129b457bad333f2d___features__gen_MessageEvent__MessageEvent______true_: (a: number, b: number, c: any) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke_______true_: (a: number, b: number) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke_______true__1_: (a: number, b: number) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke_______true__2_: (a: number, b: number) => void;
    readonly wasm_bindgen_98e8009614cc0ac8___convert__closures_____invoke_______true__3_: (a: number, b: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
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
