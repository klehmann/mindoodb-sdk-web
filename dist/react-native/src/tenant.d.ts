import * as core from '#core';
import { AdminKey } from './adminKey.ts';
import { Administration } from './administration.ts';
import { Guests } from './guests.ts';
import { Keys } from './keys.ts';
import { Provisioning } from './provisioning.ts';
import { Recovery, type Help } from './recovery.ts';
import { Database } from './database.ts';
import { Draft } from './draft.ts';
import { type Stop } from './follow.ts';
import type { Fields } from './values.ts';
export type { Device, JoinRequest, LocalDatabase, OwnDevice, SyncProgress, SyncResult } from '#core';
/**
 * How entries are kept. `encrypted` is the default. MindooDB for Node.js can use `plain` and `files`
 * too; there others can read who wrote when, but no content.
 */
export type Storage = 'encrypted' | 'plain' | 'files';
/**
 * Who can sync directly with this device: `everywhere` also over the internet, where relays may pass on
 * what they cannot read; `network` only in the same network, which needs no internet; `machine` only
 * on this device itself, for tests.
 */
export type Reach = 'everywhere' | 'network' | 'machine';
export interface Person {
    /** With their organization, `Anna Smith/Acme` or `cn=Anna Smith/o=Acme`: rules can then apply to all of Acme. */
    name: string;
    /** Protects the keys on this device. */
    password: string;
    /** Cannot be changed later. */
    storage?: Storage;
}
/** For a device where nobody types one: keep it in the keychain. */
export declare const newPassword: () => string;
/**
 * A tenant on this device: the databases that some people share, with the keys of one of them.
 * Everything is in one directory.
 *
 * ```ts
 * const team = await Tenant.create(`${directory}/team`, { label: 'Our team', name: 'Anna Smith/Acme', password });
 * const notes = team.database('notes');
 * const id = await notes.create({ title: 'Milk' });
 * ```
 */
