import type { SyncProgress } from './core.ts';
export interface Call {
    id: number;
    call: string;
    args: unknown[];
    /** Of the tenant, the file or the walk. */
    on?: number;
}
export interface Answer {
    id: number;
    value?: unknown;
    error?: string;
    /** There is no going on after this. */
    isBroken?: boolean;
}
/** Lines to the helpers that `hire` asked for. None after one of them broke. */
export interface Crew {
    crew: MessagePort[];
}
export interface News {
    watch: number;
    progress?: SyncProgress;
}
/** One database with one server: 0 fetches documents, 1 sends them, 2 and 3 the same for files. */
export interface OnePart {
    url: string;
    first: number;
    last: number;
}
