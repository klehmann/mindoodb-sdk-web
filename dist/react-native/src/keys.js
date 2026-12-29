import { manage } from './administration.js';
/**
 * Keys for some people of the tenant. What is written with one, only they can read, not even the administrator. For a whole
 * database, or for single documents. Only administrators can make them.
 *
 * ```ts
 * await team.keys.create('board', { title: 'The board', people: ['Ben Miller/Acme'] });
 * await team.database('decisions').create({ title: 'New office' }, { key: 'board' });
 * await team.sync(['decisions']);
 * ```
 */
export class Keys {
    /** Use `Tenant.keys`. */
    constructor(core) {
        this.core = core;
    }
    core;
    /** Also those that this device does not have. */
    async all() {
        const all = await manage(this.core, { do: 'keys' });
        return all.map((k) => ({ ...k, comment: k.comment ?? undefined }));
    }
    /** Makes a key for these people and the one at this device. The others get it with the next `sync` on both sides. */
    async create(id, { title, comment, people = [] } = {}) {
        await manage(this.core, { do: 'createKey', id, title, comment, members: people });
    }
    /** They can read all that was written with it, also before. */
    async share(id, people) {
        await manage(this.core, { do: 'shareKey', id, members: people });
    }
    /**
     * Their devices delete the key, and the others get a new one: what is written from then on stays closed even to somebody
     * who kept a copy of the old one.
     */
    async unshare(id, people) {
        await manage(this.core, { do: 'unshareKey', id, members: people });
    }
    /** Nobody gets it any more. Whoever has it keeps it, and with it the documents. */
    async delete(id) {
        await manage(this.core, { do: 'deleteKey', id });
    }
    /** The key of new documents in a database. Undefined: everybody in the tenant can read them. */
    async ofDatabase(database) {
        return (await manage(this.core, { do: 'databaseKey', database })) ?? undefined;
    }
    /**
     * From the next `sync` on, all devices create documents in this database with the key, unless they name another one or
     * readers. Those that are there stay as they are. It needs limits, see `Administration.setAccess`.
     */
    async setForDatabase(database, id) {
        await manage(this.core, { do: 'setDatabaseKey', database, id });
    }
}
