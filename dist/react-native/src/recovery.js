import { manage } from './administration.js';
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
export class Recovery {
    /** Use `Tenant.recovery`. */
    constructor(core) {
        this.core = core;
    }
    core;
    /**
     * Any two of these people can bring the person back from now on, and could also act as them if they agreed to.
     * Replaces an earlier choice. It needs the server.
     */
    async setContacts(names) {
        await manage(this.core, { do: 'setRecoveryContacts', members: names });
    }
    async contacts() {
        const found = await manage(this.core, { do: 'recoveryContacts' });
        return found ? { names: found.names, date: new Date(found.since), isActive: found.isActive } : undefined;
    }
    async removeContacts() {
        await manage(this.core, { do: 'removeRecoveryContacts' });
    }
    /** Who has named the person at this device. */
    peopleToHelp() {
        return manage(this.core, { do: 'peopleToHelp' });
    }
    /**
     * For somebody who has lost their devices: a text to send and a password to say in another way. Only after talking to
     * them, since others may pretend to have lost a device.
     */
    help(name) {
        return manage(this.core, { do: 'helpToRecover', name });
    }
    /**
     * A text to print, best as a QR code, that brings the person back together with this password of at least 8
     * characters. It can be used more than once. Earlier ones are worthless then. It needs the server.
     */
    createSheet({ password }) {
        return manage(this.core, { do: 'createRecoverySheet', password });
    }
    /** No sheet works any more. */
    async removeSheets() {
        await manage(this.core, { do: 'removeRecoverySheets' });
    }
    /** Whether the person could come back after losing this device. */
    protection() {
        return manage(this.core, { do: 'recoveryProtection' });
    }
}
