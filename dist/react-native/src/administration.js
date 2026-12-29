export const manage = async (core, request) => JSON.parse(await core.manage(JSON.stringify(request)));
/**
 * Who is in the tenant, in which groups, and what they may do. Members can read all of it, only administrators can
 * change it, and others get it with the next `sync` on both sides.
 *
 * ```ts
 * const { administration } = team;
 * await administration.addToGroup('Editors', ['Ben Miller/Acme']);
 * await administration.setAccess({ create: true, change: false, delete: false, undelete: false, read: true, readOthers: true });
 * await administration.setRule({ operation: 'change', database: 'notes', allow: true, groups: ['Editors'] });
 * await team.sync();
 * ```
 */
export class Administration {
    /** Use `Tenant.administration`. */
    constructor(core) {
        this.core = core;
    }
    core;
    /** Everybody who was let in, also those who were removed. */
    members() {
        return manage(this.core, { do: 'members' });
    }
    /**
     * Takes one device away from somebody, or all. It gets nothing any more, and nothing new from it counts. It keeps what
     * it has, unless you `wipe` it: then it deletes the tenant when it connects next. Also for a device that is out
     * already.
     */
    async removeMember(name, { device, wipe = false } = {}) {
        await manage(this.core, { do: 'removeMember', name, device: device?.id, wipe });
    }
    /** As long as the device has not connected. It stays removed. */
    async cancelWipe(name, device) {
        await manage(this.core, { do: 'cancelWipe', name, device: device?.id });
    }
    groups() {
        return manage(this.core, { do: 'groups' });
    }
    /** Makes the group if there is none. Members are people, other groups, or a star, a slash
     * and `Acme` for all of Acme. */
    async addToGroup(group, members) {
        await manage(this.core, { do: 'addToGroup', group, members });
    }
    async removeFromGroup(group, members) {
        await manage(this.core, { do: 'removeFromGroup', group, members });
    }
    /** Rules that name it stay. */
    async deleteGroup(group) {
        await manage(this.core, { do: 'deleteGroup', group });
    }
    /**
     * Undefined: there are no limits, everybody may do everything, and no rule counts. A new tenant begins like that.
     * For a database with what counts for all, where it has nothing of its own.
     */
    async access(database) {
        return (await manage(this.core, { do: 'access', database })) ?? undefined;
    }
    /**
     * What people may do where no rule says otherwise. Without a database it is for all of them, and switches limits on:
     * only then those of a database and rules count.
     */
    async setAccess(access, database) {
        await manage(this.core, { do: 'setAccess', database, access });
    }
    /** Switches all limits off, also rules. With a database: it is like the others again. */
    async clearAccess(database) {
        await manage(this.core, { do: 'setAccess', database, access: null });
    }
    rules() {
        return manage(this.core, { do: 'rules' });
    }
    /** Adds a rule, or replaces the one with this id. Returns the id. */
    setRule(rule) {
        return manage(this.core, { do: 'setRule', rule });
    }
    async deleteRule(id) {
        await manage(this.core, { do: 'deleteRule', id });
    }
    // ---- further administrators
    /**
     * Makes this device a key of its own to administer the tenant with. Send the answer to whoever founded the tenant, who
     * gives it to {@link addAdmin}. It counts after a `sync` there and then here. Asking again gives the same key. `device`
     * is what people call this device, `password` that of the tenant here.
     */
    requestToBeAdmin({ device, password }) {
        return manage(this.core, { do: 'requestToBeAdmin', label: device, password });
    }
    /** Who asks. Compare the code with the one on their screen before {@link addAdmin}. */
    readAdminRequest(request) {
        return manage(this.core, { do: 'readAdminRequest', request });
    }
    /**
     * They may do all that the founder can, but not make others administrators or decide which servers are trusted.
     * `from`: not before that time.
     */
    async addAdmin(request, { from } = {}) {
        await manage(this.core, { do: 'addAdmin', request, from: from?.getTime() });
    }
    /** Those whom the founder added, also after their time is over. */
    async admins() {
        const all = await manage(this.core, { do: 'admins' });
        return all.map(({ from, until, ...a }) => ({ ...a, from: new Date(from), until: until == null ? undefined : new Date(until) }));
    }
    /** From `date` on, or at once, what they do as administrator does not count any more. What they did stays. */
    async endAdmin(admin, date) {
        await manage(this.core, { do: 'endAdmin', id: admin.id, at: date?.getTime() });
    }
    /** Takes the end back, also one that has passed: then they are administrator again from now on. */
    async resumeAdmin(admin) {
        await manage(this.core, { do: 'resumeAdmin', id: admin.id });
    }
    // ---- databases and servers
    /**
     * Erases documents with their history and files, here at once, and on servers and all other devices when they sync.
     * Nothing brings them back. Returns the id of the order.
     */
    purge(database, documents, { reason } = {}) {
        return manage(this.core, { do: 'purge', database, documents, reason });
    }
    /** What administrators had erased, the latest first. */
    async purges() {
        const all = await manage(this.core, { do: 'purges' });
        return all.map(({ reason, date, ...p }) => ({ ...p, reason: reason ?? undefined, date: new Date(date) }));
    }
    /**
     * For devices and servers that have not done it yet. What is erased stays erased there, but a device that still has a
     * document brings it back.
     */
    async cancelPurge(purge) {
        await manage(this.core, { do: 'cancelPurge', id: purge.id });
    }
    /** Undefined: everybody in the tenant can start a database. */
    async allowedDatabases() {
        return (await manage(this.core, { do: 'allowedDatabases' })) ?? undefined;
    }
    /**
     * From now on, everybody, also administrators, can only open and sync these databases. What is there already in others
     * stays where it is. Undefined: all.
     */
    async setAllowedDatabases(databases) {
        await manage(this.core, { do: 'setAllowedDatabases', databases });
    }
    /**
     * Those whose word counts for when something was written, see `Database.asOf` with `confirmed`. `publish` adds the server
     * of the tenant.
     */
    async trustedServers() {
        const all = await manage(this.core, { do: 'trustedServers' });
        return all.map(({ id, url }) => ({ id, url: url ?? undefined }));
    }
    /** Asks the server at this address for its key. Only for whoever founded the tenant. */
    async trustServer(url) {
        await manage(this.core, { do: 'trustServer', url });
    }
    /** Its word does not count any more for what comes from now on. */
    async distrustServer(server) {
        await manage(this.core, { do: 'distrustServer', id: server.id });
    }
    // ---- mail of groups
    /** Where mail for all members of a group goes. */
    groupMails() {
        return manage(this.core, { do: 'groupMails' });
    }
    /** Undefined takes the address away. */
    async setGroupMail(group, address) {
        await manage(this.core, { do: 'setGroupMail', group, address });
    }
    teamMailboxes() {
        return manage(this.core, { do: 'teamMailboxes' });
    }
    /** Gives a group the databases of a {@link TeamMailbox}. Returns the id. One that is there stays. */
    createTeamMailbox(group) {
        return manage(this.core, { do: 'createTeamMailbox', group });
    }
    /** Nobody can read its databases any more. */
    async removeTeamMailbox(group) {
        await manage(this.core, { do: 'removeTeamMailbox', group });
    }
}
