import { follow } from './follow.js';
import { manage } from './administration.js';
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
export class AdminKey {
    /** Use `Tenant.adminKey`. */
    constructor(core) {
        this.core = core;
    }
    core;
    state() {
        return this.stateOf('adminKey');
    }
    async stateOf(what) {
        const { until, ...state } = await manage(this.core, { do: what });
        return { ...state, openUntil: until ? new Date(until) : undefined };
    }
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
    share(devices) {
        return manage(this.core, { do: 'shareAdminKey', devices: devices?.map((d) => d.id) });
    }
    /**
     * Asks the other devices of the person to open the key here. They show the reason. After a `sync` there and one here,
     * {@link state} has the answer. Nobody answers after ten minutes.
     */
    async ask(reason) {
        await manage(this.core, { do: 'askForAdminKey', reason });
    }
    /**
     * The same, and waits for the answer, for at most `timeout` milliseconds: ten minutes if nothing is said, then nobody can
     * answer any more. No `sync` is needed here. `access` is `open` if the person agreed, `refused` if not, and `asked` if
     * nobody has answered. The other device has to learn of it, see {@link requests}.
     */
    async askAndWait(reason, { timeout = 600_000 } = {}) {
        const end = Date.now() + timeout;
        await manage(this.core, { do: 'askForAdminKey', reason, waits: true });
        let isNew = false;
        let wake = () => { };
        const told = () => {
            isNew = true;
            wake();
        };
        // Without a server the answer comes directly from the other device.
        const stop = follow(() => this.core.serverChanges(), told, { failed: () => { } });
        try {
            for (;;) {
                isNew = false;
                const state = await this.stateOf('adminAnswer');
                const left = end - Date.now();
                if (state.access !== 'asked' || left <= 0)
                    return state;
                if (isNew)
                    continue;
                await new Promise((ok) => {
                    const timer = setTimeout(ok, Math.min(left, 10_000));
                    wake = () => (clearTimeout(timer), ok());
                });
            }
        }
        finally {
            stop();
        }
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
