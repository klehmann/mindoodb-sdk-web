import type * as core from '#core';
import { type MemberDevice } from './administration.ts';
/**
 * What a device can do as administrator. `none`: the person is none. `whole`: everything, and only this device has the key.
 * `locked`: another device of the person, or the sheet, has to open the key. `asked`: another device was asked and has not
 * answered yet. `refused`: the person said no there. `open`: everything, for a few minutes.
 */
export type AdminAccess = 'none' | 'whole' | 'locked' | 'asked' | 'refused' | 'open';
export interface AdminKeyState {
    access: AdminAccess;
    /** If it is open. */
    openUntil?: Date;
    /** The labels of the devices with a part. */
    devices: string[];
    /** It is the key of whoever founded the tenant, which can make others administrators, and not one of this device alone. */
    isFounder: boolean;
}
export interface AdminKeySheet {
    /** To print, best as a QR code: nobody can show it again. */
    code: string;
    /** The labels of the devices with a part. */
    devices: string[];
}
/** Another device of the person wants to act as administrator. */
export interface AdminKeyRequest {
    id: string;
    /** The label of that device. */
    device: string;
    /** What for, as that device says. */
    reason: string;
}
/**
 * The key that makes a person administrator. At first it is whole on the device that founded the tenant, and is lost
 * with it. Once it is shared, each device of the person has a part, and any two open it together, or one with the sheet.
 *
 * ```ts
 * const sheet = await phone.adminKey.share(); // after a second device was added: print sheet.code
 *
 * await tablet.adminKey.ask('Let Ben in'); // later, to be administrator for five minutes; or `askAndWait`
 * await phone.sync();
 * for (const request of await phone.adminKey.requests()) {
 *   await phone.adminKey.answer(request, true); // only if the person agrees
 * }
 * await tablet.sync(); // now adminKey.state() is open there
 * ```
 */
export declare class AdminKey {
    /** Use `Tenant.adminKey`. */
    constructor(core: core.MindooLike);
    private core;
    state(): Promise<AdminKeyState>;
    private stateOf;
    /**
     * Gives each device of the person a part, and returns a sheet to print: with it, one device alone can open the key,
     * also a new one after all others were lost. Nobody can show it again. It needs the server, a second device, and the
     * whole or an open key. Do it again after a device was lost, once that one is removed, and destroy the earlier sheet:
     * the key stays the same, so a lost device and that sheet still open it. A device that is added while the key is open gets a part too.
     *
     * Without `devices`, all of the person's devices get a part. That fails if a device that has been removed had added some
     * of them, since a thief may have done it: look at `addedBy` of your own `devices` in `members`, remove those you do not
     * know, and pass the others.
     */
    share(devices?: MemberDevice[]): Promise<AdminKeySheet>;
    /**
     * Asks the other devices of the person to open the key here. They show the reason. After a `sync` there and one here,
     * {@link state} has the answer. Nobody answers after ten minutes.
     */
    ask(reason: string): Promise<void>;
    /**
     * The same, and waits for the answer, for at most `timeout` milliseconds: ten minutes if nothing is said, then nobody can
     * answer any more. No `sync` is needed here. `access` is `open` if the person agreed, `refused` if not, and `asked` if
     * nobody has answered. The other device has to learn of it, see {@link requests}.
     */
    askAndWait(reason: string, { timeout }?: {
        timeout?: number;
    }): Promise<AdminKeyState>;
    /** Opens the key with the code of the sheet. */
    open(code: string): Promise<void>;
    /** Before the five minutes are over. */
    lock(): Promise<void>;
    /** What the other devices of the person ask this one, after a `sync`. */
    requests(): Promise<AdminKeyRequest[]>;
    /** Let the person decide: whoever has the other device in hand is administrator then. */
    answer(request: AdminKeyRequest, allow: boolean): Promise<void>;
}
