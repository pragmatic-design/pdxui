// Chart theme — reads design tokens from CSS custom properties.
// Automatically adapts to pdx-theme and pdx-scheme changes.

import type { ChartTheme } from './types';

/** Default fallback palette (used when CSS vars unavailable). */
const FALLBACK_PALETTE = [
    '#5470c6', '#91cc75', '#fac858', '#ee6666',
    '#73c0de', '#3ba272', '#fc8452', '#9a60b4',
    '#ea7ccc', '#48b8d0',
];

/** Read a CSS custom property value, with fallback. */
function readVar(el: Element, name: string, fallback: string): string {
    return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

/** Resolve a CSS color to a canvas-compatible rgb/hex string.
 *  Handles oklch(), light-dark(), var() etc. by letting the browser resolve it. */
function resolveColor(el: Element, cssColor: string): string {
    if (!cssColor || cssColor === 'undefined') return '';
    // Already a simple color
    if (cssColor.startsWith('#') || cssColor.startsWith('rgb')) return cssColor;

    // Use a temp element to force browser resolution
    const tmp = document.createElement('div');
    tmp.style.color = cssColor;
    (el as HTMLElement).appendChild(tmp);
    const resolved = getComputedStyle(tmp).color;
    tmp.remove();
    return resolved || cssColor;
}

/** Read a CSS custom property and resolve to canvas-compatible color. */
function readColor(el: Element, name: string, fallback: string): string {
    const raw = readVar(el, name, '');
    if (!raw) return fallback;
    return resolveColor(el, raw) || fallback;
}

/** The semantic colours a series may ask for by name (`color: 'danger'`). */
const SEMANTIC = ['primary', 'accent', 'info', 'success', 'warning', 'danger'] as const;

/** The chart palette's tokens, by name: what a grep for one finds. */
const PALETTE_TOKENS = [
    '--pdx-chart-1', '--pdx-chart-2', '--pdx-chart-3', '--pdx-chart-4',
    '--pdx-chart-5', '--pdx-chart-6', '--pdx-chart-7', '--pdx-chart-8',
] as const;

/** Raw CSS for the batch to resolve on the canvas itself, with the same palette guard as resolveTheme. */
export function sparklineInk(el: Element, color: string): string {
    if (color) return color.startsWith('--') ? readVar(el, color, FALLBACK_PALETTE[0]) : color;
    const style = getComputedStyle(el);
    let first = '';
    let count = 0;
    for (const token of PALETTE_TOKENS) {
        const raw = style.getPropertyValue(token).trim();
        if (!raw) continue;
        first ||= raw;
        if (++count === 3) return first;
    }
    return FALLBACK_PALETTE[0];
}

/**
 * Build chart theme from the nearest styled element's CSS tokens.
 *
 * The series palette is the categorical `--pdx-chart-n` (#1520), not the semantic colours it was
 * (primary, info, success, warning, danger): a series of sales regions is not an error or a success,
 * and the primary, dark in both schemes for its white label, read at 1.66:1 on a dark card.
 */
export function resolveTheme(el: Element): ChartTheme {
    const palette: string[] = [];
    for (const token of PALETTE_TOKENS) {
        const c = readColor(el, token, '');
        if (c) palette.push(c);
    }

    const semantic: Record<string, string> = {};
    for (const name of SEMANTIC) {
        const c = readColor(el, `--pdx-color-${name}`, '');
        if (c) semantic[name] = c;
    }

    const finalPalette = palette.length >= 3 ? palette : FALLBACK_PALETTE;

    return {
        palette: finalPalette,
        semantic,
        textColor: readColor(el, '--pdx-color-text', '#333'),
        mutedColor: readColor(el, '--pdx-color-muted', '#999'),
        gridColor: readColor(el, '--pdx-color-border', '#e0e0e0'),
        bgColor: readColor(el, '--pdx-color-surface', '#fff'),
        insetColor: readColor(el, '--pdx-color-inset', ''),
        focusColor: readColor(el, '--pdx-color-focus', ''),
        fontFamily: readVar(el, '--pdx-font-sans', 'system-ui, sans-serif'),
        fontSize: parseFloat(readVar(el, '--pdx-text-sm', '13')) || 13,
    };
}

/**
 * The colour of the series at `index`: the one it asks for — a semantic name (`'danger'`) resolved to
 * the theme's, or any CSS colour as written — else the palette's entry, round again past the eighth.
 */
export function seriesColor(theme: ChartTheme, index: number, requested?: string): string {
    if (requested) return theme.semantic?.[requested] ?? requested;
    return theme.palette[index % theme.palette.length];
}
