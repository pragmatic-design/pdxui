import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pilot } from './pilot.mjs';

test('pilot order is reproducible and rejects a missing or invalid seed', () => {
    for (const seed of [0, -1, 1.5, 2 ** 32, NaN, undefined]) assert.throws(() => pilot(seed), RangeError);
    assert.deepEqual(pilot(42871), pilot(42871));
    assert.notDeepEqual(pilot(1).sessions, pilot(2).sessions);
});

test('each stack appears twice per position and each ordered neighbour pair twice per stratum', () => {
    const { sessions } = pilot(42871);
    const groups = new Map();
    for (const { scenario, cache, order } of sessions) {
        assert.deepEqual([...order].sort(), ['lit', 'pdx', 'react', 'solid', 'svelte', 'vanillajs', 'vue']);
        const key = scenario + '/' + cache;
        if (!groups.has(key)) groups.set(key, new Map());
        const counts = groups.get(key);
        const count = k => counts.set(k, (counts.get(k) ?? 0) + 1);
        order.forEach((name, i) => {
            count(name + '/' + i);
            if (i) count(order[i - 1] + '/' + name);
        });
    }
    assert.equal(groups.size, 8);
    for (const counts of groups.values()) {
        assert.equal(counts.size, 49 + 42);
        for (const n of counts.values()) assert.equal(n, 2);
    }
});
