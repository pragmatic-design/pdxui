// What the layout of a signed-in showcase route is made of while it loads: every Layout and
// UpdateLayoutTree event of the trace, whether script forced it (it carries a stack) and from which
// function, and how the main thread's time divides.
//   node packages/showcase/tools/perf/route-layout.mjs <url> <route without slash> [runs]
import { launch } from './lib.mjs';

const [base, routeArg, runsArg] = process.argv.slice(2);
const route = '/' + routeArg.replace(/^\/+/, '');
const RUNS = Number(runsArg ?? 5);
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

async function run() {
    const context = await browser.newContext({ storageState: state });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink', 'disabled-by-default-devtools.timeline.stack', 'v8'] } });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await cdp.send('Tracing.end');
    await done;
    await context.close();
    return events;
}

await run();
const totals = {};
const forcedBy = new Map();
let layouts = 0, forced = 0, styles = 0, biggest = [];
for (let i = 0; i < RUNS; i++) {
    const events = await run();
    for (const e of events) {
        if (e.ph !== 'X') continue;
        if (['Layout', 'UpdateLayoutTree', 'EvaluateScript', 'FunctionCall', 'ParseHTML', 'Paint', 'PrePaint', 'Layerize', 'Commit', 'v8.compile', 'MinorGC', 'MajorGC', 'RunMicrotasks', 'EventDispatch', 'TimerFire', 'FireAnimationFrame'].includes(e.name)) {
            totals[e.name] = (totals[e.name] ?? 0) + e.dur / 1000;
        }
        if (e.name === 'UpdateLayoutTree') styles++;
        if (e.name !== 'Layout') continue;
        layouts++;
        const stack = e.args?.beginData?.stackTrace;
        const top = stack?.[0];
        if (top) {
            forced++;
            const key = `${top.functionName || '(anon)'} ${String(top.url).split('/').pop()}:${top.lineNumber}`;
            const row = forcedBy.get(key) ?? { ms: 0, n: 0 };
            row.ms += e.dur / 1000; row.n++;
            forcedBy.set(key, row);
        }
        biggest.push([e.dur / 1000, e.args?.beginData?.dirtyObjects, e.args?.beginData?.totalObjects, top ? 'forced' : 'frame']);
    }
}
await browser.close();
console.log(`${route}, mean of ${RUNS} loads, ms on the main thread:`);
for (const [name, ms] of Object.entries(totals).sort((a, b) => b[1] - a[1])) console.log(`${(ms / RUNS).toFixed(1).padStart(8)}  ${name}`);
console.log(`\n${(layouts / RUNS).toFixed(0)} layouts a load, ${(forced / RUNS).toFixed(0)} of them forced by script; ${(styles / RUNS).toFixed(0)} style recalculations`);
console.log('forced layouts by the function that asked:');
for (const [key, r] of [...forcedBy.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 15)) console.log(`${(r.ms / RUNS).toFixed(2).padStart(8)} ms ${(r.n / RUNS).toFixed(1).padStart(6)}×  ${key}`);
console.log('largest single layouts (ms, dirty objects, total objects):');
for (const b of biggest.sort((a, c) => c[0] - a[0]).slice(0, 8)) console.log(`${b[0].toFixed(1).padStart(8)}  ${b[1]} / ${b[2]}  ${b[3]}`);
