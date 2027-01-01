// Every route of the showcase, as a signed-in user loads it: where the main thread's time goes.
//   node packages/showcase/tools/perf/route-survey.mjs <url> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] <route without slash> […]
// With no route named, every `@page` of the showcase whose path has no parameter.
// `--viewport 390x844 --cpu 4` is a phone: the window a phone has, and a processor four times slower
// (the slowdown Chrome's own tools apply). The defaults are the browser's window and no slowdown.
//
// A fresh browser context a load, one load to warm the server, then the median of the runs. The main
// thread's busy time is the sum of its tasks; style, layout, paint, garbage collection and HTML
// parsing are read from the trace and taken out of it, and what is left is script. A layout a script
// forced is counted as layout, and listed as forced.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { launch, packageDir } from './lib.mjs';

const args = process.argv.slice(2);
const base = args.shift();
let RUNS = 5;
let VIEWPORT = null;
let CPU = 1;
const named = [];
while (args.length) {
    const arg = args.shift();
    if (arg === '--runs') RUNS = Number(args.shift());
    else if (arg === '--viewport') { const [width, height] = args.shift().split('x').map(Number); VIEWPORT = { width, height }; }
    else if (arg === '--cpu') CPU = Number(args.shift());
    else named.push('/' + arg.replace(/^\/+/, ''));
}

/** The showcase's routes without a parameter, read off its `@page` declarations. */
function staticRoutes() {
    const out = [];
    (function walk(dir) {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) walk(path);
            else if (name.endsWith('.pdx')) {
                const page = /^@page '([^']+)'/m.exec(readFileSync(path, 'utf8'));
                if (page && !page[1].includes(':')) out.push(page[1]);
            }
        }
    })(join(packageDir, 'src'));
    return out.sort();
}
const routes = named.length ? named : staticRoutes();

const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

const KINDS = {
    style: ['UpdateLayoutTree'],
    layout: ['Layout'],
    paint: ['Paint', 'PrePaint', 'Layerize', 'Commit'],
    gc: ['MinorGC', 'MajorGC'],
    parse: ['ParseHTML'],
    css: ['ParseAuthorStyleSheet'],
    compile: ['v8.compile', 'v8.compileModule', 'V8.CompileCode'],
};

async function load(route) {
    const context = await browser.newContext({ storageState: state, ...(VIEWPORT ? { viewport: VIEWPORT } : {}) });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'v8', 'disabled-by-default-devtools.timeline.stack'] } });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => ({ path: location.pathname, elements: document.querySelectorAll('*').length, sheets: document.styleSheets.length }));
    await cdp.send('Performance.enable');
    const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    await cdp.send('Tracing.end');
    await done;
    await context.close();
    // The renderer's main thread: the one that parsed the page.
    const parsed = events.find((e) => e.name === 'ParseHTML');
    const main = events.filter((e) => e.ph === 'X' && parsed && e.pid === parsed.pid && e.tid === parsed.tid);
    const sum = (names) => main.filter((e) => names.includes(e.name)).reduce((s, e) => s + e.dur, 0) / 1000;
    const out = { busy: sum(['RunTask']) };
    for (const [kind, names] of Object.entries(KINDS)) out[kind] = sum(names);
    // What is left once the work the trace names is taken out: script, and what a task does around it.
    out.script = out.busy - out.style - out.layout - out.paint - out.gc - out.parse - out.css - out.compile;
    out.layouts = main.filter((e) => e.name === 'Layout').length;
    out.forced = main.filter((e) => e.name === 'Layout' && e.args?.beginData?.stackTrace?.length).length;
    out.recalcs = main.filter((e) => e.name === 'UpdateLayoutTree').length;
    out.heapKb = metrics.JSHeapUsedSize / 1024;
    out.listeners = metrics.JSEventListeners;
    return { ...out, ...info };
}

// The median: one load in which the machine did something else does not move it.
const mean = (rows, key) => rows.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const cell = (n, width = 7, digits = 0) => n.toFixed(digits).padStart(width);
console.log(`${routes.length} routes, median of ${RUNS} loads${VIEWPORT ? `, window ${VIEWPORT.width}x${VIEWPORT.height}` : ''}${CPU > 1 ? `, CPU ${CPU}x slower` : ''}; ms on the main thread`);
console.log(`${'route'.padEnd(26)}   busy script  style layout  paint     gc  parse    css compile | layouts forced recalcs | elements sheets listeners heap KB`);
const table = [];
for (const route of routes) {
    await load(route);
    const rows = [];
    for (let i = 0; i < RUNS; i++) rows.push(await load(route));
    const m = (key) => mean(rows, key);
    const landed = rows[0].path === route ? route : `${route} → ${rows[0].path}`;
    table.push({ route: landed, busy: m('busy'), script: m('script'), style: m('style'), layout: m('layout') });
    console.log(`${landed.padEnd(26)} ${cell(m('busy'))}${cell(m('script'))}${cell(m('style'))}${cell(m('layout'))}${cell(m('paint'))}${cell(m('gc'))}${cell(m('parse'))}${cell(m('css'))}${cell(m('compile'), 8)} |${cell(m('layouts'))}${cell(m('forced'))}${cell(m('recalcs'), 8)} | ${cell(m('elements'), 8)}${cell(m('sheets'))}${cell(m('listeners'), 10)}${cell(m('heapKb'), 8)}`);
}
await browser.close();
const total = (key) => table.reduce((s, r) => s + r[key], 0);
console.log(`\nall routes: busy ${total('busy').toFixed(0)} ms — script ${(100 * total('script') / total('busy')).toFixed(0)}%, style ${(100 * total('style') / total('busy')).toFixed(0)}%, layout ${(100 * total('layout') / total('busy')).toFixed(0)}%`);
