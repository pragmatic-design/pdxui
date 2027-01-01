// What the design system's CSS costs the browser on a component's markup: the markup one mounted
// instance ends with, copied n times as inert HTML (host renamed, nothing upgrades), attached and laid
// out with the page's stylesheets on and with them off, alternated.
//   node packages/showcase/tools/perf/style-cost.mjs <built component-mount dir> <tag> [n] [samples]
import { serve, launch, openScenario, median } from './lib.mjs';

const [dir, tag, nArg, samplesArg] = process.argv.slice(2);
const N = Number(nArg ?? 1000);
const SAMPLES = Number(samplesArg ?? 15);
const server = await serve(dir);
const browser = await launch();
const page = await openScenario(browser, server.url);

const info = await page.evaluate(async (t) => {
    const root = document.getElementById('host');
    const el = document.createElement(t);
    root.appendChild(el);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
    const html = el.outerHTML.replaceAll(new RegExp(`(</?)${t}(?=[\\s>])`, 'g'), `$1x-${t}`);
    const nodes = el.querySelectorAll('*').length + 1;
    el.remove();
    let rules = 0;
    const count = (list) => { for (const r of list) { if (r.cssRules) count(r.cssRules); else rules++; } };
    for (const s of document.styleSheets) count(s.cssRules);
    window.__markup = html;
    return { nodes, rules, sheets: document.styleSheets.length, chars: html.length };
}, tag);

const sample = (styled) => page.evaluate(async ([n, on]) => {
    const settle = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    for (const s of document.styleSheets) s.disabled = !on;
    await settle();
    const tpl = document.createElement('template');
    tpl.innerHTML = window.__markup.repeat(n);
    const box = document.createElement('div');
    document.getElementById('host').appendChild(box);
    const s = performance.now();
    box.appendChild(tpl.content);
    box.getBoundingClientRect();
    const ms = performance.now() - s;
    await settle();
    box.remove();
    for (const sheet of document.styleSheets) sheet.disabled = false;
    await settle();
    return ms;
}, [N, styled]);

for (let i = 0; i < 3; i++) { await sample(true); await sample(false); }
const on = [], off = [];
for (let i = 0; i < SAMPLES; i++) {
    if (i % 2) { on.push(await sample(true)); off.push(await sample(false)); }
    else { off.push(await sample(false)); on.push(await sample(true)); }
}
await browser.close();
server.close();
console.log(`${tag} ×${N}: ${info.nodes} elements an instance, ${info.chars} characters; the page has ${info.sheets} stylesheets, ${info.rules} rules`);
console.log(`attach + style + layout, stylesheets on   ${median(on).toFixed(1)} ms`);
console.log(`attach + style + layout, stylesheets off  ${median(off).toFixed(1)} ms`);
