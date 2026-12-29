// Responsive binding — signal that updates based on viewport breakpoints.
// Uses matchMedia listeners for efficient viewport tracking.

import { computed } from '../reactivity/signal';
import { useMediaQuery } from '../browser/media-query';
import type { ReadonlySignal } from '../utils/types';

/** Breakpoint keys matching PDX design tokens. */
export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/** Map of breakpoint → value. */
export type BreakpointMap<T> = Partial<Record<Breakpoint, T>>;

/** Default breakpoints aligned with Pragmatic Design CSS tokens. */
const defaultQueries: Record<Breakpoint, string> = {
    sm:   '(min-width: 640px)',
    md:   '(min-width: 768px)',
    lg:   '(min-width: 1024px)',
    xl:   '(min-width: 1280px)',
    '2xl': '(min-width: 1536px)',
};

/** Resolution order: largest first, so highest matching breakpoint wins. */
const bpOrder: Breakpoint[] = ['2xl', 'xl', 'lg', 'md', 'sm'];

/**
 * Creates a responsive signal that updates when viewport breakpoints change.
 *
 * Usage:
 *   const cols = responsive({ sm: 1, md: 2, lg: 3, xl: 4 });
 *   html`<app-grid :cols=${cols}>...</app-grid>`
 *
 * @param map - Breakpoint → value mapping
 * @param base - Fallback value when no breakpoint matches (below smallest defined)
 * @returns ReadonlySignal that updates on viewport changes
 */
export function responsive<T>(map: BreakpointMap<T>, base?: T): ReadonlySignal<T> {
    // Filter and sort entries: largest breakpoint first
    const entries = bpOrder
        .filter(bp => bp in map)
        .map(bp => ({ bp, matches: useMediaQuery(defaultQueries[bp]), value: map[bp] as T }));

    if (entries.length === 0) {
        throw new Error('responsive() requires at least one breakpoint');
    }

    // Fallback: explicit base, or the smallest breakpoint's value
    const fallback = base ?? entries[entries.length - 1].value;

    // Each query is shared. Only read down to the first match, so an active
    // desktop layout need not react to changes in the smaller breakpoints.
    return computed(() => {
        for (const { matches, value } of entries) {
            if (matches()) return value;
        }
        return fallback;
    });
}
