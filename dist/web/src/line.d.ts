import type { SyncProgress } from './core.ts';
import type { Answer, Call, Problem } from './worker.ts';
export declare const page: string;
/** The one that runs now, here or in another tab. */
export declare class Core {
    constructor(name: string, post: (call: Call, transfer: Transferable[]) => void);
    readonly name: string;
    private post;
    private isGone;
    private waiting;
    send<T>(call: string, args: unknown[], on?: number, transfer?: Transferable[]): Promise<T>;
    heard({ id, value, error, isBegun }: Answer): void;
    end(e?: Error): void;
}
export interface Watcher {
    changed?: () => void;
    heard?: (message: string) => void;
    progressed?: (p: SyncProgress) => void;
    /** Brings what comes back for a frame. */
    carry?: (address: string, frame: Uint8Array<ArrayBuffer>) => Promise<Uint8Array>;
    /** Tells another core, too, that it wants to know. */
    again?: () => Promise<unknown>;
}
export declare const watchers: Map<number, Watcher>;
export declare const nextNumber: () => number;
/** What a worker says to its own page only. */
export type ToOwn = {
    leads: string;
} | {
    isOpen: true;
} | {
    hire: number;
} | {
    over: true;
    broken?: Problem;
    failed?: Problem;
};
export declare const ask: <T>(call: string, args?: unknown[], on?: Held, transfer?: Transferable[]) => Promise<T>;
/** An open tenant, file or walk. Each core has another handle for it. */
export declare class Held {
    private constructor();
    private open;
    private core?;
    private handle?;
    private isClosed;
    /** `first` opens it now and `again` later, with another core. Both return a handle, or an object with it. */
    static of<T>(isOnce: boolean, first: (core: Core) => Promise<T>, again: (core: Core) => Promise<unknown>): Promise<[Held | undefined, T]>;
    at(core: Core): Promise<number>;
    close(): void;
}
