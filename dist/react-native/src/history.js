import { MindooError } from './mindooError.js';
const date = (ms) => (ms == null ? undefined : new Date(ms));
export const markOf = ({ via, app, tool, model, runId, confirmed }) => JSON.stringify({ kind: 'agent', via, app, tool, model, runId, confirmed });
export function agentOf(mark) {
    if (!mark)
        return undefined;
    const { v: _, kind: _kind, ...agent } = mark;
    return agent;
}
export const encodeSetup = ({ confirmed, ...setup }) => ({
    ...setup,
    timeBasis: confirmed ? 'trusted' : 'author',
});
export function setupOf(setup) {
    if (!setup)
        return undefined;
    const { enabled: _, timeBasis, ...rest } = setup;
    return { fields: [], ...rest, confirmed: timeBasis === 'trusted' };
}
export const encodeHistoryQuery = ({ time = { all: true }, byAgent, newestFirst, ...query }) => ({
    ...query,
    time,
    agent: byAgent,
    direction: newestFirst ? 'descending' : 'ascending',
});
export const encodeRange = ({ from, to, ...rest }) => ({ ...rest, range: [from, to] });
export const encodeRuns = ({ from, to, ...query }) => ({
    ...query,
    // The first and the last moment that dates have.
    range: from || to ? [from?.getTime() ?? -8.64e15, to?.getTime() ?? 8.64e15] : undefined,
});
const GROUPS = {
    author: '_author', document: 'docId', field: 'field', agent: '_agent', app: '_app', tool: '_tool', run: '_runId',
};
export function groupOf(by) {
    if (!Object.hasOwn(GROUPS, by))
        throw new MindooError(`changes cannot be counted by ${by}`, { kind: 'invalid' });
    return GROUPS[by];
}
export const historyRows = ({ rows, total, coverage }) => ({
    rows: rows.map(({ validFrom, validTo, agent, ...r }) => ({
        ...r,
        validFrom: new Date(validFrom),
        validTo: date(validTo),
        ...(agent ? { agent: agentOf(agent) } : {}),
    })),
    total,
    coverage,
});
export const agentRuns = ({ runs, nextCursor, coverage }) => {
    const times = ({ from, to, ...r }) => ({ ...r, from: new Date(from), to: new Date(to) });
    const one = ({ run: _, runId, docs, ...r }) => ({ ...times(r), runId: runId ?? undefined, docs: docs.map(times) });
    return { runs: runs.map(one), next: nextCursor, coverage };
};
export const trendPoints = ({ points, coverage }) => ({
    points: points.map(({ start, end, ...p }) => ({ ...p, start: new Date(start), end: new Date(end) })),
    coverage,
});
export const entriesOf = ({ entries, next, more }) => ({
    entries: entries.map(({ at, receivedAt, ...e }) => ({ ...e, date: new Date(at), receivedAt: date(receivedAt) })),
    next,
    more,
});
