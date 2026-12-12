/**
 * The focus colour of a generated theme, one value per scheme (#1912).
 *
 * WCAG 2.4.11 asks a focus indicator for 3:1 against what is next to it. A single colour for both
 * schemes fails one of them by construction: the shipped neutral ring was 2.18:1 on the dark page,
 * pragmatic-gold's 1.91:1 on the light one. So each scheme gets its own lightness, the least move
 * from the requested colour (darker on the light page, lighter on the dark one) that clears 3:1 on
 * every ground the indicator is drawn on: the page, a card, and an inset field on either.
 */
import type { OKLCH } from './types.js';
import { oklchCSS, wcagContrast, parseColorToken, resolveColorToken, compositeOver } from './color.js';

/** WCAG 2.4.11: a focus indicator against the colours adjacent to it. */
export const FOCUS_MIN_CONTRAST = 3;

/** The grounds of `scheme` a focus ring sits on, composited as the browser paints them. Null when one cannot be read. */
export function focusGrounds(tokens: Readonly<Record<string, string>>, scheme: 'light' | 'dark'): Record<string, OKLCH> | null {
    const canvas = parseColorToken(scheme === 'light' ? 'white' : 'oklch(0.2 0 0)', scheme)!;
    const bgTok = resolveColorToken(tokens, '--pdx-color-bg', scheme);
    const surfaceTok = resolveColorToken(tokens, '--pdx-color-surface', scheme);
    const insetTok = resolveColorToken(tokens, '--pdx-color-inset', scheme);
    if (!bgTok || !surfaceTok || !insetTok) return null;
    const bg = compositeOver(bgTok, canvas);
    const surface = compositeOver(surfaceTok, bg);
    return { bg, surface, 'inset on bg': compositeOver(insetTok, bg), 'inset on surface': compositeOver(insetTok, surface) };
}

function lowest(color: OKLCH, grounds: Record<string, OKLCH>): number {
    return Math.min(...Object.values(grounds).map((g) => wcagContrast(color, g)));
}

/** The lightness for `scheme`: `base.l` if it clears the minimum, else the nearest step that does. */
function lightnessFor(base: OKLCH, grounds: Record<string, OKLCH>, scheme: 'light' | 'dark'): number {
    const step = scheme === 'light' ? -0.01 : 0.01;
    let l = base.l;
    while (lowest({ ...base, l }, grounds) < FOCUS_MIN_CONTRAST && l > 0.05 && l < 0.97) {
        l = Math.round((l + step) * 100) / 100;
    }
    return l;
}

/**
 * `light-dark(…)` for `--pdx-color-focus`: `base`'s hue and chroma in both schemes, its lightness
 * moved only where that scheme needs it. `tokens` must already hold the theme's bg, surface and inset.
 */
export function focusColorFor(tokens: Readonly<Record<string, string>>, base: OKLCH): string {
    const light = focusGrounds(tokens, 'light');
    const dark = focusGrounds(tokens, 'dark');
    const lL = light ? lightnessFor(base, light, 'light') : base.l;
    const dL = dark ? lightnessFor(base, dark, 'dark') : base.l;
    return `light-dark(${oklchCSS(lL, base.c, base.h)}, ${oklchCSS(dL, base.c, base.h)})`;
}
