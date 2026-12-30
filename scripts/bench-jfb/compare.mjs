#!/usr/bin/env node
// node scripts/bench-jfb/compare.mjs <bench-1.json> <bench-2.json> … [--expect N] [--json <file>]
//
// Turns several whole runs of `pnpm bench:jfb --json`, each made on a machine of its own, into one
// table that carries its spread: per benchmark and framework, the median of the runs with the lowest
// and the highest of them beside it. bench-compare.yml runs it over the runs of its matrix.
//
// - A time is compared as its RATIO to vanillajs inside the run that measured it, never across runs:
//   a ratio carries from one machine to the next, a millisecond does not (thresholds.mjs, for the
//   same reason). The geometric means are taken inside each run too, then spread like any other row.
// - Memory and size do not depend on the machine's speed and are kept absolute, in MB and KB.
// - Under the table, the rows where PDX's whole range is below every other framework's, and those
//   where it is above. Non-overlapping ranges over a handful of runs are a plain reading, not a
//   statistical test: a row in neither list is one where the runs do not tell the frameworks apart.
//   vanillajs is the baseline and not one of the frameworks compared.
// - --expect N: the number of runs the table should stand on. With fewer, the table is still printed
//   and says how many it has, and the command exits 1 (as run.mjs does for a failed run, #374).

import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geometricMean, unitOf } from './summarize.mjs';

const BASELINE = 'vanillajs';
const SUBJECT = 'pdx';
/** The two summary rows: the CPU benchmarks' totals, and their script times. */
const GEOMETRIC = [
    { metric: 'CPU total', pick: (m) => !m.endsWith(' script') },
    { metric: 'CPU script', pick: (m) => m.endsWith(' script') },
];

const isCpu = (metric) => /^0\d_/.test(metric);

/** The median, the lowest and the highest of `values`, and how many there were. */
export function spread(values) {
    if (values.length === 0) return undefined;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return { median, min: sorted[0], max: sorted.at(-1), n: sorted.length };
}

/** A run's frameworks: its keys, without the ones run.mjs adds beside them (`$means`, `$runner`). */
function frameworksOf(run) {
    return Object.keys(run).filter((key) => !key.startsWith('$'));
}

/**
 * `runs` is one `{ [framework]: { [metric]: median } }` per whole run. Returns the frameworks, PDX
 * first, and one row per metric: `{ metric, kind, cells: { [framework]: spread } }`, where `kind` is
 * `ratio` (a time, as its ratio to vanillajs in its own run) or `absolute` (memory, size). A framework
 * with no value for a metric in a run counts one run fewer in that cell.
 */
export function compareRuns(runs) {
    const seen = [...new Set(runs.flatMap(frameworksOf))];
    const frameworks = [...seen.filter((f) => f === SUBJECT), ...seen.filter((f) => f !== SUBJECT)];
    const metrics = [...new Set(runs.flatMap((run) => frameworksOf(run).flatMap((f) => Object.keys(run[f]))))].sort();
    const usable = (ratio) => Number.isFinite(ratio) && ratio > 0;

    const rows = metrics.map((metric) => {
        const kind = unitOf(metric) === 'ms' ? 'ratio' : 'absolute';
        const cells = {};
        for (const framework of frameworks) {
            const values = runs.map((run) => {
                const value = run[framework]?.[metric];
                return kind === 'ratio' ? value / run[BASELINE]?.[metric] : value;
            }).filter(kind === 'ratio' ? usable : Number.isFinite);
            cells[framework] = spread(values);
        }
        return { metric, kind, cells };
    });

    for (const { metric, pick } of GEOMETRIC) {
        const cells = {};
        for (const framework of frameworks) {
            const means = [];
            for (const run of runs) {
                // The benchmarks of the run are the baseline's; a framework missing one has no mean for it.
                const cpu = Object.keys(run[BASELINE] ?? {}).filter((m) => isCpu(m) && pick(m));
                const ratios = cpu.map((m) => run[framework]?.[m] / run[BASELINE][m]).filter(usable);
                if (cpu.length && ratios.length === cpu.length) means.push(geometricMean(ratios));
            }
            cells[framework] = spread(means);
        }
        rows.push({ metric, kind: 'geometric', cells });
    }
    return { runs: runs.length, frameworks, rows };
}

