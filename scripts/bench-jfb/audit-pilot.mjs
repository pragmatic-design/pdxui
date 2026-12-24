// Check the local application pilot against the original schedule before summarising it.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { pilot } from './pilot.mjs';

const nonempty = s => typeof s === 'string' && s.trim() !== '';

export function auditPilot(schedule, rows) {
    if (!isDeepStrictEqual(schedule, pilot(schedule.seed))) throw new Error('Pilot schedule differs from the seed');
    const slots = schedule.sessions.flatMap(({ session, scenario, cache, order }) =>
        order.map(stack => ({ session, scenario, cache, stack })));
    if (!Array.isArray(rows) || rows.length !== slots.length) throw new Error('Expected ' + slots.length + ' observations');
    const groups = new Map();
    const traces = new Set();
    const failures = [];
    for (const [i, slot] of slots.entries()) {
        const row = rows[i];
        const reject = message => { throw new Error('Observation ' + (i + 1) + ' — ' + message); };
        if (Object.keys(slot).some(k => slot[k] !== row?.[k])) reject('out of order or wrong condition');
        if (!nonempty(row.trace) || traces.has(row.trace)) reject('missing or repeated trace ID');
        traces.add(row.trace);
        const { scenario, cache, stack } = slot;
        const key = [scenario, cache, stack].join('/');
        if (!groups.has(key)) groups.set(key, { scenario, cache, stack, times: [], timeout: 0, incorrect: 0, error: 0 });
        const group = groups.get(key);
        if (row.status === 'ok') {
            if (!Number.isFinite(row.ms) || row.ms < 0) reject('invalid elapsed time');
            group.times.push(row.ms);
        } else {
            if (!['timeout', 'incorrect', 'error'].includes(row.status)) reject('unknown outcome');
            if ('ms' in row || !nonempty(row.reason)) reject('record the cause and omit the time');
            group[row.status]++;
            failures.push({ ...slot, trace: row.trace, status: row.status, reason: row.reason });
        }
    }
    const summary = Array.from(groups.values(), ({ times, ...group }) => {
        times.sort((a, b) => a - b);
        const ok = times.length;
        const medianMs = ok ? (times[Math.floor((ok - 1) / 2)] + times[Math.floor(ok / 2)]) / 2 : null;
        return { ...group, ok, medianMs };
    });
    return { stage: 'pilot', seed: schedule.seed, samples: rows.length, groups: summary, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const read = file => JSON.parse(readFileSync(file, 'utf8'));
    console.log(JSON.stringify(auditPilot(read(process.argv[2]), read(process.argv[3])), null, 2));
}
