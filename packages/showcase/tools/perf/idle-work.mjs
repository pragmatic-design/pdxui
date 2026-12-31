// What a route of the showcase goes on doing once it has loaded and nobody touches it: the style
// recalculations, layouts, paints and script of a window of time after the page has settled.
//   node packages/showcase/tools/perf/idle-work.mjs <url> [--settle <ms>] [--window <ms>] <route without slash> […]
// A page at rest should do nothing. One that recalculates style every frame has an animation that the
// compositor cannot run alone, or a timer that writes to the page.
import { launch } from './lib.mjs';

const args = process.argv.slice(2);
const base = args.shift();
let SETTLE = 3000, WINDOW = 2000;
const routes = [];
while (args.length) {
    const arg = args.shift();
    if (arg === '--settle') SETTLE = Number(args.shift());
    else if (arg === '--window') WINDOW = Number(args.shift());
    // `.` is the landing route: Git Bash rewrites an argument that is a bare slash.
    else routes.push(arg === '.' ? '/' : '/' + arg.replace(/^\/+/, ''));
}
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };
const browser = await launch();

console.log(`at rest: ${SETTLE} ms after the load, then a window of ${WINDOW} ms`);
console.log(`${'route'.padEnd(28)} recalcs layouts paints  frames | style ms layout ms script ms | animations running`);
for (const route of routes) {
    const context = await browser.newContext({ storageState: state });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE);
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink'] } });
    await page.waitForTimeout(WINDOW);
    await cdp.send('Tracing.end');
    await done;
    // What is animating, and on what: the name of each running animation with its element.
    const animations = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => {
        const el = a.effect?.target;
        const name = a.animationName ?? a.transitionProperty ?? a.id ?? 'animation';
        return `${name} on ${el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') : '?'}`;
    }));
    await context.close();
    const of = (name) => events.filter((e) => e.name === name && e.ph === 'X');
    const ms = (name) => of(name).reduce((s, e) => s + e.dur, 0) / 1000;
    const script = ms('FunctionCall') + ms('TimerFire') + ms('FireAnimationFrame') + ms('EventDispatch');
    const frames = events.filter((e) => e.name === 'BeginFrame' || e.name === 'DrawFrame').length;
    const named = [...new Set(animations)];
    console.log(`${route.padEnd(28)} ${String(of('UpdateLayoutTree').length).padStart(7)} ${String(of('Layout').length).padStart(7)} ${String(of('Paint').length).padStart(6)} ${String(frames).padStart(7)} | ${ms('UpdateLayoutTree').toFixed(1).padStart(8)} ${ms('Layout').toFixed(1).padStart(9)} ${script.toFixed(1).padStart(9)} | ${animations.length}${named.length ? ': ' + named.slice(0, 4).join('; ') : ''}`);
}
await browser.close();
