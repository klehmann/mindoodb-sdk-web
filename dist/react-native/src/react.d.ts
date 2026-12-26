import type { Database, Doc, ViewPage, ViewRow } from './database.ts';
import type { Query } from './query.ts';
import type { Fields } from './values.ts';
export interface QueryResult<T> {
    /** Those before stay until the first ones of a new query are there. */
    rows: Doc<T>[];
    /** Until there are the first ones. */
    loading: boolean;
    error: unknown;
}
/**
 * The rows of a query, which follow every change of the database:
 *
 * ```tsx
 * const { rows } = useQuery(notes, { filter: contains(field('title'), search), sortBy: [{ field: 'title' }] });
 * ```
 * The query may be a new object each time, only its content counts. Without a database there are no
 * rows.
 */
export declare function useQuery<T extends object = Fields>(database: Database<T> | undefined, query?: Query): QueryResult<T>;
export interface ViewResult {
    rows: ViewRow[];
    /** For `after` in the next page. Null at the end. */
    next: string | null;
    loading: boolean;
    error: unknown;
}
/**
 * A page of a view, which follows every change of the databases that it shows:
 *
 * ```tsx
 * const { rows } = useView(people, design, { toggled });
 * ```
 * `design` and `page` are as for `view` of the database, and as in {@link useQuery} only their
 * content counts.
 */
export declare function useView<T extends object = Fields>(database: Database<T> | undefined, design: object, page?: ViewPage): ViewResult;
