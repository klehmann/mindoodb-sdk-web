import type * as core from '#core';
/** Who something is for. A star, a slash and `Acme` is no person here: use a group. */
export interface Audience {
    people?: string[];
    groups?: string[];
    exceptPeople?: string[];
    exceptGroups?: string[];
}
/** An app that people get. */
export interface PublishedApp {
    id: string;
    version?: string;
    title?: string;
    comment?: string;
    /** How the program registers it, as JSON. In MindooDB Haven, what it exports for an app. */
    data?: unknown;
    audience: Audience;
}
/** Databases that people have on their devices. */
export interface SyncSetup {
    id: string;
    title?: string;
    comment?: string;
    databases: string[];
    /** People cannot change it. Otherwise it is what they start with. */
    isRequired?: boolean;
    audience: Audience;
}
export interface SyncedDatabase {
    database: string;
    isRequired: boolean;
}
/**
 * What programs work with outside of the tenant. `llm`, language models: `allowedEndpoints`, `defaultEndpoint`, `denyUse`,
 * `voice`. `media`, calls: `gatewayUrl`, `mediaUrls`. `events`, websites for events and bookings: `gatewayUrl`, `eventsUrl`,
 * `bookingUrl`.
 */
export type Service = 'llm' | 'media' | 'events';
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
export declare class Provisioning {
    /** Use `Tenant.provisioning`. */
    constructor(core: core.MindooLike);
    private core;
    /** All that administrators hand out. */
    apps(): Promise<PublishedApp[]>;
    /** Those for the person at this device. */
    myApps(): Promise<PublishedApp[]>;
    private list;
    /** Takes the place of one with this id. */
    publishApp(app: PublishedApp): Promise<void>;
    withdrawApp(id: string): Promise<void>;
    syncSetups(): Promise<SyncSetup[]>;
    /** What the person at this device shall have, for `Tenant.sync`. */
    myDatabases(): Promise<SyncedDatabase[]>;
    /** Takes the place of one with this id. */
    publishSyncSetup(setup: SyncSetup): Promise<void>;
    withdrawSyncSetup(id: string): Promise<void>;
    /** The settings of a service, see {@link Service}. Undefined if administrators have not set any. */
    service(service: Service): Promise<Record<string, unknown> | undefined>;
    /** Undefined takes them away. */
    setService(service: Service, settings: Record<string, unknown> | undefined): Promise<void>;
}
