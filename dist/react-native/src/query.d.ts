/** Part of a filter: `and(gt(field('likes'), 10), eq(field('state'), 'open'))`. */
export type Expression = {
    readonly kind: string;
};
export type Operand = Expression | string | number | boolean | Date | null;
/** Of the document, also inside of others: `address.city`; see {@link Database.enableQueries}. */
export declare const field: (path: string) => Expression;
export declare const eq: (left: Operand, right: Operand) => Expression;
export declare const neq: (left: Operand, right: Operand) => Expression;
export declare const lt: (left: Operand, right: Operand) => Expression;
export declare const lte: (left: Operand, right: Operand) => Expression;
export declare const gt: (left: Operand, right: Operand) => Expression;
export declare const gte: (left: Operand, right: Operand) => Expression;
export declare const and: (...all: Operand[]) => Expression;
export declare const or: (...any: Operand[]) => Expression;
export declare const not: (value: Operand) => Expression;
/** Upper and lower case are the same. */
export declare const contains: (text: Operand, part: Operand) => Expression;
export declare const startsWith: (text: Operand, start: Operand) => Expression;
export declare const endsWith: (text: Operand, end: Operand) => Expression;
export declare const isOneOf: (value: Operand, values: Operand[]) => Expression;
export declare const exists: (value: Operand) => Expression;
export declare const notExists: (value: Operand) => Expression;
export declare const lowercase: (value: Operand) => Expression;
/** `special: 'textScore'` has the best first, for a query with `text`, `nearness` the nearest for one with `near`, and `distance` the closest for one with `geo.around`. */
export type Sort = {
    field: string;
    direction?: 'ascending' | 'descending';
} | {
    special: 'textScore' | 'nearness' | 'distance';
    direction?: 'ascending' | 'descending';
};
/**
 * The documents with the most similar vectors, of those that everything else in a query allows, the
 * nearest first if it has no other order. What makes the vectors is up to the app, such as a model on the
 * device or on a server.
 */
export interface Near {
    /** Has a `Float32Array` with as many numbers. */
    field: string;
    vector: Float32Array | number[];
    /** 100 if not given. */
    limit?: number;
}
/**
 * Documents by their place: in a circle, on a part of the map, or both. They have it as two numbers in
 * degrees.
 */
export interface Geo {
    /**
     * `radius` in meters. Without one all documents with a place are found. Documents get their `distance`,
     * and the closest come first if there is no other order.
     */
    around?: {
        lat: number;
        lng: number;
        radius?: number;
    };
    /** May go across the 180th meridian. */
    within?: {
        south: number;
        west: number;
        north: number;
        east: number;
    };
    /** `lat` and `lng` if not given. For fields inside of others see `enableQueries`. */
    fields?: {
        lat: string;
        lng: string;
    };
}
export interface Query {
    /** See {@link and} and its neighbours. */
    filter?: Expression;
    sortBy?: Sort[];
    /** Searches for words; see {@link Database.enableSearch}. */
    text?: string;
    near?: Near;
    geo?: Geo;
    /** Only documents whose ids start so, or with one of these; see `idPrefix` of {@link Database.create}. */
    idPrefix?: string | string[];
    limit?: number;
    offset?: number;
    /** What else queries of MindooDB can do, such as `include` and `related`. */
    [more: string]: unknown;
}
export declare const encodeQuery: ({ text, near, ...query }: Query) => string;
