// Where the script of a route's load goes: a CPU profile of the load of a signed-in route of the
// showcase, by file and by function.
//   node packages/showcase/tools/perf/route-profile.mjs <url> <route without slash> [runs] [top]
// Profile an unminified build (`vite build --minify false --outDir <dir>`, served with `vite preview
// --outDir <dir>`): a minified one names its functions with one letter. The profiler slows what it
// samples, so read the shares; `route-survey.mjs` has the times.
import { launch } from './lib.mjs';

const [base, routeArg, runsArg, topArg] = process.argv.slice(2);
const route = '/' + routeArg.replace(/^\/+/, '');
const RUNS = Number(runsArg ?? 5);
const TOP = Number(topArg ?? 30);
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

const byFile = new Map();
const byFunction = new Map();
let sampled = 0;
async function load(record) {
    const context = await browser.newContext({ storageState: state });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start');
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const { profile } = await cdp.send('Profiler.stop');
    await context.close();
    if (!record) return;
    const self = new Map();
    const deltas = profile.timeDeltas ?? [];
    profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (deltas[i] ?? 0)));
    for (const node of profile.nodes) {
        const us = self.get(node.id) ?? 0;
        if (!us) continue;
        const frame = node.callFrame;
        const name = frame.functionName || '(anonymous)';
        if (name === '(idle)' || name === '(program)') continue;
        sampled += us;
        const file = frame.url ? frame.url.split('/').pop().split('?')[0].replace(/-[\w-]{8}\.js$/, '.js') : name.startsWith('(') ? name : '(native)';
        byFile.set(file, (byFile.get(file) ?? 0) + us);
        const key = frame.url ? `${name}  ${file}:${frame.lineNumber + 1}` : name;
        byFunction.set(key, (byFunction.get(key) ?? 0) + us);
    }
}
await load(false);
for (let i = 0; i < RUNS; i++) await load(true);
await browser.close();
const ms = (us) => (us / 1000 / RUNS).toFixed(1).padStart(7);
const share = (us) => `${(100 * us / sampled).toFixed(1).padStart(5)}%`;
console.log(`${route}: ${(sampled / 1000 / RUNS).toFixed(0)} ms of script and native calls a load, mean of ${RUNS} (profiler on)`);
console.log('\nby file:');
for (const [file, us] of [...byFile.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${ms(us)} ms ${share(us)}  ${file}`);
console.log('\nby function:');
for (const [fn, us] of [...byFunction.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${ms(us)} ms ${share(us)}  ${fn}`);
