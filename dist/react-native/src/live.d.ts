import type * as core from '#core';
import { type Stop } from './follow.ts';
/** What {@link LiveChannel.onMessage} hears. */
export interface LiveMessage<T = any> {
    /** The name of the person, whose device signed it. */
    from: string;
    kind: string;
    data: T;
    /** By the clock of the sender. */
    date: Date;
}
/** Messages to whoever uses a database right now, such as "is typing": see `Database.live`. */
export declare class LiveChannel {
    /** Use `Database.live`. */
    constructor(core: core.MindooLike, database: string, key?: string);
    private core;
    private database;
    private key?;
    /**
     * Sends it to everyone who listens right now, also on other devices of the same person, but not to this app. `data`
     * can have about 8000 bytes as JSON, and a device can send 40 messages in ten seconds. Fails without a connection.
     */
    send(kind: string, data?: unknown): Promise<void>;
    /**
     * Calls `heard` with every message, one call after the other, until somebody calls what it returns. It connects again
     * by itself, but what was sent in between does not come any more.
     */
    onMessage<T = any>(heard: (message: LiveMessage<T>) => unknown, failed?: (e: unknown) => void): Stop;
}
