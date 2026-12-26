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
export interface News {
    watch: number;
    progress?: SyncProgress;
}
