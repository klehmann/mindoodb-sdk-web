/** From worker.ts: first the code, if it can be handed over, then packets. */
export type ToHelper = {
    module?: WebAssembly.Module;
} | {
    id: number;
    packet: Uint8Array;
    isChecks: boolean;
};
export interface FromHelper {
    id: number;
    answer?: Uint8Array;
}