export declare class Tenant {
    private constructor();
    private core;
    private readonly opened;
    readonly id: string;
    /** When this was opened, also while the key is locked, see {@link adminKey}. */
    readonly isAdmin: boolean;
    /** For comparing before another device approves this one. */
    readonly deviceCode: string;
    /** Members, groups and rights. */
    readonly administration: Administration;
    readonly adminKey: AdminKey;
    readonly recovery: Recovery;
    /** Keys for some people of the tenant. */
    readonly keys: Keys;
    /** Links for people who are not in the tenant. */
    readonly guests: Guests;
    /** Apps, databases and services that administrators set up for others. */
    readonly provisioning: Provisioning;
    static exists(directory: string): Promise<boolean>;
    /**
     * Deletes a tenant from this device without its password, such as when nobody knows it any more. What was not synced
     * is lost. No object of it may be in use.
     */
    static delete(directory: string): Promise<void>;
    /**
     * Founds a tenant, of which this device is the administrator. People read its label; its {@link id}
     * is made here and is unique.
     */
    static create(directory: string, { label, name, password, storage }: Person & {
        label: string;
    }): Promise<Tenant>;
    static open(directory: string, { password }: {
        password: string;
    }): Promise<Tenant>;
    /**
     * Asks to be let into a tenant. Returns a code to compare with the administrator. Then
     * {@link enter} until it returns something.
     */
    static askToJoin(directory: string, { link, name, password, device, storage }: Person & {
        link: string;
        device: string;
    }): Promise<string>;
    /**
     * Asks to be let into a tenant without a link. Returns a text without secrets for a device that can let this one
     * in, to show as QR code or to send: one of the same person (`addOwnDevice` there), or an administrator's
     * (`readRequest` there). Then `enter` with the address of the server.
     */
    static requestToJoin(directory: string, { name, password, device, storage }: Person & {
        device: string;
    }): Promise<string>;
    /** What {@link requestToJoin} returned, as long as it is waiting. */
    static waitingRequest(directory: string): Promise<string | undefined>;
    /** The code of a request that is still waiting. */
    static waitingCode(directory: string): Promise<string | undefined>;
    /**
     * So many seconds the server wants to be left alone, if this device, or others with the same address on the internet, asked it
     * too often. Until then {@link enter} returns undefined whether somebody let it in or not.
     */
    static secondsToWait(directory: string): Promise<number | undefined>;
    /**
     * Undefined as long as nobody let this device in. Asking every 15 seconds is enough, servers limit it. After
     * `requestToJoin` it needs the address of the `server` once, or what an administrator with another program
     * answered, `mdb://join-response/…`.
     */
    static enter(directory: string, { password, server }: {
        password: string;
        server?: string;
    }): Promise<Tenant | undefined>;
    /**
     * Makes this device one of somebody who has lost all of theirs, with the `help` of two contacts, see `Recovery.help`, or
     * with one sheet and its password. `password` is a new one for this device. Undefined if the server wants to be left
     * alone: then go on with {@link enter}. Contacts are renewed: what the two gave is worthless afterwards.
     */
    static recover(directory: string, { password, device, help, server, storage }: {
        password: string;
        device: string;
        help: Help[];
        server?: string;
        storage?: Person['storage'];
    }): Promise<Tenant | undefined>;
    /** What people call the tenant. Only members can read it. */
    label(): Promise<string>;
    /** `T` is what its documents look like, if they are all alike. */
    database<T extends object = Fields>(name: string): Database<T>;
    /** When the app goes to the background: the next start is quicker. */
    pause(): Promise<void>;
    /** Lets go of the files. Nothing of this tenant can be used afterwards. */
    close(): void;
    server(): Promise<string | undefined>;
    /**
     * Only on this device, and nobody else learns of it. The data stays as it is: the password protects the keys to it.
     * If the app is ended meanwhile, either the old or the new one is right.
     */
    changePassword({ from, to }: {
        from: string;
        to: string;
    }): Promise<void>;
    /** Puts the tenant on a server. `user` is the identity file of somebody who may create tenants there. */
    publish(url: string, user?: {
        file: string;
        password: string;
    }): Promise<void>;
    /**
     * With the server: the databases that are here, and `databases`. `onProgress` is told now and then
     * how far it is.
     */
    sync(databases?: string[], onProgress?: (progress: core.SyncProgress) => void): Promise<core.SyncResult>;
    private run;
    /** Ends the {@link sync} that is running soon. The next one goes on from there. */
    cancelSync(): void;
    /** Something is new on the server, or the connection is back: time for {@link sync}. */
    onServerChange(changed: () => void, failed?: (e: unknown) => void): Stop;
    /** See {@link Draft}. */
    createDraft(label?: string): Promise<Draft>;
    /** The oldest first. They are still there after the app was closed. */
    drafts(): Promise<Draft[]>;
    /**
     * From now on other devices of the tenant can sync with this one, without the server. They learn
     * about it by the next {@link sync}. `label` is what people call this device. An app for iOS names
     * `_mindoodb._udp` below `NSBonjourServices` in its Info.plist, and says why in
     * `NSLocalNetworkUsageDescription`.
     */
    startDirect({ label, reach }: {
        label: string;
        reach?: Reach;
    }): Promise<void>;
    stopDirect(): Promise<void>;
    get isDirect(): boolean;
    /** The others that can be reached, as far as this device knows by its last sync. */
    devices(): Promise<core.Device[]>;
    /** As {@link sync}, but with one of the {@link devices}. */
    syncWith(device: core.Device, databases?: string[], onProgress?: (progress: core.SyncProgress) => void): Promise<core.SyncResult>;
    /**
     * A link with which people can ask to join. `label` is a note for administrators. With a `person`, such as `Ben
     * Miller/Acme`, it is only for them and needs no code: whoever has the link is taken for them.
     */
    invite({ label, days, person }?: {
        label?: string;
        days?: number;
        person?: string;
    }): Promise<string>;
    /**
     * What `requestToJoin` returned on another device. Compare the `code`, then decide.
     */
    readRequest(text: string): Promise<core.JoinRequest>;
    joinRequests(): Promise<core.JoinRequest[]>;
    decideRequest(request: core.JoinRequest, accept: boolean): Promise<void>;
    /**
     * The databases of the tenant that this device has something of, each with how many changes are not on the server yet.
     * There may be more on the server.
     */
    databases(): Promise<core.LocalDatabase[]>;
    /**
     * Deletes a database from this device, with its files and what drafts changed in it. It stays on the server and with
     * others, and comes back when `sync` gets its name. Fails if there are changes that are not on the server, unless
     * `unsentToo`: they are lost then.
     */
    deleteDatabase(name: string, { unsentToo }?: {
        unsentToo?: boolean | undefined;
    }): Promise<void>;
    /**
     * Deletes all of the tenant from this device, also the keys. The server and others keep what they have, but this
     * device has to join again. Fails if there are changes that are not on the server, or if this device founded the
     * tenant and so has the only keys of its administrator, unless `anyway`. Then nothing can be done with this object.
     */
    deleteFromDevice({ anyway }?: {
        anyway?: boolean | undefined;
    }): Promise<void>;
    /**
     * Whether this device may add others of the same person. Administrators can take that right.
     */
    canAddDevices(): Promise<boolean>;
    /**
     * Lets another device of the same person in, without an administrator, and gives it the keys. `request` is what
     * `requestToJoin` returned there. Whoever has that device can read all that this person can, so take the request
     * from its screen, or compare the code of `readRequest` first.
     */
    addOwnDevice(request: string): Promise<void>;
    /**
     * Those that were added with `addOwnDevice`.
     */
    ownDevices(): Promise<core.OwnDevice[]>;
    /**
     * From the next `sync` on it gets nothing any more. If it was stolen, an administrator has to remove it: it can add
     * devices itself.
     */
    removeOwnDevice(device: core.OwnDevice): Promise<void>;
    /** Whether this device has the keys of its person. If an administrator let it in, another one has to approve it. */
    isApproved(): Promise<boolean>;
    waitingDevices(): Promise<core.OwnDevice[]>;
    decideDevice(device: core.OwnDevice, approve: boolean): Promise<void>;
}
