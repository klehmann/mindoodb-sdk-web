import * as core from '#core';
import { manage } from './administration.js';
import { MindooError } from './mindooError.js';
/** The PIN was wrong, or the link does not work any more. */
export class GuestRefused extends MindooError {
    constructor(message, isLocked, attemptsLeft) {
        super(message, { kind: 'linkRefused', attemptsLeft });
        this.name = 'GuestRefused';
        this.isLocked = isLocked;
    }
    isLocked;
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
export class Guests {
    /** Use `Tenant.guests`. */
    constructor(core) {
        this.core = core;
    }
    core;
    /** Undefined: there are no links for guests. A tenant begins like that. */
    async access() {
        return (await manage(this.core, { do: 'guestAccess' })) ?? undefined;
    }
    /**
     * Whether members of the tenant can make links for guests, and with which limits. Undefined ends all links that there are.
     * For administrators.
     */
    async setAccess(access) {
        await manage(this.core, { do: 'setGuestAccess', access });
    }
    /**
     * To read one document as it is now, with its files. Later changes do not get into the copy. This syncs, so the guest can
     * use the link at once.
     */
    createReadLink(database, id, options) {
        return this.create({ kind: 'read', database, id }, options);
    }
    /**
     * To hand in documents with files, which get into this database. Its name starts with `gfolders_`. Besides the person at
     * this device, `readers` can read them.
     */
    createUploadLink(database, { readers = [], ...options }) {
        return this.create({ kind: 'upload', database, readers }, options);
    }
    create(about, { name, pin, days, limit = 1 }) {
        return manage(this.core, { do: 'createGuestLink', new: { about, name, pin, days, limit } });
    }
    /** Those that this person made, the latest first. */
    async links() {
        const all = await manage(this.core, { do: 'guestLinks' });
        return all.map((l) => ({ ...l, until: new Date(l.until) }));
    }
    /** Asks the server. Undefined if it does not know the link. */
    async usage(link) {
        return (await manage(this.core, { do: 'guestLinkUse', id: link.id })) ?? undefined;
    }
    /** The link does not work any more, also for somebody who has it open. What was handed in stays. This syncs. */
    async revoke(link) {
        await manage(this.core, { do: 'revokeGuestLink', id: link.id });
    }
    /** Also opens a link again that is locked after wrong ones. This syncs. */
    async setPin(link, pin) {
        await manage(this.core, { do: 'setGuestLinkPin', id: link.id, pin });
    }
    // ---- for a guest
    /**
     * What a link says before the PIN. `link` is what {@link createReadLink} returned, or a whole address with it after the
     * `#`.
     */
    static read(link) {
        return ask({ do: 'read', link });
    }
    /** The document with its files. Each time counts. Fails with {@link GuestRefused} if the PIN is wrong. */
    static async open(link, { pin }) {
        const { fields, files } = await ask({ do: 'open', link, pin });
        return { fields, files: files.map((f) => ({ ...f, data: fromBase64(f.data) })) };
    }
    /**
     * Hands in a document, which only the readers of the link can open, and returns its id. It has `type` in the field of this
     * name, and in `delivery` which link it came by.
     */
    static send(link, { pin, type, fields, files = [] }) {
        return ask({ do: 'send', link, pin, kind: type, fields, files: files.map((f) => ({ ...f, data: toBase64(f.data) })) });
    }
}
async function ask(request) {
    const answer = JSON.parse(await core.guest(JSON.stringify(request)));
    const { refused } = answer;
    if (refused)
        throw new GuestRefused(refused.message, refused.isLocked, refused.attemptsLeft ?? undefined);
    return answer;
}
const PIECE = 0x8000;
function toBase64(data) {
    let text = '';
    for (let i = 0; i < data.length; i += PIECE)
        text += String.fromCharCode(...data.subarray(i, i + PIECE));
    return btoa(text);
}
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
