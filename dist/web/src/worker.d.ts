import { type ErrorDetails } from '../../react-native/src/mindooError.ts';
import type { SyncProgress } from './core.ts';
import { type Question } from './direct.ts';
export interface Call {
    id: number;
    call: string;
    args: unknown[];
    /** Of the tenant, the file or the walk. */
    on?: number;
    /** The page. */
    from: string;
}
/** An error, for the way to the page. */
export interface Problem extends ErrorDetails {
    message: string;
}
export interface Answer {
    id: number;
    value?: unknown;
    error?: Problem;
    /** There is no answer yet, but from now on something may have happened. */
    isBegun?: true;
}
/** Lines to the helpers that `hire` asked for. None after one of them broke. */
export interface Crew {
    crew: MessagePort[];
}
export interface News {
    watch: number;
    progress?: SyncProgress;
    /** Of `liveMessages`. */
    message?: string;
    /** The page brings the answer itself, and says `carried` with this number. */
    carry?: {
        id: number;
        question: Question;
    };
}
/** One database with one other: 0 fetches documents, 1 sends them, 2 and 3 the same for files. */
export interface OnePart {
    url?: string;
    /** Somebody else than the person of the tenant. */
    who?: string;
    /** Instead of `url`: the id of its endpoint. */
    device?: string;
    first: number;
    last: number;
    /** The page connects, also for an address with `iroh:`. */
    isCarried?: boolean;
}
/** Another device, or one database. */
export type With = {
    device: string;
    direct: Connected;
} | OnePart;
/** What `startDirect` was told. */
export type Connected = [label: string, relay?: string];
