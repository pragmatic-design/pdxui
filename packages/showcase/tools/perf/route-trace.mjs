// What the main thread does while a signed-in route of the showcase loads, by kind of work: the
// self time of every event of the trace, so that a task is not counted with what runs inside it.
//   node packages/showcase/tools/perf/route-trace.mjs <url> <route without slash> [runs] [top]
// Also: how many requests the load made and how many scripts it evaluated, since each is a task.
import { launch } from './lib.mjs';

// A fifth argument is CSS added to the page before it loads: an experiment's override, to see what a
// rule costs (`"* { font-family: Arial !important }"`).
const [base, routeArg, runsArg, topArg, extraCss] = process.argv.slice(2);
const route = routeArg === '.' ? '/' : '/' + routeArg.replace(/^\/+/, '');
const RUNS = Number(runsArg ?? 5);
const TOP = Number(topArg ?? 24);
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

const selfByName = new Map();
const countByName = new Map();
let busy = 0, requests = 0, tasks = 0;
async function load(record) {
    const context = await browser.newContext({ storageState: state });
    if (extraCss) {
        await context.addInitScript((css) => {
            const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s); };
            if (document.documentElement) add(); else document.addEventListener('readystatechange', add, { once: true });
        }, extraCss);
    }
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    let seen = 0;
    page.on('request', () => { seen++; });
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'v8', 'loading', 'toplevel'] } });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await cdp.send('Tracing.end');
    await done;
    await context.close();
    if (!record) return;
    requests += seen;
    const parsed = events.find((e) => e.name === 'ParseHTML');
    const main = events.filter((e) => e.ph === 'X' && parsed && e.pid === parsed.pid && e.tid === parsed.tid && e.dur > 0)
        .sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    // Self time: an event's duration less its direct children's, walking the nesting by time.
    const stack = [];
    for (const e of main) {
        while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop();
        if (stack.length) stack[stack.length - 1].child += e.dur;
        e.child = 0;
        stack.push(e);
    }
    for (const e of main) {
        selfByName.set(e.name, (selfByName.get(e.name) ?? 0) + (e.dur - e.child));
        countByName.set(e.name, (countByName.get(e.name) ?? 0) + 1);
        if (e.name === 'RunTask') { busy += e.dur; tasks++; }
    }
}
await load(false);
for (let i = 0; i < RUNS; i++) await load(true);
await browser.close();
console.log(`${route}: ${(busy / 1000 / RUNS).toFixed(0)} ms busy in ${(tasks / RUNS).toFixed(0)} tasks, ${(requests / RUNS).toFixed(0)} requests a load; mean of ${RUNS}`);
console.log('self time by kind of work:');
for (const [name, us] of [...selfByName.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) {
    console.log(`${(us / 1000 / RUNS).toFixed(1).padStart(7)} ms ${(100 * us / busy).toFixed(1).padStart(5)}%  ${String(Math.round(countByName.get(name) / RUNS)).padStart(5)}×  ${name}`);
}
