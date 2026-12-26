import type * as core from '#core';
import type { EntryId, ViewRow, ViewRows } from './database.ts';
/** What is open or selected: all rows, or none, but for these exceptions. */
export interface RowMarks {
    all: boolean;
    others: EntryId[];
}
/** How many documents are different after an update. */
export interface ViewUpdate {
    added: number;
    removed: number;
}
type Key = string | number | boolean | null;
/** The value `key`, one from `from` to `to`, where an end can be left out, or a text that starts so. */
export type RowKeys = {
    key: Key;
} | {
    from?: Key;
    to?: Key;
} | {
    startsWith: string;
};
export declare const rowOf: ({ origin, id, totals, ...r }: any) => ViewRow;
declare class Walk {
    /** @internal */
    constructor(core: core.ViewWalkLike);
    private core;
    protected ask(op: string, what?: object): Promise<any>;
    protected row(op: string, what?: object): Promise<ViewRow | undefined>;
    protected many(op: string, what?: object): Promise<ViewRow[]>;
    /**
     * Brings the rows up to date. Until then everything stays as it was, unless somebody else looks at the same
     * view. It stays at its row, also if others came before it.
     */
    update(): Promise<ViewUpdate>;
    /** When nobody needs it any more. */
    close(): void;
    /** The row it is at. Undefined at the beginning, before the first step. */
    current(): Promise<ViewRow | undefined>;
    first(): Promise<ViewRow | undefined>;
    last(): Promise<ViewRow | undefined>;
    next(): Promise<ViewRow | undefined>;
    previous(): Promise<ViewRow | undefined>;
    /** To the `place` of a row such as `2.1.4`, also below closed categories. */
    goTo(place: string): Promise<ViewRow | undefined>;
    /** The row there, without going to it. */
    rowAt(place: string): Promise<ViewRow | undefined>;
}
/**
 * Goes through a view step by step, up and down, and remembers where it is, which categories are open and
 * what is selected. Make one with `navigate` of a database.
 *
 * Steps go to rows that are open, as somebody sees them on the screen. They return the row it is at then, or
 * undefined if there is none: in that case it stays where it was.
 */
export declare class ViewNavigator extends Walk {
    /** On the same level, also if the category is open. */
    nextSibling(): Promise<ViewRow | undefined>;
    previousSibling(): Promise<ViewRow | undefined>;
    parent(): Promise<ViewRow | undefined>;
    /** Also if the category is closed. */
    firstChild(): Promise<ViewRow | undefined>;
    lastChild(): Promise<ViewRow | undefined>;
    nextSelected(): Promise<ViewRow | undefined>;
    previousSelected(): Promise<ViewRow | undefined>;
    /** By the values on the way to it, such as `['Spain', 'Madrid']`, or `[2026, 1]`. */
    category(path: unknown[]): Promise<ViewRow | undefined>;
    /** What all rows together are: its `totals` and `descendants` are those of the view. */
    root(): Promise<ViewRow>;
    /**
     * What is directly below a category, or at the top, whether it is open or not. All at once: for very many use
     * {@link read}.
     */
    children(of?: ViewRow): Promise<ViewRow[]>;
    /** Those of the categories directly below `of`, or at the top, that have these values. */
    categories(keys: RowKeys, of?: ViewRow): Promise<ViewRow[]>;
    /** The same for documents, by the first sorted column. */
    documents(keys: RowKeys, of?: ViewRow): Promise<ViewRow[]>;
    private with;
    /** Everywhere a document is in the view. */
    rowsOf(document: EntryId): Promise<ViewRow[]>;
    /** Goes on by so many rows, 1,000 at most, and returns them. Fewer: that was the end. */
    read(count: number, options?: {
        backwards?: boolean;
        selectedOnly?: boolean;
        withCurrent?: boolean;
    }): Promise<ViewRow[]>;
    /** All open rows from the first one down, or from the last one up. It moves along, a page ahead. */
    rows({ backwards, selectedOnly }?: {
        backwards?: boolean | undefined;
        selectedOnly?: boolean | undefined;
    }): AsyncGenerator<ViewRow>;
    /** These documents in the order of the view, each once. Those that are not in it are left out. */
    sorted(documents: EntryId[]): Promise<EntryId[]>;
    /** Of all documents that the view has from there. */
    documentIds(origin: string): Promise<string[]>;
    origins(): Promise<string[]>;
    expand(...entries: EntryId[]): Promise<void>;
    collapse(...entries: EntryId[]): Promise<void>;
    expandAll(): Promise<void>;
    collapseAll(): Promise<void>;
    /** So many levels are open, whatever else is closed. 0 is none. */
    expandLevels(level: number): Promise<void>;
    expansion(): Promise<RowMarks>;
    setExpansion(marks: RowMarks): Promise<void>;
    /** `withCategories` also selects those the documents are in. */
    select(entries: EntryId[], { withCategories }?: {
        withCategories?: boolean | undefined;
    }): Promise<void>;
    deselect(entries: EntryId[]): Promise<void>;
    selectAll(): Promise<void>;
    deselectAll(): Promise<void>;
    selection(): Promise<RowMarks>;
    setSelection(marks: RowMarks): Promise<void>;
}
/**
 * The documents of several categories of a view as one sorted list. A document that is in more than one comes
 * once. Make one with `merge` of a database.
 */
export declare class MergedList extends Walk {
    /** To the `cursor` of a row, or the next one if that is gone. */
    goToCursor(cursor: string): Promise<ViewRow | undefined>;
    /** A page, wherever the list is. `after` is `next` of the one before. */
    page({ after, count, backwards }?: {
        after?: string | null;
        count?: number;
        backwards?: boolean;
    }): Promise<ViewRows>;
    /** The categories that are there. */
    categories(): Promise<ViewRow[]>;
    /** Has to go through the list. `atMost` is quick, but counts documents that are in several categories several times. */
    count({ atMost }?: {
        atMost?: boolean | undefined;
    }): Promise<number>;
}
export {};