/**
 * The rows where PDX's whole range is below every other framework's (`ahead`: lower is better for
 * every metric here) and those where it is above (`behind`). vanillajs is not one of the others.
 */
export function standouts(rows) {
    const ahead = [];
    const behind = [];
    for (const { metric, cells } of rows) {
        const subject = cells[SUBJECT];
        const others = Object.entries(cells).filter(([f, cell]) => f !== SUBJECT && f !== BASELINE && cell).map(([, cell]) => cell);
        if (!subject || others.length === 0) continue;
        if (others.every((o) => subject.max < o.min)) ahead.push(metric);
        else if (others.every((o) => subject.min > o.max)) behind.push(metric);
    }
    return { ahead, behind };
}

function number(value, kind) {
    if (kind !== 'absolute') return value.toFixed(2);
    return Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1);
}

/** The table: PDX first, each cell its median with the range of the runs beside it. */
export function toMarkdown({ runs, frameworks, rows }) {
    const lines = [
        `| benchmark | ${frameworks.join(' | ')} |`,
        `|---|${frameworks.map(() => '---').join('|')}|`,
    ];
    for (const { metric, kind, cells } of rows) {
        const label = kind === 'geometric' ? `**${metric}, geometric mean (× vanillajs)**`
            : kind === 'ratio' ? `${metric} (× vanillajs)` : `${metric} (${unitOf(metric)})`;
        const mark = kind === 'absolute' ? '' : '×';
        const printed = frameworks.map((framework) => {
            const cell = cells[framework];
            if (!cell) return '—';
            const missing = cell.n < runs ? `, ${cell.n} of ${runs} runs` : '';
            return `${number(cell.median, kind)}${mark} (${number(cell.min, kind)}–${number(cell.max, kind)}${missing})`;
        });
        lines.push(`| ${label} | ${printed.join(' | ')} |`);
    }
    return lines.join('\n');
}

function report(comparison, expected) {
    const { ahead, behind } = standouts(comparison.rows);
    const others = comparison.frameworks.filter((f) => f !== SUBJECT && f !== BASELINE);
    const list = (metrics) => (metrics.length ? metrics.map((m) => `\`${m}\``).join(', ') : 'none');
    const of = expected && expected !== comparison.runs ? ` of ${expected}` : '';
    return [
        `## js-framework-benchmark, ${comparison.runs}${of} runs, each on a machine of its own`,
        '',
        'Each cell is the median of the runs, with the lowest and the highest of them. Times are ratios to vanillajs inside the run that measured them; memory and size are absolute.',
        '',
        toMarkdown(comparison),
        '',
        `Against ${others.join(', ') || 'no other framework'}, comparing whole ranges:`,
        '',
        `- PDX below every one of them: ${list(ahead)}`,
        `- PDX above every one of them: ${list(behind)}`,
        '- every other row: the runs do not tell PDX apart from at least one of them',
    ].join('\n');
}

function main() {
    const files = [];
    let expected = null;
    let json = null;
    const argv = process.argv.slice(2);
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--expect') expected = Number(argv[++i]);
        else if (argv[i] === '--json') json = argv[++i];
        else if (argv[i].startsWith('--')) throw new Error(`unknown argument ${argv[i]}`);
        else files.push(argv[i]);
    }
    if (files.length === 0) throw new Error('usage: node scripts/bench-jfb/compare.mjs <bench-1.json> … [--expect N] [--json <file>]');
    if (expected !== null && !(Number.isInteger(expected) && expected > 0)) throw new Error('--expect takes a positive integer');

    const comparison = compareRuns(files.map((file) => JSON.parse(readFileSync(file, 'utf8'))));
    const text = report(comparison, expected);
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
    if (json) writeFileSync(resolve(json), JSON.stringify({ ...comparison, ...standouts(comparison.rows) }, null, 2));
    if (expected !== null && comparison.runs < expected) {
        console.error(`[bench:jfb] the table stands on ${comparison.runs} of ${expected} runs`);
        process.exitCode = 1;
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        main();
    } catch (error) {
        console.error(`[bench:jfb] ${error.message ?? error}`);
        process.exitCode = 1;
    }
}
