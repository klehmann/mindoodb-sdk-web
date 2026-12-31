import * as core from '#core';
import { MindooError } from './mindooError.ts';
/** What links for guests may do at most. */
export interface GuestAccess {
    maxDays: number;
    /** Of all files and documents of one link. */
    maxBytes: number;
}
export interface GuestLinkOptions {
    /** What the guest sees before the PIN, such as who sent the link. */
    name: string;
    /** At least 4 characters. Send it another way than the link. */
    pin: string;
    days: number;
    /** How often a guest can open it, or how many documents can be handed in. Once if it is missing. */
    limit?: number;
}
export interface CreatedGuestLink {
    id: string;
    /** Put it after the `#` of the address of a page of yours, which never gets to a server. Nobody can show it again. */
    link: string;
}
/** A link that this person made. */
export interface GuestLink {
    id: string;
    name: string;
    isUpload: boolean;
    /** Where the copy is, or where documents get to: their ids start with `memo_t` and the id of the link. */
    database: string;
    until: Date;
    isRevoked: boolean;
}
/** What the server knows about a link. */
export interface GuestLinkUsage {
    /** How often a guest came in. */
    signIns: number;
    /** What was handed in. */
    documents: number;
    bytes: number;
    /** After too many wrong PINs, until there is a new one. */
    isLocked: boolean;
}
/** What a link says before the PIN. */
export interface GuestLinkInfo {
    name: string;
    isUpload: boolean;
    server: string;
}
export interface GuestFile {
    fileName: string;
    mimeType?: string;
    data: Uint8Array;
}
export interface GuestContent {
    fields: Record<string, unknown>;
    files: Required<GuestFile>[];
}
/** The PIN was wrong, or the link does not work any more. */
export declare class GuestRefused extends MindooError {
    constructor(message: string, isLocked: boolean, attemptsLeft?: number);
    readonly isLocked: boolean;
}
/**
 * Links for people who are not in the tenant: to read one document, or to hand some in. Everything stays encrypted on the
 * server, for the key is in the link.
 *
 * ```ts
 * await team.guests.setAccess({ maxDays: 90, maxBytes: 25_000_000 }); // once, by an administrator
 * const { link } = await team.guests.createReadLink('reports', id, { name: 'Anna Smith', pin: '4711', days: 14, limit: 5 });
 *
 * // The guest, who needs no tenant.
 * const content = await Guests.open(link, { pin: '4711' });
 * ```
 */
export declare class Guests {
    /** Use `Tenant.guests`. */
    constructor(core: core.MindooLike);
    private core;
    /** Undefined: there are no links for guests. A tenant begins like that. */
    access(): Promise<GuestAccess | undefined>;
    /**
     * Whether members of the tenant can make links for guests, and with which limits. Undefined ends all links that there are.
     * For administrators.
     */
    setAccess(access: GuestAccess | undefined): Promise<void>;
    /**
     * To read one document as it is now, with its files. Later changes do not get into the copy. This syncs, so the guest can
     * use the link at once.
     */
    createReadLink(database: string, id: string, options: GuestLinkOptions): Promise<CreatedGuestLink>;
    /**
     * To hand in documents with files, which get into this database. Its name starts with `gfolders_`. Besides the person at
     * this device, `readers` can read them.
     */
    createUploadLink(database: string, { readers, ...options }: GuestLinkOptions & {
        readers?: string[];
    }): Promise<CreatedGuestLink>;
    private create;
    /** Those that this person made, the latest first. */
    links(): Promise<GuestLink[]>;
    /** Asks the server. Undefined if it does not know the link. */
    usage(link: GuestLink): Promise<GuestLinkUsage | undefined>;
    /** The link does not work any more, also for somebody who has it open. What was handed in stays. This syncs. */
    revoke(link: GuestLink): Promise<void>;
    /** Also opens a link again that is locked after wrong ones. This syncs. */
    setPin(link: GuestLink, pin: string): Promise<void>;
    /**
     * What a link says before the PIN. `link` is what {@link createReadLink} returned, or a whole address with it after the
     * `#`.
     */
    static read(link: string): Promise<GuestLinkInfo>;
    /** The document with its files. Each time counts. Fails with {@link GuestRefused} if the PIN is wrong. */
    static open(link: string, { pin }: {
        pin: string;
    }): Promise<GuestContent>;
    /**
     * Hands in a document, which only the readers of the link can open, and returns its id. It has `type` in the field of this
     * name, and in `delivery` which link it came by.
     */
    static send(link: string, { pin, type, fields, files }: {
        pin: string;
        type: string;
        fields: Record<string, unknown>;
        files?: GuestFile[];
    }): Promise<string>;
}
