export type Fields = Record<string, unknown>;
/**
 * A word that is replaced as a whole, such as a status or an id. Other strings are texts, in which
 * the changes of several people come together letter by letter.
 */
export declare const atomic: (value: string) => unknown;
/** A number that several people count up and down at the same time; see {@link Edits.add}. */
export declare const counter: (value?: number) => unknown;
/** A date in a document that was read, where it is a string. Undefined if the field is missing. */
export declare const toDate: (value: unknown) => Date | undefined;
/** Bytes in a document that was read, where they are a list of numbers. */
export declare const toBytes: (value: unknown) => Uint8Array | undefined;
/** JSON of fields. */
export declare const encodeValues: (value: unknown) => string;
/** Such as `{ bold: true }`. */
export type Marks = Record<string, unknown>;
/**
 * A run of text, or a block: the beginning of a paragraph, heading, list item and so on, as Automerge
 * has them.
 */
export type Span = {
    type: 'text';
    value: string;
    marks?: Marks;
} | {
    type: 'block';
    value: Record<string, unknown>;
};
/** A text with its formatting, for an editor. */
export interface EditableText {
    /** Without formatting. */
    text: string;
    spans: Span[];
    version: string;
}
/** A name, or a place inside such as `['rows', 0, 'name']`. */
export type Place = string | (string | number)[];
/**
 * What {@link Database.edit} does to a document, one step after the other. Places in texts count as in
 * JavaScript strings.
 */
export declare class Edits {
    readonly steps: Record<string, unknown>[];
    private step;
    set(field: Place, value: unknown): this;
    remove(field: Place): this;
    /** Counts up, or down with a negative amount. Makes the counter if there is none. */
    add(field: Place, amount?: number): this;
    /** At the end of a list. Makes the list if there is none. */
    append(field: Place, ...values: unknown[]): this;
    insert(field: Place, index: number, ...values: unknown[]): this;
    removeItems(field: Place, index: number, count?: number): this;
    /**
     * The text reads like this afterwards. Only what differs is stored, so it merges with what others
     * write.
     */
    write(field: Place, text: string): this;
    writeSpans(field: Place, spans: Span[]): this;
    /** For an editor that knows what was typed where. */
    replaceText(field: Place, index: number, count: number, text: string): this;
    /** `null` takes a mark away. */
    format(field: Place, index: number, count: number, marks: Marks): this;
}
