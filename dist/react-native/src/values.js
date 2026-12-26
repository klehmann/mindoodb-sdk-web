// A field of a document knows more than JSON: numbers that add up what several people count, texts
// that merge, words that do not, dates and bytes. `Date` and `Uint8Array` go in as they are.
/** `{ $mindoo: kind, value }`, which stands for a value that JSON does not have. */
class Tagged {
    constructor(kind, value) {
        this.$mindoo = kind;
        this.value = value;
    }
    $mindoo;
    value;
}
/**
 * A word that is replaced as a whole, such as a status or an id. Other strings are texts, in which
 * the changes of several people come together letter by letter.
 */
export const atomic = (value) => new Tagged('atomic', value);
/** A number that several people count up and down at the same time; see {@link Edits.add}. */
export const counter = (value = 0) => new Tagged('counter', value);
/** A date in a document that was read, where it is a string. Undefined if the field is missing. */
export const toDate = (value) => (typeof value === 'string' ? new Date(value) : undefined);
/** Bytes in a document that was read, where they are a list of numbers. */
export const toBytes = (value) => (Array.isArray(value) ? Uint8Array.from(value) : undefined);
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const three = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
        const left = bytes.length - i;
        out += DIGITS[three >> 18] + DIGITS[(three >> 12) & 63];
        out += (left > 1 ? DIGITS[(three >> 6) & 63] : '=') + (left > 2 ? DIGITS[three & 63] : '=');
    }
    return out;
}
function plain(value) {
    if (value instanceof Tagged || typeof value !== 'object' || value === null)
        return value;
    if (value instanceof Date)
        return new Tagged('timestamp', value.getTime());
    // What a model made of a text or a picture, for `near` in a query.
    if (value instanceof Float32Array) {
        const bytes = new DataView(new ArrayBuffer(value.length * 4));
        value.forEach((n, i) => bytes.setFloat32(i * 4, n, true));
        return new Tagged('bytes', base64(new Uint8Array(bytes.buffer)));
    }
    if (value instanceof Uint8Array)
        return new Tagged('bytes', base64(value));
    if (Array.isArray(value))
        return value.map(plain);
    if ('toJSON' in value && typeof value.toJSON === 'function')
        return plain(value.toJSON());
    return Object.fromEntries(Object.entries(value).map(([name, v]) => [name, plain(v)]));
}
/** JSON of fields. */
export const encodeValues = (value) => JSON.stringify(plain(value));
/**
 * What {@link Database.edit} does to a document, one step after the other. Places in texts count as in
 * JavaScript strings.
 */
export class Edits {
    steps = [];
    step(what, field, more = {}) {
        this.steps.push({ do: what, field, ...more });
        return this;
    }
    set(field, value) {
        return this.step('set', field, { value });
    }
    remove(field) {
        return this.step('remove', field);
    }
    /** Counts up, or down with a negative amount. Makes the counter if there is none. */
    add(field, amount = 1) {
        return this.step('add', field, { amount });
    }
    /** At the end of a list. Makes the list if there is none. */
    append(field, ...values) {
        return this.step('insert', field, { values });
    }
    insert(field, index, ...values) {
        return this.step('insert', field, { at: index, values });
    }
    removeItems(field, index, count = 1) {
        return this.step('take', field, { at: index, count });
    }
    /**
     * The text reads like this afterwards. Only what differs is stored, so it merges with what others
     * write.
     */
    write(field, text) {
        return this.step('write', field, { text });
    }
    writeSpans(field, spans) {
        return this.step('writeSpans', field, { spans });
    }
    /** For an editor that knows what was typed where. */
    replaceText(field, index, count, text) {
        return this.step('splice', field, { at: index, delete: count, insert: text });
    }
    /** `null` takes a mark away. */
    format(field, index, count, marks) {
        return this.step('format', field, { at: index, length: count, marks });
    }
}
