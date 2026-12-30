// node --test scripts/bench-jfb/compare.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns, spread, standouts, toMarkdown } from './compare.mjs';

/** One run: every framework's time is `vanillajs × factor`, so a machine twice as slow changes no ratio. */
function run(machine, factors, extra = {}) {
    const data = {};
    for (const [framework, factor] of Object.entries({ vanillajs: 1, ...factors })) {
        data[framework] = {
            '01_run1k': 40 * machine * factor,
            '01_run1k script': 10 * machine * factor,
            '02_replace1k': 50 * machine * factor,
            '02_replace1k script': 12 * machine * factor,
            ...extra[framework],
        };
    }
    return data;
}

test('spread gives the median, the lowest and the highest, and how many values it had', () => {
    assert.deepEqual(spread([3, 1, 2]), { median: 2, min: 1, max: 3, n: 3 });
    assert.deepEqual(spread([1, 4]), { median: 2.5, min: 1, max: 4, n: 2 });
    assert.equal(spread([]), undefined);
});

test('a CPU row is the ratio to vanillajs inside each run, so a slower machine does not move it', () => {
    const { rows } = compareRuns([
        run(1, { pdx: 1.1, solid: 1.2 }),
        run(3, { pdx: 1.3, solid: 1.2 }),
        run(2, { pdx: 1.2, solid: 1.2 }),
    ]);
    const row = rows.find(r => r.metric === '01_run1k');
    assert.equal(row.kind, 'ratio');
    assert.equal(row.cells.pdx.median.toFixed(2), '1.20');
    assert.equal(row.cells.pdx.min.toFixed(2), '1.10');
    assert.equal(row.cells.pdx.max.toFixed(2), '1.30');
    // The control: solid's absolute times went from 48 to 144 ms over the runs, and its ratio did not move.
    assert.equal(row.cells.solid.min.toFixed(2), '1.20');
    assert.equal(row.cells.solid.max.toFixed(2), '1.20');
});

test('memory and size rows are absolute, not ratios', () => {
    const memory = (mb) => ({ '22_run-memory': mb });
    const { rows } = compareRuns([
        run(1, { pdx: 1 }, { pdx: memory(3.9), vanillajs: memory(2.0) }),
        run(1, { pdx: 1 }, { pdx: memory(4.1), vanillajs: memory(2.0) }),
    ]);
    const row = rows.find(r => r.metric === '22_run-memory');
    assert.equal(row.kind, 'absolute');
    assert.deepEqual(row.cells.pdx, { median: 4, min: 3.9, max: 4.1, n: 2 });
});

test('the geometric mean is taken inside each run, over the CPU benchmarks, total and script apart', () => {
    const { rows } = compareRuns([run(1, { pdx: 2 }), run(5, { pdx: 2 })]);
    const total = rows.find(r => r.metric === 'CPU total');
    const script = rows.find(r => r.metric === 'CPU script');
    assert.deepEqual(total.cells.pdx, { median: 2, min: 2, max: 2, n: 2 });
    assert.deepEqual(script.cells.pdx, { median: 2, min: 2, max: 2, n: 2 });
});

test('a framework missing one CPU benchmark in a run has no geometric mean for that run', () => {
    const partial = run(1, { pdx: 2, solid: 2 });
    delete partial.solid['02_replace1k'];
    const { rows } = compareRuns([partial, run(1, { pdx: 2, solid: 2 })]);
    const total = rows.find(r => r.metric === 'CPU total');
    assert.equal(total.cells.solid.n, 1);
    assert.equal(total.cells.pdx.n, 2);
});

test('the keys a run adds beside its frameworks ($means, $runner) are not frameworks', () => {
    const { frameworks } = compareRuns([{ ...run(1, { pdx: 2 }), $means: { pdx: {} }, $runner: 'puppeteer' }]);
    assert.deepEqual(frameworks, ['pdx', 'vanillajs']);
});

test('standouts names a row only where the ranges do not overlap, and never against vanillajs', () => {
    const { rows } = compareRuns([
        // 01: pdx 1.1–1.2, solid 1.3–1.4 (ahead). 02: pdx 1.5–1.6, solid 1.2–1.3 (behind).
        { vanillajs: { '01_run1k': 10, '02_replace1k': 10, '03_update10th1k_x16': 10 },
          pdx: { '01_run1k': 11, '02_replace1k': 15, '03_update10th1k_x16': 12 },
          solid: { '01_run1k': 13, '02_replace1k': 12, '03_update10th1k_x16': 11 } },
        // 03: pdx 1.2–1.4, solid 1.1–1.3 (overlap: neither).
        { vanillajs: { '01_run1k': 10, '02_replace1k': 10, '03_update10th1k_x16': 10 },
          pdx: { '01_run1k': 12, '02_replace1k': 16, '03_update10th1k_x16': 14 },
          solid: { '01_run1k': 14, '02_replace1k': 13, '03_update10th1k_x16': 13 } },
    ]);
    const { ahead, behind } = standouts(rows);
    assert.ok(ahead.includes('01_run1k'));
    assert.ok(behind.includes('02_replace1k'));
    assert.ok(!ahead.includes('03_update10th1k_x16') && !behind.includes('03_update10th1k_x16'));
    // pdx is slower than vanillajs on every row; that alone puts it behind nowhere.
    const alone = compareRuns([run(1, { pdx: 2 }), run(1, { pdx: 3 })]);
    assert.deepEqual(standouts(alone.rows), { ahead: [], behind: [] });
});

test('toMarkdown puts pdx first, prints the range beside the median and says when runs are missing', () => {
    const comparison = compareRuns([
        run(1, { pdx: 1.1 }, { pdx: { '42_size-compressed': 10.3 }, vanillajs: { '42_size-compressed': 2.5 } }),
        run(1, { pdx: 1.3 }, { pdx: { '42_size-compressed': 10.3 }, vanillajs: { '42_size-compressed': 2.5 } }),
    ]);
    const table = toMarkdown(comparison).split('\n');
    assert.equal(table[0], '| benchmark | pdx | vanillajs |');
    assert.ok(table.includes('| 01_run1k (× vanillajs) | 1.20× (1.10–1.30) | 1.00× (1.00–1.00) |'));
    assert.ok(table.includes('| 42_size-compressed (KB) | 10.3 (10.3–10.3) | 2.5 (2.5–2.5) |'));
    assert.ok(table.includes('| **CPU total, geometric mean (× vanillajs)** | 1.20× (1.10–1.30) | 1.00× (1.00–1.00) |'));

    const partial = run(1, { pdx: 1.1, solid: 1.2 });
    delete partial.solid['01_run1k'];
    const short = toMarkdown(compareRuns([partial, run(1, { pdx: 1.1, solid: 1.2 })])).split('\n');
    assert.ok(short.includes('| 01_run1k (× vanillajs) | 1.10× (1.10–1.10) | 1.00× (1.00–1.00) | 1.20× (1.20–1.20, 1 of 2 runs) |'));
});
