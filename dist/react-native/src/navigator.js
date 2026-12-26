export const rowOf = ({ origin, id, totals, ...r }) => ({ ...r, id, origin, entry: { origin, id }, totals: totals ?? {} });
const below = (row) => row && { origin: row.origin, path: row.path };
class Walk {
    /** @internal */
    constructor(core) {
        this.core = core;
    }
    core;
    async ask(op, what = {}) {
        return JSON.parse(await this.core.ask(JSON.stringify({ op, ...what })));
    }
    async row(op, what) {
        const row = await this.ask(op, what);
        return row ? rowOf(row) : undefined;
    }
    async many(op, what) {
        return (await this.ask(op, what)).map(rowOf);
    }
    /**
     * Brings the rows up to date. Until then everything stays as it was, unless somebody else looks at the same
     * view. It stays at its row, also if others came before it.
     */
    update() {
        return this.ask('update');
    }
    /** When nobody needs it any more. */
    close() {
        this.core.uniffiDestroy();
    }
    /** The row it is at. Undefined at the beginning, before the first step. */
    current() {
        return this.row('current');
    }
    first() {
        return this.row('first');
    }
    last() {
        return this.row('last');
    }
    next() {
        return this.row('next');
    }
    previous() {
        return this.row('prev');
    }
    /** To the `place` of a row such as `2.1.4`, also below closed categories. */
    goTo(place) {
        return this.row('goTo', { place });
    }
    /** The row there, without going to it. */
    rowAt(place) {
        return this.row('at', { place });
    }
}
/**
 * Goes through a view step by step, up and down, and remembers where it is, which categories are open and
 * what is selected. Make one with `navigate` of a database.
 *
 * Steps go to rows that are open, as somebody sees them on the screen. They return the row it is at then, or
 * undefined if there is none: in that case it stays where it was.
 */
export class ViewNavigator extends Walk {
    // ---- steps
    /** On the same level, also if the category is open. */
    nextSibling() {
        return this.row('nextSibling');
    }
    previousSibling() {
        return this.row('prevSibling');
    }
    parent() {
        return this.row('parent');
    }
    /** Also if the category is closed. */
    firstChild() {
        return this.row('firstChild');
    }
    lastChild() {
        return this.row('lastChild');
    }
    nextSelected() {
        return this.row('nextSelected');
    }
    previousSelected() {
        return this.row('prevSelected');
    }
    // ---- rows, without going there
    /** By the values on the way to it, such as `['Spain', 'Madrid']`, or `[2026, 1]`. */
    category(path) {
        return this.row('findCategory', { path });
    }
    /** What all rows together are: its `totals` and `descendants` are those of the view. */
    async root() {
        return rowOf(await this.ask('root'));
    }
    /**
     * What is directly below a category, or at the top, whether it is open or not. All at once: for very many use
     * {@link read}.
     */
    children(of) {
        return this.many('children', { of: below(of) });
    }
    /** Those of the categories directly below `of`, or at the top, that have these values. */
    categories(keys, of) {
        return this.with(keys, true, of);
    }
    /** The same for documents, by the first sorted column. */
    documents(keys, of) {
        return this.with(keys, false, of);
    }
    with(keys, categories, of) {
        const where = { of: below(of), categories };
        if ('startsWith' in keys)
            return this.many('childrenStarting', { ...where, text: keys.startsWith });
        const { from, to } = 'key' in keys ? { from: keys.key, to: keys.key } : keys;
        return this.many('childrenBetween', { ...where, from, to });
    }
    /** Everywhere a document is in the view. */
    rowsOf(document) {
        return this.many('places', { document });
    }
    // ---- many rows
    /** Goes on by so many rows, 1,000 at most, and returns them. Fewer: that was the end. */
    read(count, options = {}) {
        return this.many('read', { ...options, count });
    }
    /** All open rows from the first one down, or from the last one up. It moves along, a page ahead. */
    async *rows({ backwards = false, selectedOnly = false } = {}) {
        if (!(await (backwards ? this.last() : this.first())))
            return;
        for (let withCurrent = true, more = true; more; withCurrent = false) {
            const page = await this.read(200, { backwards, selectedOnly, withCurrent });
            yield* page;
            more = page.length === 200;
        }
    }
    // ---- ids
    /** These documents in the order of the view, each once. Those that are not in it are left out. */
    sorted(documents) {
        return this.ask('sorted', { documents });
    }
    /** Of all documents that the view has from there. */
    documentIds(origin) {
        return this.ask('docIds', { origin });
    }
    origins() {
        return this.ask('origins');
    }
    // ---- open categories
    async expand(...entries) {
        await this.ask('expand', { entries, on: true });
    }
    async collapse(...entries) {
        await this.ask('expand', { entries, on: false });
    }
    async expandAll() {
        await this.ask('expandAll', { on: true });
    }
    async collapseAll() {
        await this.ask('expandAll', { on: false });
    }
    /** So many levels are open, whatever else is closed. 0 is none. */
    async expandLevels(level) {
        await this.ask('expandToLevel', { level });
    }
    expansion() {
        return this.ask('expansion');
    }
    async setExpansion(marks) {
        await this.ask('setExpansion', { marks });
    }
    // ---- selected rows
    /** `withCategories` also selects those the documents are in. */
    async select(entries, { withCategories = false } = {}) {
        await this.ask('select', { entries, on: true, withCategories });
    }
    async deselect(entries) {
        await this.ask('select', { entries, on: false });
    }
    async selectAll() {
        await this.ask('selectAll', { on: true });
    }
    async deselectAll() {
        await this.ask('selectAll', { on: false });
    }
    selection() {
        return this.ask('selection');
    }
    async setSelection(marks) {
        await this.ask('setSelection', { marks });
    }
}
/**
 * The documents of several categories of a view as one sorted list. A document that is in more than one comes
 * once. Make one with `merge` of a database.
 */
export class MergedList extends Walk {
    /** To the `cursor` of a row, or the next one if that is gone. */
    goToCursor(cursor) {
        return this.row('goToCursor', { cursor });
    }
    /** A page, wherever the list is. `after` is `next` of the one before. */
    async page({ after = null, count = 50, backwards = false } = {}) {
        const { rows, next } = await this.ask('page', { after, count, backwards });
        return { rows: rows.map(rowOf), next };
    }
    /** The categories that are there. */
    categories() {
        return this.many('roots');
    }
    /** Has to go through the list. `atMost` is quick, but counts documents that are in several categories several times. */
    count({ atMost = false } = {}) {
        return this.ask('count', { atMost });
    }
}
