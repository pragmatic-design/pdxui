import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pilot } from './pilot.mjs';
import { auditPilot } from './audit-pilot.mjs';

function run() {
    const schedule = pilot(42871);
    const rows = schedule.sessions.flatMap(({ session, scenario, cache, order }) => order.map(stack => ({
        session, scenario, cache, stack, trace: session + '/' + stack, status: 'ok', ms: 12.5,
    })));
    return { schedule, rows };
}

test('complete pilot counts all seven implementations in each condition separately', () => {
    const { schedule, rows } = run();
    const result = auditPilot(schedule, rows);
    assert.equal(result.samples, 784);
    assert.equal(result.groups.length, 56);
    for (const g of result.groups) {
        assert.equal(g.ok, 14);
        assert.equal(g.medianMs, 12.5);
    }
});

test('failures are counted, never given a time, and can leave a group without a median', () => {
    const { schedule, rows } = run();
    for (const row of rows) {
        if (row.stack !== 'pdx') continue;
        delete row.ms;
        row.status = 'timeout';
        row.reason = 'editor never reached the ready state';
    }
    const result = auditPilot(schedule, rows);
    const pdx = result.groups.filter(g => g.stack === 'pdx');
    assert.equal(pdx.length, 8);
    assert.ok(pdx.every(g => g.timeout === 14 && g.ok === 0 && g.medianMs === null));
    assert.equal(result.failures.length, 112);
    assert.equal(result.failures[0].reason, 'editor never reached the ready state');
});

test('enforces schedule, trace identity and a usable observation for every slot', () => {
    const { schedule, rows } = run();
    assert.throws(() => auditPilot(pilot(12), rows));
    assert.throws(() => auditPilot({ ...schedule, stage: 'confirmatory' }, rows));
    assert.throws(() => auditPilot(schedule, rows.slice(1)));
    assert.throws(() => auditPilot(schedule, [...rows, rows[0]]));
    assert.throws(() => auditPilot(schedule, [rows[1], rows[0], ...rows.slice(2)]));
    for (const fields of [
        { trace: rows[1].trace }, { trace: ' ' }, { ms: -1 }, { ms: Infinity }, { ms: null },
        { status: 'skip' }, { status: 'incorrect', reason: 'wrong count' },
        { status: 'error', ms: undefined }, { scenario: 'other' }, { session: 8 },
    ]) assert.throws(() => auditPilot(schedule, [{ ...rows[0], ...fields }, ...rows.slice(1)]));
});
