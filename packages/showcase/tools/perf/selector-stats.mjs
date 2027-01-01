// Which selectors the style recalculation of a component's markup spends its time on: Chromium's
// selector statistics, from a trace of attaching n inert copies of one mounted instance's markup.
//   node packages/showcase/tools/perf/selector-stats.mjs <built component-mount dir> <tag> [n] [top]
import { serve, launch, openScenario } from './lib.mjs';

const [dir, tag, nArg, topArg] = process.argv.slice(2);
const N = Number(nArg ?? 1000);
const TOP = Number(topArg ?? 30);
const server = await serve(dir);
const browser = await launch();
const page = await openScenario(browser, server.url);
const cdp = await page.context().newCDPSession(page);

await page.evaluate(async (t) => {
    const el = document.createElement(t);
    document.getElementById('host').appendChild(el);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
    window.__markup = el.outerHTML.replaceAll(new RegExp(`(</?)${t}(?=[\\s>])`, 'g'), `$1x-${t}`);
    el.remove();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
}, tag);

const events = [];
cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: { includedCategories: ['blink', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-blink.debug'] },
});
await page.evaluate(async (n) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = window.__markup.repeat(n);
    const box = document.createElement('div');
    document.getElementById('host').appendChild(box);
    box.appendChild(tpl.content);
    box.getBoundingClientRect();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
}, N);
await cdp.send('Tracing.end');
await done;
await browser.close();
server.close();

const dur = (name) => events.filter((e) => e.name === name && e.ph === 'X').reduce((s, e) => s + e.dur, 0) / 1000;
console.log(`${tag} ×${N}: UpdateLayoutTree ${dur('UpdateLayoutTree').toFixed(1)} ms, Layout ${dur('Layout').toFixed(1)} ms`);
const bySelector = new Map();
let total = 0;
for (const e of events) {
    if (e.name !== 'SelectorStats') continue;
    for (const t of e.args?.selector_stats?.selector_timings ?? []) {
        const row = bySelector.get(t.selector) ?? { us: 0, attempts: 0, matches: 0, rejects: 0 };
        row.us += t['elapsed (us)'] ?? 0;
        row.attempts += t.match_attempts ?? 0;
        row.matches += t.match_count ?? 0;
        row.rejects += t.fast_reject_count ?? 0;
        bySelector.set(t.selector, row);
        total += t['elapsed (us)'] ?? 0;
    }
}
if (bySelector.size === 0) { console.log('no SelectorStats event in the trace'); process.exit(0); }
console.log(`${bySelector.size} selectors tried, ${(total / 1000).toFixed(1)} ms in selector matching`);
const rows = [...bySelector.entries()].sort((a, b) => b[1].us - a[1].us).slice(0, TOP);
for (const [selector, r] of rows) {
    console.log(`${(r.us / 1000).toFixed(2).padStart(7)} ms  ${String(r.attempts).padStart(7)} tried ${String(r.matches).padStart(6)} matched  ${selector.slice(0, 110)}`);
}
