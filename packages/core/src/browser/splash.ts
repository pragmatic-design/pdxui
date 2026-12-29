// The start-up splash: when it leaves, and how.
//
// The splash itself is HTML — the compiler writes it into `index.html` (`pdx({ splash })`), so it is
// painted before any JavaScript has run. This module is the other half: it takes it away once the
// app is READY, not once it has merely mounted. Ready is every condition handed to `splashReady()`
// settled and the document parsed; the router hands it the first page it shows, and an app can add
// its own (its first data, say).
//
// Leaving is one fade, 200 ms, and a removal on `transitionend` or on a timeout past the fade,
// whichever comes first — or a removal at once when the computed transition is none, which is what
// `prefers-reduced-motion: reduce` gives it, or when the document is hidden and runs no frame. Until then
// `<body aria-busy="true">` says the page is being built, and the splash is `aria-hidden`.

/** The id the compiler gives the splash element. */
export const SPLASH_ID = 'pdx-splash';

/** The class that starts the fade. The compiler's inline style defines what it does. */
export const SPLASH_LEAVING_CLASS = 'pdx-splash-leaving';

const pending = new Set<Promise<unknown>>();
let loaded = false;
let leaving = false;

function splashElement(): HTMLElement | null {
    return typeof document === 'undefined' ? null : document.getElementById(SPLASH_ID);
}

/** Whether the start-up splash is on screen and not yet leaving: the app's first frames are its. */
export function isSplashUp(): boolean {
    return !leaving && splashElement() !== null;
}

/**
 * Hold the splash until `condition` settles.
 *
 * Settled either way: a condition that fails is the app's to report, on its own screen — a splash
 * that never leaves reports nothing. A condition handed over once the splash has gone is ignored.
 */
export function splashReady(condition: PromiseLike<unknown>): void {
    if (leaving || typeof document === 'undefined') return;
    const held = Promise.resolve(condition);
    pending.add(held);
    const settle = () => { pending.delete(held); maybeLeave(); };
    held.then(settle, settle);
}

function maybeLeave(): void {
    if (leaving || !loaded || pending.size > 0) return;
    leaving = true;
    const el = splashElement();
    if (!el) return;
    if (!('keepBusy' in el.dataset)) document.body.removeAttribute('aria-busy');
    // A hidden document (a tab opened in the background) runs no frame: the fade would never start,
    // and the splash would stay opaque over the page, taking every click. Nobody sees a fade there.
    if (document.hidden) el.remove();
    else requestAnimationFrame(() => fadeOut(el));
}

/** The longest of a computed `transition-duration` list, in ms: `0.2s`, `200ms`, `1e-05s, 0s`. */
function durationMs(value: string): number {
    let longest = 0;
    for (const part of value.split(',')) {
        const n = parseFloat(part) || 0;
        longest = Math.max(longest, part.trim().endsWith('ms') ? n : n * 1000);
    }
    return longest;
}

/** The fade, or at once when there is no transition to wait for. */
function fadeOut(el: HTMLElement): void {
    el.classList.add(SPLASH_LEAVING_CLASS);
    // Zero duration and sub-millisecond transitions (including older design
    // sheets under reduced motion) need no wait for transitionend.
    const cs = getComputedStyle(el);
    const duration = durationMs(cs.transitionDuration);
    if (cs.transitionProperty === 'none' || duration < 1) { el.remove(); return; }
    const finish = (event?: Event) => {
        if (event && event.target !== el) return;
        clearTimeout(timer);
        el.removeEventListener('transitionend', finish);
        el.remove();
    };
    el.addEventListener('transitionend', finish);
    // And on a timeout beside it, as the router's outlet does: a `transitionend` that never comes — the
    // tab hidden mid-fade, a transition cancelled by a style change — must not leave the splash up.
    const timer = setTimeout(finish, duration + 100);
}

let started = false;

/**
 * Wait for the document, then take the splash down once every condition has settled. Run by the boot
 * module `boot/splash.ts`, which the `pdx()` plugin imports into the entry of an app whose `index.html`
 * has the splash, and which the IIFE build and `@pdxui/framework` import (#1246). Nothing in this
 * module runs it at load: an app without a splash adds no listener.
 *
 * «Loaded» is DOMContentLoaded, not `load`: what it stands for is that the entry's modules have run
 * and handed their conditions over, and module scripts run before DOMContentLoaded. `load` also
 * waits for every image, font and preload — measured on the showcase, it held the splash ~300 ms
 * past the page.
 */
export function startSplash(): void {
    if (started || typeof document === 'undefined') return;
    started = true;
    const ready = () => { loaded = true; maybeLeave(); };
    const onLoad = () => {
        // Count from navigation start, keeping the gate open to work registered during this interval.
        const min = Number(splashElement()?.dataset.minDuration);
        const wait = min - performance.now();
        if (wait > 0 && !document.hidden) setTimeout(ready, wait);
        else ready();
    };
    // Interactive spans both sides of DOMContentLoaded. A later module may still be downloading,
    // or an unrelated image may be holding up load after all modules have already run.
    const state = document.readyState;
    if (state === 'loading' || (state === 'interactive' &&
        !(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.domContentLoadedEventStart)) {
        document.addEventListener('DOMContentLoaded', onLoad, { once: true });
    } else setTimeout(onLoad, 0);
}
