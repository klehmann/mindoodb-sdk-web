import type * as core from '#core';
/** Ends what it came from. More than once does no harm. */
export type Stop = () => void;
export declare const report: (e: unknown) => void;
/**
 * Calls `tell` after changes, one call after the other, and with `now` also at the beginning. Whatever
 * changes while `tell` is working is told once afterwards.
 */
export declare function follow(start: () => Promise<core.ChangesLike>, tell: (stopped: () => boolean) => unknown, { now, failed }?: {
    now?: boolean;
    failed?: (e: unknown) => void;
}): Stop;
