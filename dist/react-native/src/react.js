import { useEffect, useState } from 'react';
/**
 * The rows of a query, which follow every change of the database:
 *
 * ```tsx
 * const { rows } = useQuery(notes, { filter: contains(field('title'), search), sortBy: [{ field: 'title' }] });
 * ```
 * The query may be a new object each time, only its content counts. Without a database there are no
 * rows.
 */
export function useQuery(database, query = {}) {
    const [result, set] = useState({ rows: [], loading: true, error: undefined });
    const content = JSON.stringify(query);
    useEffect(() => database?.observe(JSON.parse(content), (rows) => set({ rows, loading: false, error: undefined }), (error) => set((before) => ({ ...before, loading: false, error }))), [database, content]);
    return result;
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
export function useView(database, design, page = {}) {
    const [result, set] = useState({ rows: [], next: null, loading: true, error: undefined });
    const content = JSON.stringify([design, page]);
    useEffect(() => {
        const [design, page] = JSON.parse(content);
        return database?.observeView(design, page, (shown) => set({ ...shown, loading: false, error: undefined }), (error) => set((before) => ({ ...before, loading: false, error })));
    }, [database, content]);
    return result;
}
