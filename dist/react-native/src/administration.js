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
}
