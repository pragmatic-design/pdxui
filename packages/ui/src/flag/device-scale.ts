// The screen's device pixels per CSS pixel, as a signal every pdx-flag reads: a flag sizes its width
// in device pixels, so that its stripes are whole and equal. A browser zoom or a move to another screen
// changes the scale, and the flags are sized again.

import { signal, type Signal } from '@pdxui/core';

let scale: Signal<number> | undefined;

/** The current scale, `window.devicePixelRatio`; 1 where there is no window (a page rendered on a server). */
function current(): number {
    return typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
}

/** Listens for the next change of scale, once, then for the one after: a media query names one scale. */
function listen(s: Signal<number>): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    window.matchMedia(`(resolution: ${s()}dppx)`).addEventListener('change', () => {
        s.set(current());
        listen(s);
    }, { once: true });
}

/** The scale as a signal, made, with its one listener, the first time a flag asks: loading this module does nothing. */
export function deviceScale(): Signal<number> {
    if (!scale) {
        scale = signal(current());
        listen(scale);
    }
    return scale;
}

/**
 * The width of a flag `height` CSS pixels tall, in CSS pixels: four thirds of the height, rounded to a
 * whole number of device pixels that three divides, so that each of three vertical stripes is as wide
 * as the others and whole (64px at a scale of 1 would be 21, 22 and 21; it is 63, three of 21).
 */
export function flagWidth(height: number, scale: number): number {
    return (Math.max(1, Math.round((height * 4 / 3) * scale / 3)) * 3) / scale;
}
