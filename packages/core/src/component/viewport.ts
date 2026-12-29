// Centralized Viewport & Screen Signals — one listener, many readers.
// Components read these signals instead of creating their own resize/matchMedia listeners.

import { signal, computed, unowned } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';
import { reducedMotion, screenQuery } from '../browser/media-query';
import { viewportSize } from './viewport-size';

const isBrowser = typeof window !== 'undefined';

// ─── Viewport Signals (resize + scroll) ───────────────────────────

/** The viewport's size and scroll, each a signal: what {@link viewport} holds. */
export interface ViewportSignals {
    width: ReadonlySignal<number>;
    height: ReadonlySignal<number>;
    scrollY: ReadonlySignal<number>;
    scrollX: ReadonlySignal<number>;
}

// A layout that only needs the size never subscribes to scroll.
type Scroll = Pick<ViewportSignals, 'scrollX' | 'scrollY'>;
let scroll: Scroll | undefined;

function scrollSignals(): Scroll {
    if (scroll) return scroll;
    const scrollY = signal(isBrowser ? window.scrollY : 0);
    const scrollX = signal(isBrowser ? window.scrollX : 0);
    if (isBrowser) {
        window.addEventListener('scroll', () => {
            scrollY.set(window.scrollY);
            scrollX.set(window.scrollX);
        }, { passive: true });
    }
    return (scroll = unowned(() => ({
        scrollY: computed(() => scrollY()),
        scrollX: computed(() => scrollX()),
    })));
}

/** Centralized viewport signals. One resize listener, many readers; set up on the first read. */
export const viewport: Readonly<ViewportSignals> = {
    get width() { return viewportSize().width; },
    get height() { return viewportSize().height; },
    get scrollY() { return scrollSignals().scrollY; },
    get scrollX() { return scrollSignals().scrollX; },
};

// ─── Screen Signals (media queries) ──────────────────────────────

/** Centralized screen/device signals. One matchMedia listener per query, set up on its first read. */
export const screen = {
    /** Portrait orientation. */
    get isPortrait() { return screenQuery('(orientation: portrait)'); },
    /** Landscape orientation. */
    get isLandscape() { return screenQuery('(orientation: landscape)'); },
    /** User prefers reduced motion. */
    get prefersReducedMotion() { return reducedMotion(); },
    /** User prefers dark color scheme. */
    get prefersDark() { return screenQuery('(prefers-color-scheme: dark)'); },
    /** Touch-primary input device. */
    get isTouch() { return screenQuery('(pointer: coarse)'); },
    /** High contrast mode. */
    get prefersContrast() { return screenQuery('(prefers-contrast: more)'); },
    /** Device pixel ratio ≥ 2 (retina). */
    get isHighDpi() { return screenQuery('(min-resolution: 2dppx)'); },
} as const;

// ─── Adaptive Feature Flags ──────────────────────────────────────

/**
 * Define adaptive feature flags based on viewport/screen conditions.
 * Each flag is a computed signal. The system also writes active flags
 * as a `pdx-adaptive` attribute on `<html>` for CSS targeting.
 *
 * @param flags - Record of flag name → condition function
 * @returns Record of flag name → ReadonlySignal<boolean>
 *
 * Usage:
 *   const features = adaptive({
 *     compactNav: () => viewport.width() < 768,
 *     touchOptimized: () => screen.isTouch(),
 *   });
 *   // <html pdx-adaptive="compactNav touchOptimized">
 */
export function adaptive(
    flags: Record<string, () => boolean>
): Record<string, ReadonlySignal<boolean>> {
    const result: Record<string, ReadonlySignal<boolean>> = {};
    const computedFlags: { name: string; sig: ReadonlySignal<boolean> }[] = [];

    for (const [name, conditionFn] of Object.entries(flags)) {
        const sig = computed(conditionFn);
        result[name] = sig;
        computedFlags.push({ name, sig });
    }

    // Sync active flags to <html> attribute for CSS targeting
    if (isBrowser) {
        const el = document.documentElement;
        // Use a single effect that reads all flags
        computed(() => {
            const active = computedFlags
                .filter(f => f.sig())
                .map(f => f.name)
                .join(' ');
            el.setAttribute('pdx-adaptive', active);
            return active;
        });
        // Force initial evaluation
        const initial = computedFlags.filter(f => f.sig()).map(f => f.name).join(' ');
        el.setAttribute('pdx-adaptive', initial);
    }

    return result;
}
