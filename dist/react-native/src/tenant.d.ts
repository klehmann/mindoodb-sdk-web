import * as core from '#core';
import { Database } from './database.ts';
import { Draft } from './draft.ts';
import { type Stop } from './follow.ts';
import type { Fields } from './values.ts';
export type { Device, JoinRequest, OwnDevice, SyncProgress, SyncResult } from '#core';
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
    private databases;
    readonly id: string;
    readonly isAdmin: boolean;
    /** For comparing before another device approves this one. */
    readonly deviceCode: string;
    static exists(directory: string): Promise<boolean>;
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
    /** The code of a request that is still waiting. */
    static waitingCode(directory: string): Promise<string | undefined>;
    /** Undefined as long as nobody let this device in. */
    static enter(directory: string, { password }: {
        password: string;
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
    /** A link with which people can ask to join. `label` is a note for administrators. */
    invite({ label, days }?: {
        label?: string;
        days?: number;
    }): Promise<string>;
    joinRequests(): Promise<core.JoinRequest[]>;
    decideRequest(request: core.JoinRequest, accept: boolean): Promise<void>;
    /** Whether this device has the keys of its person. A second device gets them from the first. */
    isApproved(): Promise<boolean>;
    waitingDevices(): Promise<core.OwnDevice[]>;
    decideDevice(device: core.OwnDevice, approve: boolean): Promise<void>;
}
