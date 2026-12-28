import type * as core from '#core';
export interface RecoveryContacts {
    names: string[];
    /** When they were named. */
    date: Date;
    /** False if an administrator has withdrawn it: then name them again. */
    isActive: boolean;
}
/** What somebody hands to a person who has lost their devices, or a sheet with its password. */
export interface Help {
    /** To send or to show as a QR code. */
    text: string;
    /** To say in another way, such as on the phone. */
    password: string;
}
/** What would be left after this device was lost. */
export interface RecoveryProtection {
    /** Of the person, with this one. */
    devices: number;
    /** Two of them can still help. */
    hasContacts: boolean;
    hasSheet: boolean;
    /** By any of them. Otherwise nobody can bring the person back. */
    isProtected: boolean;
}
/**
 * Ways back for a person who has lost all devices. Without one, nobody can bring them back, not even an administrator:
 * what they had is encrypted with keys that only their devices have. See `Tenant.recover`.
 *
 * ```ts
 * await anna.recovery.setContacts(['Ben Miller/Acme', 'Cleo Jones/Acme', 'Dora Lee/Acme']);
 *
 * // Anna has lost her phone and calls two of them.
 * const help = [await ben.recovery.help('Anna Smith/Acme'), await cleo.recovery.help('Anna Smith/Acme')];
 * const back = await Tenant.recover(directory, { password: newPassword, device: 'New phone', help });
 * ```
 */
export declare class Recovery {
    /** Use `Tenant.recovery`. */
    constructor(core: core.MindooLike);
    private core;
    /**
     * Any two of these people can bring the person back from now on, and could also act as them if they agreed to.
     * Replaces an earlier choice. It needs the server.
     */
    setContacts(names: string[]): Promise<void>;
    contacts(): Promise<RecoveryContacts | undefined>;
    removeContacts(): Promise<void>;
    /** Who has named the person at this device. */
    peopleToHelp(): Promise<string[]>;
    /**
     * For somebody who has lost their devices: a text to send and a password to say in another way. Only after talking to
     * them, since others may pretend to have lost a device.
     */
    help(name: string): Promise<Help>;
    /**
     * A text to print, best as a QR code, that brings the person back together with this password of at least 8
     * characters. It can be used more than once. Earlier ones are worthless then. It needs the server.
     */
    createSheet({ password }: {
        password: string;
    }): Promise<string>;
    /** No sheet works any more. */
    removeSheets(): Promise<void>;
    /** Whether the person could come back after losing this device. */
    protection(): Promise<RecoveryProtection>;
}
