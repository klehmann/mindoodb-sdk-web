import { manage } from './administration.js';
/**
 * What administrators decide for the programs of the people: which apps they get, which databases they have on their devices,
 * and which services programs may use. MindooDB Haven follows it, and so can yours. No server enforces it.
 *
 * ```ts
 * const { provisioning } = team;
 * await provisioning.publishSyncSetup({ id: 'sales', databases: ['customers'], audience: { groups: ['Sales'] } });
 *
 * // On the devices of the others.
 * await team.sync((await provisioning.myDatabases()).map((d) => d.database));
 * ```
 */
export class Provisioning {
    /** Use `Tenant.provisioning`. */
    constructor(core) {
        this.core = core;
    }
    core;
    /** All that administrators hand out. */
    apps() {
        return this.list('apps');
    }
    /** Those for the person at this device. */
    myApps() {
        return this.list('myApps');
    }
    async list(what) {
        const all = await manage(this.core, { do: what });
        return all.map((x) => ({ ...x, comment: x.comment ?? undefined }));
    }
    /** Takes the place of one with this id. */
    async publishApp(app) {
        await manage(this.core, { do: 'publishApp', app });
    }
    async withdrawApp(id) {
        await manage(this.core, { do: 'withdrawApp', id });
    }
    syncSetups() {
        return this.list('syncSetups');
    }
    /** What the person at this device shall have, for `Tenant.sync`. */
    myDatabases() {
        return manage(this.core, { do: 'myDatabases' });
    }
    /** Takes the place of one with this id. */
    async publishSyncSetup(setup) {
        await manage(this.core, { do: 'publishSyncSetup', setup });
    }
    async withdrawSyncSetup(id) {
        await manage(this.core, { do: 'withdrawSyncSetup', id });
    }
    /** The settings of a service, see {@link Service}. Undefined if administrators have not set any. */
    async service(service) {
        return (await manage(this.core, { do: 'service', service })) ?? undefined;
    }
    /** Undefined takes them away. */
    async setService(service, settings) {
        await manage(this.core, { do: 'setService', service, settings });
    }
}
