import type * as core from '#core';
/** Somebody who was let into the tenant, also after they were removed. */
export interface Member {
    name: string;
    /** The person at this device. */
    isMe: boolean;
    /** Those that name the person. A group can be in others. */
    groups: string[];
    devices: MemberDevice[];
}
export interface MemberDevice {
    id: string;
    label: string;
    /** It gets nothing any more: an administrator removed it, or the person did. */
    isRemoved: boolean;
    /** It shall delete the tenant when it connects next. */
    shallWipe: boolean;
    isThis: boolean;
    /** The `id` of the device that added it. Missing if an administrator let it in. */
    addedBy?: string;
}
export interface MemberGroup {
    name: string;
    members: string[];
}
/**
 * What a rule is about. `readOthers`: documents of others, where people otherwise only see their own. `deposit`:
 * leaving a document for people in a database that one cannot read. `snapshot`: shortening what has to be read of a
 * long history. `useAi` and `useVoice`: language models, in apps that have some.
 */
export type AccessOperation = 'create' | 'change' | 'delete' | 'undelete' | 'snapshot' | 'read' | 'readOthers' | 'deposit' | 'useAi' | 'useVoice';
/** What people may do where no rule says otherwise. */
export interface Access {
    create: boolean;
    change: boolean;
    delete: boolean;
    undelete: boolean;
    read: boolean;
    /** False: people only see the documents that they created. */
    readOthers: boolean;
}
/** For documents where a field is like this, `{ key: 'status', op: 'equals', value: 'open' }`. */
export interface AccessCondition {
    key: string;
    op: 'equals' | 'notEquals' | 'contains' | 'containsAny' | 'containsAll' | 'exists' | 'notExists' | 'gt' | 'gte' | 'lt' | 'lte' | 'unchanged' | 'memberOfFieldGroup';
    /** Also `${user.username}`, `${user.usernames}` or `${user.groups}`. */
    value?: unknown;
    /** Whether to look at the document as it was or as it becomes. Before, except for new ones. */
    when?: 'before' | 'after';
}
/** Allows or forbids something to some people. Whatever forbids wins. */
export interface AccessRule {
    /** Without one it is a new rule. */
    id?: string;
    operation: AccessOperation;
    /** `*` for all. To read and to leave documents also the start of a name with a `*`. */
    database: string;
    allow: boolean;
    /** Names, or a star, a slash and `Acme` for all of Acme. */
    people?: string[];
    groups?: string[];
    everyone?: boolean;
    admins?: boolean;
    /** Whoever created the document. */
    author?: boolean;
    /**
     * Only for documents that meet all of them. The server cannot read documents, so the devices of the others check
     * it.
     */
    conditions?: AccessCondition[];
    description?: string;
    /** Only for `deposit`: for how many people one document may be. */
    maxRecipients?: number;
    /** Only for `deposit`: how the ids of the documents may start. */
    idPrefixes?: string[];
}
/** Somebody whom the founder of the tenant made an administrator, at one device. */
export interface Admin {
    id: string;
    name: string;
    /** What the device is called. */
    label: string;
    /** `scheduled`: the time has not come. `ending`: active, and the end is set. */
    status: 'scheduled' | 'active' | 'ending' | 'ended';
    from: Date;
    until?: Date;
    isThis: boolean;
}
/** Who asks to become an administrator. */
export interface AdminRequest {
    name: string;
    /** What the device is called. */
    label: string;
    /** To compare with the one on their screen. */
    code: string;
}
/** Documents that all devices and servers erase. */
export interface Purge {
    id: string;
    database: string;
    documents: string[];
    reason?: string;
    date: Date;
}
/** A server that says when it received something. */
export interface TrustedServer {
    id: string;
    /** Undefined if nobody noted it. */
    url?: string;
}
export interface GroupMail {
    group: string;
    address: string;
}
/**
 * Its databases are `tmail_<id>` for mail and `tcal_<id>` for appointments, which only the group can read. Others can put
 * something in.
 */
