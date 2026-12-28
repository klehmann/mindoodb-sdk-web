import { manage } from './administration.js';
/**
 * The key that makes a person administrator. At first it is whole on the device that founded the tenant, and is lost
 * with it. Once it is shared, each device of the person has a part, and any two open it together, or one with the sheet.
 *
 * ```ts
 * const sheet = await phone.adminKey.share(); // after a second device was added: print sheet.code
 *
 * await tablet.adminKey.ask('Let Ben in'); // later, to be administrator for five minutes
 * await phone.sync();
 * for (const request of await phone.adminKey.requests()) {
 *   await phone.adminKey.answer(request, true); // only if the person agrees
 * }
 * await tablet.sync(); // now adminKey.state() is open there
 * ```
 */
export class AdminKey {
    /** Use `Tenant.adminKey`. */
    constructor(core) {
        this.core = core;
    }
    core;
    async state() {
        const { access, until, devices } = await manage(this.core, { do: 'adminKey' });
        return { access, openUntil: until ? new Date(until) : undefined, devices };
    }
    /**
     * Gives each device of the person a part, and returns a sheet to print: with it, one device alone can open the key,
     * also a new one after all others were lost. Nobody can show it again. It needs the server, a second device, and the
     * whole or an open key. Do it again after a device was lost, once that one is removed: all earlier parts and sheets
     * are worthless then. A device that is added while the key is open gets a part too.
     */
    share() {
        return manage(this.core, { do: 'shareAdminKey' });
    }
    /**
     * Asks the other devices of the person to open the key here. They show the reason. After a `sync` there and one here,
     * {@link state} has the answer. Nobody answers after ten minutes.
     */
    async ask(reason) {
        await manage(this.core, { do: 'askForAdminKey', reason });
    }
    /** Opens the key with the code of the sheet. */
    async open(code) {
        await manage(this.core, { do: 'openAdminKey', code });
    }
    /** Before the five minutes are over. */
    async lock() {
        await manage(this.core, { do: 'lockAdminKey' });
    }
    /** What the other devices of the person ask this one, after a `sync`. */
    requests() {
        return manage(this.core, { do: 'adminKeyRequests' });
    }
    /** Let the person decide: whoever has the other device in hand is administrator then. */
    async answer(request, allow) {
        await manage(this.core, { do: 'answerAdminKey', id: request.id, allow });
    }
}
