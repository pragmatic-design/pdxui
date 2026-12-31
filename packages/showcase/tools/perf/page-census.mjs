// What a route of the showcase leaves listening and observing: the event listeners and the Resize,
// Mutation and Intersection observers it registers while it loads, by event and by the tag they are
// on, and what is still registered after the app has navigated to another route.
//   node packages/showcase/tools/perf/page-census.mjs <url> <route without slash> [route to leave for, default settings] [top]
//
// Counted by wrapping `addEventListener` / `removeEventListener` and the observers' constructors
// before any script of the page runs. A listener registered with `{ once: true }` or with an abort
// signal is counted as removed when it fires or the signal aborts. "Left" is what was registered
// during the route's load and is still registered after leaving: what the page did not give back.
import { launch } from './lib.mjs';

const [base, routeArg, awayArg = 'settings', topArg] = process.argv.slice(2);
const route = '/' + routeArg.replace(/^\/+/, '');
const away = '/' + awayArg.replace(/^\/+/, '');
const TOP = Number(topArg ?? 14);
const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'pdx' }) });
if (!res.ok) throw new Error(`could not sign in at ${base}: ${res.status}`);
const { access, refresh } = await res.json();
const state = { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'showcase.auth', value: JSON.stringify({ access, refresh }) }] }] };

const browser = await launch();
const context = await browser.newContext({ storageState: state });
await context.addInitScript(() => {
    const live = new Map();          // id → { type, where }
    let next = 1;
    const ids = new WeakMap();       // target → Map(type → Map(listener → Map(capture → id)))
    const where = (target) => target === window ? 'window' : target === document ? 'document'
        : target instanceof Element ? target.tagName.toLowerCase() : target?.constructor?.name ?? 'other';
    const slot = (target, type, listener, capture, make) => {
        let byType = ids.get(target);
        if (!byType) { if (!make) return null; ids.set(target, byType = new Map()); }
        let byListener = byType.get(type);
        if (!byListener) { if (!make) return null; byType.set(type, byListener = new Map()); }
        let byCapture = byListener.get(listener);
        if (!byCapture) { if (!make) return null; byListener.set(listener, byCapture = new Map()); }
        return byCapture;
    };
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (listener) {
            const capture = typeof options === 'boolean' ? options : !!options?.capture;
            const at = slot(this, type, listener, capture, true);
            if (!at.has(capture)) {
                const id = next++;
                at.set(capture, id);
                live.set(id, { type, where: where(this), target: new WeakRef(this) });
                const drop = () => { live.delete(id); at.delete(capture); };
                if (options && typeof options === 'object') {
                    if (options.once) add.call(this, type, drop, { capture, once: true });
                    options.signal?.addEventListener?.('abort', drop, { once: true });
                }
            }
        }
        return add.call(this, type, listener, options);
    };
    EventTarget.prototype.removeEventListener = function (type, listener, options) {
        if (listener) {
            const capture = typeof options === 'boolean' ? options : !!options?.capture;
            const at = slot(this, type, listener, capture, false);
            const id = at?.get(capture);
            if (id) { live.delete(id); at.delete(capture); }
        }
        return remove.call(this, type, listener, options);
    };
    const observers = { ResizeObserver: new Set(), MutationObserver: new Set(), IntersectionObserver: new Set() };
    for (const name of Object.keys(observers)) {
        const Native = window[name];
        if (!Native) continue;
        window[name] = class extends Native {
            constructor(...args) { super(...args); this.__targets = 0; }
            observe(...args) { this.__targets++; observers[name].add(this); return super.observe(...args); }
            unobserve(...args) { if (--this.__targets <= 0) observers[name].delete(this); return super.unobserve(...args); }
            disconnect() { this.__targets = 0; observers[name].delete(this); return super.disconnect(); }
        };
    }
    // A listener on an element that has left the document goes with the element: it is not held.
    const held = ([, l]) => { const t = l.target.deref(); return !!t && (!(t instanceof Node) || t === document || t.isConnected); };
    window.__census = () => ({
        ids: [...live.entries()].filter(held).map(([id]) => id),
        listeners: [...live.entries()].filter(held).map(([id, l]) => [id, l.type, l.where]),
        observers: Object.fromEntries(Object.entries(observers).map(([name, set]) => [name, set.size])),
    });
});
const page = await context.newPage();
await page.goto(base + route, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const loaded = await page.evaluate(() => window.__census());
const elements = await page.evaluate(() => document.querySelectorAll('*').length);
// Leave by a client-side navigation, as a click on a link does.
await page.evaluate((to) => { history.pushState({}, '', to); window.dispatchEvent(new PopStateEvent('popstate')); }, away);
await page.waitForFunction((to) => location.pathname === to, away);
await page.waitForTimeout(800);
const left = await page.evaluate(() => window.__census());
await browser.close();

const tally = (rows, key) => {
    const out = new Map();
    for (const row of rows) out.set(row[key], (out.get(row[key]) ?? 0) + 1);
    return [...out.entries()].sort((a, b) => b[1] - a[1]);
};
const list = (title, rows) => {
    console.log(title);
    for (const [name, n] of rows.slice(0, TOP)) console.log(`  ${String(n).padStart(6)}  ${name}`);
};
console.log(`${route}: ${elements} elements, ${loaded.listeners.length} listeners registered once loaded`);
list('by event:', tally(loaded.listeners, 1));
list('by what they are on:', tally(loaded.listeners, 2));
list('by event and target:', tally(loaded.listeners.map((l) => [0, 0, 0, `${l[1]} on ${l[2]}`]), 3));
console.log('observers observing:', JSON.stringify(loaded.observers));
const before = new Set(loaded.ids);
const kept = left.listeners.filter((l) => before.has(l[0]));
console.log(`\nafter leaving for ${away}: ${left.listeners.length} listeners registered, ${kept.length} of them from ${route}`);
list(`left from ${route}, by event and target:`, tally(kept.map((l) => [0, 0, 0, `${l[1]} on ${l[2]}`]), 3));
console.log('observers observing:', JSON.stringify(left.observers));