export interface TeamMailbox {
    group: string;
    id: string;
}
export declare const manage: (core: core.MindooLike, request: {
    do: string;
} & Record<string, unknown>) => Promise<any>;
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
export declare class Administration {
    /** Use `Tenant.administration`. */
    constructor(core: core.MindooLike);
    private core;
    /** Everybody who was let in, also those who were removed. */
    members(): Promise<Member[]>;
    /**
     * Takes one device away from somebody, or all. It gets nothing any more, and nothing new from it counts. It keeps what
     * it has, unless you `wipe` it: then it deletes the tenant when it connects next. Also for a device that is out
     * already.
     */
    removeMember(name: string, { device, wipe }?: {
        device?: MemberDevice;
        wipe?: boolean;
    }): Promise<void>;
    /** As long as the device has not connected. It stays removed. */
    cancelWipe(name: string, device?: MemberDevice): Promise<void>;
    groups(): Promise<MemberGroup[]>;
    /** Makes the group if there is none. Members are people, other groups, or a star, a slash
     * and `Acme` for all of Acme. */
    addToGroup(group: string, members: string[]): Promise<void>;
    removeFromGroup(group: string, members: string[]): Promise<void>;
    /** Rules that name it stay. */
    deleteGroup(group: string): Promise<void>;
    /**
     * Undefined: there are no limits, everybody may do everything, and no rule counts. A new tenant begins like that.
     * For a database with what counts for all, where it has nothing of its own.
     */
    access(database?: string): Promise<Access | undefined>;
    /**
     * What people may do where no rule says otherwise. Without a database it is for all of them, and switches limits on:
     * only then those of a database and rules count.
     */
    setAccess(access: Access, database?: string): Promise<void>;
    /** Switches all limits off, also rules. With a database: it is like the others again. */
    clearAccess(database?: string): Promise<void>;
    rules(): Promise<AccessRule[]>;
    /** Adds a rule, or replaces the one with this id. Returns the id. */
    setRule(rule: AccessRule): Promise<string>;
    deleteRule(id: string): Promise<void>;
    /**
     * Makes this device a key of its own to administer the tenant with. Send the answer to whoever founded the tenant, who
     * gives it to {@link addAdmin}. It counts after a `sync` there and then here. Asking again gives the same key. `device`
     * is what people call this device, `password` that of the tenant here.
     */
    requestToBeAdmin({ device, password }: {
        device: string;
        password: string;
    }): Promise<string>;
    /** Who asks. Compare the code with the one on their screen before {@link addAdmin}. */
    readAdminRequest(request: string): Promise<AdminRequest>;
    /**
     * They may do all that the founder can, but not make others administrators or decide which servers are trusted.
     * `from`: not before that time.
     */
    addAdmin(request: string, { from }?: {
        from?: Date;
    }): Promise<void>;
    /** Those whom the founder added, also after their time is over. */
    admins(): Promise<Admin[]>;
    /** From `date` on, or at once, what they do as administrator does not count any more. What they did stays. */
    endAdmin(admin: Admin, date?: Date): Promise<void>;
    /** Takes the end back, also one that has passed: then they are administrator again from now on. */
    resumeAdmin(admin: Admin): Promise<void>;
    /**
     * Erases documents with their history and files, here at once, and on servers and all other devices when they sync.
     * Nothing brings them back. Returns the id of the order.
     */
    purge(database: string, documents: string[], { reason }?: {
        reason?: string;
    }): Promise<string>;
    /** What administrators had erased, the latest first. */
    purges(): Promise<Purge[]>;
    /**
     * For devices and servers that have not done it yet. What is erased stays erased there, but a device that still has a
     * document brings it back.
     */
    cancelPurge(purge: Purge): Promise<void>;
    /** Undefined: everybody in the tenant can start a database. */
    allowedDatabases(): Promise<string[] | undefined>;
    /**
     * From now on, everybody, also administrators, can only open and sync these databases. What is there already in others
     * stays where it is. Undefined: all.
     */
    setAllowedDatabases(databases: string[] | undefined): Promise<void>;
    /**
     * Those whose word counts for when something was written, see `Database.asOf` with `confirmed`. `publish` adds the server
     * of the tenant.
     */
    trustedServers(): Promise<TrustedServer[]>;
    /** Asks the server at this address for its key. Only for whoever founded the tenant. */
    trustServer(url: string): Promise<void>;
    /** Its word does not count any more for what comes from now on. */
    distrustServer(server: TrustedServer): Promise<void>;
    /** Where mail for all members of a group goes. */
    groupMails(): Promise<GroupMail[]>;
    /** Undefined takes the address away. */
    setGroupMail(group: string, address: string | undefined): Promise<void>;
    teamMailboxes(): Promise<TeamMailbox[]>;
    /** Gives a group the databases of a {@link TeamMailbox}. Returns the id. One that is there stays. */
    createTeamMailbox(group: string): Promise<string>;
    /** Nobody can read its databases any more. */
    removeTeamMailbox(group: string): Promise<void>;
}
