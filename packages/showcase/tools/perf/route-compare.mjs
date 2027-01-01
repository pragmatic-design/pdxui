// Two builds of the showcase on the same routes, alternated: the main thread's time while a signed-in
// route loads, by script, style, layout and paint, and the ratio of the second to the first.
//   node packages/showcase/tools/perf/route-compare.mjs <url A> <url B> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] <route without slash> […]
// `--viewport 390x844 --cpu 4` is a phone, as in route-survey.mjs. `--settle <ms>` is how long after the
// network is idle the page is still read, 500 by default: a build whose script ends sooner can bring
// work into a short window that the other does after it.
// Both servers have to be running (see route-style.mjs). The order of the two flips every run, so that
// neither is always the one loaded first. `.` is the landing route.
import { launch } from './lib.mjs';

const args = process.argv.slice(2);
const urls = [args.shift(), args.shift()];
let RUNS = 8;
let VIEWPORT = null;
let CPU = 1;
let SETTLE = 500;
const routes = [];
while (args.length) {
    const arg = args.shift();
    if (arg === '--runs') RUNS = Number(args.shift());
    else if (arg === '--viewport') { const [width, height] = args.shift().split('x').map(Number); VIEWPORT = { width, height }; }
    else if (arg === '--cpu') CPU = Number(args.shift());
    else if (arg === '--settle') SETTLE = Number(args.shift());
    else routes.push(arg === '.' ? '/' : '/' + arg.replace(/^\/+/, ''));
}

async function session(base) {
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
    if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
    const { access, refresh } = await res.json();
    return { base, state: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] } };
}
const sites = [await session(urls[0]), await session(urls[1])];
const browser = await launch();
const KINDS = { style: ['UpdateLayoutTree'], layout: ['Layout'], paint: ['Paint', 'PrePaint', 'Layerize', 'Commit'], gc: ['MinorGC', 'MajorGC'], parse: ['ParseHTML', 'ParseAuthorStyleSheet'] };

async function load({ base, state }, route) {
    const context = await browser.newContext({ storageState: state, ...(VIEWPORT ? { viewport: VIEWPORT } : {}) });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink'] } });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE);
    await cdp.send('Tracing.end');
    await done;
    await context.close();
    const parsed = events.find((e) => e.name === 'ParseHTML');
    const main = events.filter((e) => e.ph === 'X' && parsed && e.pid === parsed.pid && e.tid === parsed.tid);
    const sum = (names) => main.filter((e) => names.includes(e.name)).reduce((s, e) => s + e.dur, 0) / 1000;
    const out = { busy: sum(['RunTask']) };
    for (const [kind, names] of Object.entries(KINDS)) out[kind] = sum(names);
    out.script = out.busy - out.style - out.layout - out.paint - out.gc - out.parse;
    out.layouts = main.filter((e) => e.name === 'Layout').length;
    out.recalcs = main.filter((e) => e.name === 'UpdateLayoutTree').length;
    return out;
}

const median = (rows, key) => rows.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const cell = (n) => n.toFixed(0).padStart(7);
console.log(`median of ${RUNS} loads a build, alternated${VIEWPORT ? `, window ${VIEWPORT.width}x${VIEWPORT.height}` : ''}${CPU > 1 ? `, CPU ${CPU}x slower` : ''}; ms on the main thread`);
console.log(`${'route'.padEnd(22)}     busy script  style layout  paint layouts recalcs`);
const ratios = [];
for (const route of routes) {
    for (const site of sites) await load(site, route);
    const got = [[], []];
    for (let i = 0; i < RUNS; i++) for (const k of i % 2 ? [1, 0] : [0, 1]) got[k].push(await load(sites[k], route));
    for (const k of [0, 1]) {
        const m = (key) => median(got[k], key);
        console.log(`${(route + (k ? ' B' : ' A')).padEnd(22)}  ${cell(m('busy'))}${cell(m('script'))}${cell(m('style'))}${cell(m('layout'))}${cell(m('paint'))}${cell(m('layouts'))}${cell(m('recalcs')).padStart(8)}`);
    }
    const ratio = median(got[1], 'busy') / median(got[0], 'busy');
    ratios.push(ratio);
    console.log(`${''.padEnd(22)}  B / A busy ${ratio.toFixed(2)}, style + layout ${((median(got[1], 'style') + median(got[1], 'layout')) / (median(got[0], 'style') + median(got[0], 'layout'))).toFixed(2)}`);
}
await browser.close();
console.log(`\nall routes: B / A busy, geometric mean ${Math.exp(ratios.reduce((s, r) => s + Math.log(r), 0) / ratios.length).toFixed(3)}`);
