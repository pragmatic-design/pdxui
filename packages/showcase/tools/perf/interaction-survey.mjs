// What the things a user does cost on a signed-in page of the showcase: the main thread's time from
// the action until the page has settled, by script, style, layout and paint.
//   node packages/showcase/tools/perf/interaction-survey.mjs <url> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] [route without slash, default customers]
// `--viewport 390x844 --cpu 4` is a phone, as in route-survey.mjs.
//
// The actions are the ones any app has: going to another route and coming back, changing the theme and
// the scheme, sorting a grid by its first sortable column and typing in its search. An action whose
// control is not on the page is reported as absent, not as zero.
import { launch } from './lib.mjs';

const args = process.argv.slice(2);
const base = args.shift();
let RUNS = 5;
let VIEWPORT = null;
let CPU = 1;
let route = '/customers';
while (args.length) {
    const arg = args.shift();
    if (arg === '--runs') RUNS = Number(args.shift());
    else if (arg === '--viewport') { const [width, height] = args.shift().split('x').map(Number); VIEWPORT = { width, height }; }
    else if (arg === '--cpu') CPU = Number(args.shift());
    else route = arg === '.' ? '/' : '/' + arg.replace(/^\/+/, '');
}
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

const go = (page, to) => page.evaluate((path) => { history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate')); }, to);
/** Each action: what it does, and what must be true before the page is measured as settled. */
const ACTIONS = [
    { name: 'to /tickets', act: (page) => go(page, '/tickets'), until: () => location.pathname === '/tickets' },
    { name: `back to ${route}`, act: (page) => go(page, route), until: (r) => location.pathname === r },
    { name: 'theme to material', act: (page) => page.evaluate(() => document.documentElement.setAttribute('pdx-theme', 'material')) },
    { name: 'scheme to dark', act: (page) => page.evaluate(() => document.documentElement.setAttribute('pdx-scheme', 'dark')) },
    { name: 'density to compact', act: (page) => page.evaluate(() => document.documentElement.setAttribute('pdx-density', 'compact')) },
    {
        name: 'sort the first column',
        act: async (page) => {
            const header = page.locator('pdx-data-grid [role="columnheader"][aria-sort], pdx-data-grid [role="columnheader"] button').first();
            if (await header.count() === 0) return false;
            await header.click();
        },
    },
    {
        name: 'type in the search',
        act: async (page) => {
            const input = page.locator('pdx-data-grid input[type="search"], pdx-data-grid [role="searchbox"]').first();
            if (await input.count() === 0) return false;
            await input.click();
            await page.keyboard.type('a');
        },
    },
];

const KINDS = { style: ['UpdateLayoutTree'], layout: ['Layout'], paint: ['Paint', 'PrePaint', 'Layerize', 'Commit'], gc: ['MinorGC', 'MajorGC'] };
const results = new Map(ACTIONS.map((a) => [a.name, []]));
for (let run = 0; run <= RUNS; run++) {
    const context = await browser.newContext({ storageState: state, ...(VIEWPORT ? { viewport: VIEWPORT } : {}) });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    for (const action of ACTIONS) {
        const events = [];
        const collect = (e) => events.push(...e.value);
        cdp.on('Tracing.dataCollected', collect);
        const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
        await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink'] } });
        const absent = (await action.act(page)) === false;
        if (action.until) await page.waitForFunction(action.until, route);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(700);
        await cdp.send('Tracing.end');
        await done;
        cdp.off('Tracing.dataCollected', collect);
        if (absent) { results.set(action.name, null); continue; }
        // The busiest thread of the page's renderer is its main thread.
        const tasks = events.filter((e) => e.ph === 'X' && e.name === 'RunTask');
        const byThread = new Map();
        for (const t of tasks) byThread.set(`${t.pid}:${t.tid}`, (byThread.get(`${t.pid}:${t.tid}`) ?? 0) + t.dur);
        const mainKey = [...byThread.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const main = events.filter((e) => e.ph === 'X' && `${e.pid}:${e.tid}` === mainKey);
        const sum = (names) => main.filter((e) => names.includes(e.name)).reduce((s, e) => s + e.dur, 0) / 1000;
        const row = { busy: sum(['RunTask']) };
        for (const [kind, names] of Object.entries(KINDS)) row[kind] = sum(names);
        row.script = row.busy - row.style - row.layout - row.paint - row.gc;
        row.recalcs = main.filter((e) => e.name === 'UpdateLayoutTree').length;
        row.longest = Math.max(0, ...main.filter((e) => e.name === 'RunTask').map((e) => e.dur / 1000));
        // The first run warms the server and the browser's caches.
        if (run > 0 && results.get(action.name) !== null) results.get(action.name).push(row);
    }
    await context.close();
}
await browser.close();

const median = (rows, key) => rows.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const cell = (n) => n.toFixed(0).padStart(7);
console.log(`${route}, median of ${RUNS} runs${VIEWPORT ? `, window ${VIEWPORT.width}x${VIEWPORT.height}` : ''}${CPU > 1 ? `, CPU ${CPU}x slower` : ''}; ms on the main thread from the action until the page has settled`);
console.log(`${'action'.padEnd(24)}   busy script  style layout  paint     gc | longest task  recalcs`);
for (const action of ACTIONS) {
    const rows = results.get(action.name);
    if (!rows) { console.log(`${action.name.padEnd(24)} its control is not on this page`); continue; }
    const m = (key) => median(rows, key);
    console.log(`${action.name.padEnd(24)} ${cell(m('busy'))}${cell(m('script'))}${cell(m('style'))}${cell(m('layout'))}${cell(m('paint'))}${cell(m('gc'))} | ${cell(m('longest')).padStart(12)} ${cell(m('recalcs')).padStart(8)}`);
}
