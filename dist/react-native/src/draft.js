/**
 * Changes that stay on this device until somebody has looked at them. Its databases show the live
 * documents with those changes, and work like any other one.
 *
 * ```ts
 * const draft = await team.createDraft('New prices');
 * await draft.database('products').update(id, { price: 12 });
 * for (const db of await draft.changes()) console.log(db.name, db.changed);
 * await draft.commit(); // or discard()
 * ```
 */
export class Draft {
    /** Use `Tenant.createDraft`. */
    constructor(core, open, info) {
        this.core = core;
        this.open = open;
        this.id = info.id;
        this.label = info.label;
        this.created = new Date(info.createdAt);
    }
    core;
    open;
    id;
    label;
    created;
    database(name) {
        return this.open(`draft:${this.id}/${name}`);
    }
    /** What it changed, by database. */
    async changes(database) {
        const all = JSON.parse(await this.core.draftChanges(this.id, database));
        return all.map(({ dbId, docs, created, changed, deleted }) => ({
            name: dbId,
            docs: docs.map((d) => ({ id: d.docId, kind: d.kind })),
            created,
            changed,
            deleted,
        }));
    }
    /** The fields of a document that differ from the live one. */
    async difference(database, document) {
        const { kind, fields } = JSON.parse(await this.core.draftDiff(this.id, database, document));
        return { kind, fields: fields.map(({ kind: _, ...f }) => f) };
    }
    /**
     * Moves the changes into the live databases: all, those of a database or of some documents in it. The
     * next sync sends them. Returns whether nothing is left, and with that the draft has ended.
     */
    async commit(database, documents) {
        return JSON.parse(await this.core.commitDraft(this.id, database, documents)).finished;
    }
    /** Drops the changes. Without a database the draft ends. */
    discard(database, documents) {
        return this.core.discardDraft(this.id, database, documents);
    }
}
