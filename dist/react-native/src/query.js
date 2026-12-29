// The names of `createViewLanguage` in mindoodb for Node.js and browsers, whose expressions work here
// as well.
const operand = (value) => {
    if (value instanceof Date)
        return { kind: 'literal', value: value.toISOString() };
    return typeof value === 'object' && value !== null ? value : { kind: 'literal', value };
};
const operation = (op, args) => ({ kind: 'operation', op, args: args.map(operand) });
/** Of the document, also inside of others: `address.city`; see {@link Database.enableQueries}. */
export const field = (path) => ({ kind: 'field', path });
export const eq = (left, right) => operation('eq', [left, right]);
export const neq = (left, right) => operation('neq', [left, right]);
export const lt = (left, right) => operation('lt', [left, right]);
export const lte = (left, right) => operation('lte', [left, right]);
export const gt = (left, right) => operation('gt', [left, right]);
export const gte = (left, right) => operation('gte', [left, right]);
export const and = (...all) => operation('and', all);
export const or = (...any) => operation('or', any);
export const not = (value) => operation('not', [value]);
/** Upper and lower case are the same. */
export const contains = (text, part) => operation('contains', [text, part]);
export const startsWith = (text, start) => operation('startsWith', [text, start]);
export const endsWith = (text, end) => operation('endsWith', [text, end]);
export const isOneOf = (value, values) => operation('or', [false, ...values.map((v) => eq(value, v))]);
export const exists = (value) => operation('exists', [value]);
export const notExists = (value) => operation('notExists', [value]);
export const lowercase = (value) => operation('lower', [value]);
export const encodeQuery = ({ text, near, ...query }) => JSON.stringify({
    ...query,
    ...(text === undefined ? {} : { text: { query: text } }),
    ...(near === undefined ? {} : { near: { ...near, vector: Array.from(near.vector) } }),
    sortBy: query.sortBy?.map((s) => ({ direction: 'special' in s && s.special !== 'distance' ? 'descending' : 'ascending', ...s })),
});
