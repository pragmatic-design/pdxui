// Style recalculation and layout while a signed-in route of the showcase loads, on two running
// servers, alternated.   node packages/showcase/tools/perf/route-style.mjs <url A> <url B> <route without slash> [samples]
// Signs in as the suite does (tests/session.ts): the mock API's admin, its tokens in localStorage.
import { launch } from './lib.mjs';

const [urlA, urlB, routeArg, samplesArg] = process.argv.slice(2);
const route = '/' + routeArg.replace(/^\/+/, '');
const SAMPLES = Number(samplesArg ?? 12);

async function session(base) {
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
    if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
    const { access, refresh } = await res.json();
    return { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
}
const sites = { A: { base: urlA, state: await session(urlA) }, B: { base: urlB, state: await session(urlB) } };
const browser = await launch();

async function sample({ base, state }) {
    const context = await browser.newContext({ storageState: state });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink'] } });
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => ({ elements: document.querySelectorAll('*').length, text: document.body.innerText.length, path: location.pathname, sheets: document.styleSheets.length }));
    await cdp.send('Tracing.end');
    await done;
    await context.close();
    const sum = (name) => events.filter((e) => e.name === name && e.ph === 'X').reduce((s, e) => s + e.dur, 0) / 1000;
    return { style: sum('UpdateLayoutTree'), layout: sum('Layout'), ...info };
}

for (const s of Object.values(sites)) await sample(s);
const got = { A: [], B: [] };
for (let i = 0; i < SAMPLES; i++) for (const k of i % 2 ? ['B', 'A'] : ['A', 'B']) got[k].push(await sample(sites[k]));
await browser.close();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const k of ['A', 'B']) {
    const m = (f) => median(got[k].map((s) => s[f]));
    console.log(`${k} ${got[k][0].path}: style ${m('style').toFixed(1)} ms, layout ${m('layout').toFixed(1)} ms; ${m('elements')} elements, ${m('sheets')} stylesheets, ${m('text')} characters of text`);
}
console.log(`style B / A = ${(median(got.B.map((s) => s.style)) / median(got.A.map((s) => s.style))).toFixed(2)}, style + layout B / A = ${(median(got.B.map((s) => s.style + s.layout)) / median(got.A.map((s) => s.style + s.layout))).toFixed(2)}`);
