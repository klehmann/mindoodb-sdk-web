import * as core from '#core';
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
    }
    core;
    databases = new Map();
    id;
    isAdmin;
    /** For comparing before another device approves this one. */
    deviceCode;
    static exists(directory) {
        return core.hasTenant(toPath(directory));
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
    /** The code of a request that is still waiting. */
    static waitingCode(directory) {
        return core.waitingCode(toPath(directory));
    }
    /** Undefined as long as nobody let this device in. */
    static async enter(directory, { password }) {
        const entered = await core.enter(toPath(directory), password);
        return entered && new Tenant(entered);
    }
    /** What people call the tenant. Only members can read it. */
    label() {
        return this.core.label();
    }
    /** `T` is what its documents look like, if they are all alike. */
    database(name) {
        // The same one each time, so that a component does not take it for another.
        const known = this.databases.get(name) ?? new Database(this.core, name);
        this.databases.set(name, known);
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
    /** A link with which people can ask to join. `label` is a note for administrators. */
    invite({ label, days = 7 } = {}) {
        return this.core.invite(label, days);
    }
    joinRequests() {
        return this.core.joinRequests();
    }
    decideRequest(request, accept) {
        return this.core.decideJoinRequest(request.id, accept);
    }
    /** Whether this device has the keys of its person. A second device gets them from the first. */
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
