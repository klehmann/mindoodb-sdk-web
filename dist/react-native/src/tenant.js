import * as core from '#core';
import { AdminKey } from './adminKey.js';
import { Administration } from './administration.js';
import { Guests } from './guests.js';
import { Keys } from './keys.js';
import { Provisioning } from './provisioning.js';
import { Recovery } from './recovery.js';
import { Database, toPath } from './database.js';
import { Draft } from './draft.js';
import { follow } from './follow.js';
const STORAGE = { encrypted: core.Storage.Encrypted, plain: core.Storage.Plain, files: core.Storage.Files };
const REACH = { everywhere: core.Reach.Everywhere, network: core.Reach.Network, machine: core.Reach.Machine };
/** For a device where nobody types one: keep it in the keychain. */
export const newPassword = () => core.newPassword();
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
export class Tenant {
    constructor(core) {
        this.core = core;
        this.id = core.tenantId();
        this.isAdmin = core.isAdmin();
        this.deviceCode = core.deviceCode();
        this.administration = new Administration(core);
        this.adminKey = new AdminKey(core);
        this.recovery = new Recovery(core);
        this.keys = new Keys(core);
        this.guests = new Guests(core);
        this.provisioning = new Provisioning(core);
    }
    core;
    opened = new Map();
    id;
    /** When this was opened, also while the key is locked, see {@link adminKey}. */
    isAdmin;
    /** For comparing before another device approves this one. */
    deviceCode;
    /** Members, groups and rights. */
    administration;
    adminKey;
    recovery;
    /** Keys for some people of the tenant. */
    keys;
    /** Links for people who are not in the tenant. */
    guests;
    /** Apps, databases and services that administrators set up for others. */
    provisioning;
    static exists(directory) {
        return core.hasTenant(toPath(directory));
    }
    /**
     * Deletes a tenant from this device without its password, such as when nobody knows it any more. What was not synced
     * is lost. No object of it may be in use.
     */
    static delete(directory) {
        return core.deleteAt(toPath(directory));
    }
    /**
     * Founds a tenant, of which this device is the administrator. People read its label; its {@link id}
     * is made here and is unique.
     */
    static async create(directory, { label, name, password, storage = 'encrypted' }) {
        await core.setStorage(toPath(directory), STORAGE[storage]);
        return new Tenant(await core.createTenant(toPath(directory), label, name, password));
    }
    static async open(directory, { password }) {
        return new Tenant(await core.openTenant(toPath(directory), password));
    }
    /**
     * Asks to be let into a tenant. Returns a code to compare with the administrator. Then
     * {@link enter} until it returns something.
     */
    static async askToJoin(directory, { link, name, password, device, storage = 'encrypted' }) {
        await core.setStorage(toPath(directory), STORAGE[storage]);
        return core.askToJoin(toPath(directory), link, name, password, device);
    }
    /**
     * Asks to be let into a tenant without a link. Returns a text without secrets for a device that can let this one
     * in, to show as QR code or to send: one of the same person (`addOwnDevice` there), or an administrator's
     * (`readRequest` there). Then `enter` with the address of the server.
     */
    static async requestToJoin(directory, { name, password, device, storage = 'encrypted' }) {
        await core.setStorage(toPath(directory), STORAGE[storage]);
        return core.requestToJoin(toPath(directory), name, password, device);
    }
    /** What {@link requestToJoin} returned, as long as it is waiting. */
    static waitingRequest(directory) {
        return core.waitingRequest(toPath(directory));
    }
    /** The code of a request that is still waiting. */
    static waitingCode(directory) {
        return core.waitingCode(toPath(directory));
    }
    /**
     * So many seconds the server wants to be left alone, if this device, or others with the same address on the internet, asked it
     * too often. Until then {@link enter} returns undefined whether somebody let it in or not.
     */
    static async secondsToWait(directory) {
        return core.secondsToWait(toPath(directory));
    }
    /**
     * Undefined as long as nobody let this device in. Asking every 15 seconds is enough, servers limit it. After
     * `requestToJoin` it needs the address of the `server` once, or what an administrator with another program
     * answered, `mdb://join-response/…`.
     */
    static async enter(directory, { password, server }) {
        const entered = await core.enter(toPath(directory), password, server);
        return entered && new Tenant(entered);
    }
    /**
     * Makes this device one of somebody who has lost all of theirs, with the `help` of two contacts, see `Recovery.help`, or
     * with one sheet and its password. `password` is a new one for this device. Undefined if the server wants to be left
     * alone: then go on with {@link enter}. Contacts are renewed: what the two gave is worthless afterwards.
     */
    static async recover(directory, { password, device, help, server, storage = 'encrypted' }) {
        await core.setStorage(toPath(directory), STORAGE[storage]);
        const back = await core.recover(toPath(directory), password, device, JSON.stringify(help), server);
        return back && new Tenant(back);
    }
    /** What people call the tenant. Only members can read it. */
    label() {
        return this.core.label();
    }
    /** `T` is what its documents look like, if they are all alike. */
    database(name) {
        // The same one each time, so that a component does not take it for another.
        const known = this.opened.get(name) ?? new Database(this.core, name);
        this.opened.set(name, known);
        return known;
    }
    /** When the app goes to the background: the next start is quicker. */
    pause() {
        return this.core.pause();
    }
    /** Lets go of the files. Nothing of this tenant can be used afterwards. */
    close() {
        this.core.uniffiDestroy();
    }
    // ---- the server
    server() {
        return this.core.server();
    }
    /**
     * Only on this device, and nobody else learns of it. The data stays as it is: the password protects the keys to it.
     * If the app is ended meanwhile, either the old or the new one is right.
     */
    changePassword({ from, to }) {
        return this.core.changePassword(from, to);
    }
    /** Puts the tenant on a server. `user` is the identity file of somebody who may create tenants there. */
    publish(url, user) {
        return this.core.publish(url, user?.file, user?.password);
    }
    /**
     * With the server: the databases that are here, and `databases`. `onProgress` is told now and then
     * how far it is.
     */
    sync(databases = [], onProgress) {
        return this.run(undefined, databases, onProgress);
    }
    async run(device, databases, onProgress) {
        const run = this.core.sync(device, databases);
        try {
            for (let step = await run.next(); step; step = await run.next())
                onProgress?.(step);
            return await run.result();
        }
        finally {
            run.uniffiDestroy();
        }
    }
    /** Ends the {@link sync} that is running soon. The next one goes on from there. */
    cancelSync() {
        this.core.cancelSync();
    }
    /** Something is new on the server, or the connection is back: time for {@link sync}. */
    onServerChange(changed, failed) {
        return follow(() => this.core.serverChanges(), changed, { failed });
    }
    // ---- drafts
    /** See {@link Draft}. */
    async createDraft(label) {
        const id = await this.core.createDraft(label);
        return (await this.drafts()).find((d) => d.id === id);
    }
    /** The oldest first. They are still there after the app was closed. */
    async drafts() {
        const all = JSON.parse(await this.core.drafts());
        return all.map((d) => new Draft(this.core, (name) => this.database(name), d));
    }
    // ---- directly between devices
    /**
     * From now on other devices of the tenant can sync with this one, without the server. They learn
     * about it by the next {@link sync}. `label` is what people call this device. An app for iOS names
     * `_mindoodb._udp` below `NSBonjourServices` in its Info.plist, and says why in
     * `NSLocalNetworkUsageDescription`.
     */
    startDirect({ label, reach = 'everywhere' }) {
        return this.core.startDirect(REACH[reach], label);
    }
    stopDirect() {
        return this.core.stopDirect();
    }
    get isDirect() {
        return this.core.isDirect();
    }
    /** The others that can be reached, as far as this device knows by its last sync. */
    devices() {
        return this.core.devices();
    }
    /** As {@link sync}, but with one of the {@link devices}. */
    syncWith(device, databases = [], onProgress) {
        return this.run(device.id, databases, onProgress);
    }
    // ---- people and devices
    /**
     * A link with which people can ask to join. `label` is a note for administrators. With a `person`, such as `Ben
     * Miller/Acme`, it is only for them and needs no code: whoever has the link is taken for them.
     */
    invite({ label, days = 7, person } = {}) {
        return this.core.invite(label, days, person);
    }
    /**
     * What `requestToJoin` returned on another device. Compare the `code`, then decide.
     */
    readRequest(text) {
        return this.core.readRequest(text);
    }
    joinRequests() {
        return this.core.joinRequests();
    }
    decideRequest(request, accept) {
        return this.core.decideJoinRequest(request.id, accept);
    }
    /**
     * The databases of the tenant that this device has something of, each with how many changes are not on the server yet.
     * There may be more on the server.
     */
    databases() {
        return this.core.databases();
    }
    /**
     * Deletes a database from this device, with its files and what drafts changed in it. It stays on the server and with
     * others, and comes back when `sync` gets its name. Fails if there are changes that are not on the server, unless
     * `unsentToo`: they are lost then.
     */
    deleteDatabase(name, { unsentToo = false } = {}) {
        return this.core.deleteDatabase(name, unsentToo);
    }
    /**
     * Deletes all of the tenant from this device, also the keys. The server and others keep what they have, but this
     * device has to join again. Fails if there are changes that are not on the server, or if this device founded the
     * tenant and so has the only keys of its administrator, unless `anyway`. Then nothing can be done with this object.
     */
    deleteFromDevice({ anyway = false } = {}) {
        return this.core.deleteTenant(anyway);
    }
    /**
     * Whether this device may add others of the same person. Administrators can take that right.
     */
    canAddDevices() {
        return this.core.canAddDevices();
    }
    /**
     * Lets another device of the same person in, without an administrator, and gives it the keys. `request` is what
     * `requestToJoin` returned there. Whoever has that device can read all that this person can, so take the request
     * from its screen, or compare the code of `readRequest` first.
     */
    addOwnDevice(request) {
        return this.core.addOwnDevice(request);
    }
    /**
     * Those that were added with `addOwnDevice`.
     */
    ownDevices() {
        return this.core.ownDevices();
    }
    /**
     * From the next `sync` on it gets nothing any more. If it was stolen, an administrator has to remove it: it can add
     * devices itself.
     */
    removeOwnDevice(device) {
        return this.core.removeOwnDevice(device.id);
    }
    /** Whether this device has the keys of its person. If an administrator let it in, another one has to approve it. */
    isApproved() {
        return this.core.isApproved();
    }
    waitingDevices() {
        return this.core.waitingDevices();
    }
    decideDevice(device, approve) {
        return this.core.decideDevice(device.id, approve);
    }
}
