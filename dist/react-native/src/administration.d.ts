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
}
