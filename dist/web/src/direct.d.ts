/** What it asks before the next part of a sync. */
export type Question = [address: string, frame: Uint8Array<ArrayBuffer>];
export declare class Direct {
    private constructor();
    private endpoint;
    /** With `relay` instead of those of n0. */
    static start(key: Uint8Array, relay?: string): Promise<Direct>;
    id: () => string;
    ask: ([address, frame]: Question) => Promise<Uint8Array>;
    /** From now on others are answered. */
    serve: (answer: (peer: string, frame: Uint8Array) => Promise<Uint8Array>) => void;
    close: () => Promise<void>;
}
