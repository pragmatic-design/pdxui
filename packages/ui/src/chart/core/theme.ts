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
    // Resolve light-dark(), currentColor and other contextual colours in one style pass.
    // Interleaving a DOM insertion and a computed style read for every token forces
    // repeated recalculation across the page, particularly in a gallery of charts.
    const style = getComputedStyle(el);
    const raw = (key: string) => style.getPropertyValue(key).trim();
    const keys = [...PALETTE_TOKENS, ...SEMANTIC.map(name => '--pdx-color-' + name),
        '--pdx-color-text', '--pdx-color-muted', '--pdx-color-border', '--pdx-color-surface',
        '--pdx-color-inset', '--pdx-color-focus'];
    const colors: Record<string, string> = {};
    const probes = new Map<string, HTMLElement>();
    for (const key of keys) {
        const color = raw(key);
        if (!color || color === 'undefined') continue;
        colors[key] = color;
        if (/^(#|rgb)/.test(color)) continue;
        const probe = document.createElement('span');
        probe.style.color = color;
        probes.set(key, probe);
    }
    const fontFamily = raw('--pdx-font-sans') || 'system-ui, sans-serif';
    const fontSize = parseFloat(raw('--pdx-text-sm')) || 13;
    if (probes.size) {
        const batch = document.createElement('div');
        batch.hidden = true;
        batch.append(...probes.values());
        el.appendChild(batch);
        try {
            for (const [key, probe] of probes) {
                colors[key] = getComputedStyle(probe).color || colors[key];
            }
        } finally {
            batch.remove();
        }
    }

    const palette = PALETTE_TOKENS.map(key => colors[key]).filter(Boolean);
    const semantic: Record<string, string> = {};
    for (const name of SEMANTIC) {
        const color = colors['--pdx-color-' + name];
        if (color) semantic[name] = color;
    }
    return {
        palette: palette.length >= 3 ? palette : FALLBACK_PALETTE,
        semantic,
        textColor: colors['--pdx-color-text'] || '#333',
        mutedColor: colors['--pdx-color-muted'] || '#999',
        gridColor: colors['--pdx-color-border'] || '#e0e0e0',
        bgColor: colors['--pdx-color-surface'] || '#fff',
        insetColor: colors['--pdx-color-inset'] || '',
        focusColor: colors['--pdx-color-focus'] || '',
        fontFamily,
        fontSize,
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
