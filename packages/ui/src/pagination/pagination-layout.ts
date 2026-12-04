// pdx-pagination's `layout` (#1615): the parts a pager draws, in what order, split by one `|` into a
// start and an end group. What the names mean is the component's; this module reads the string and
// places the elements.

import { DEV } from '@pdxui/core';

/** The names `layout` takes. `total` and `range` are the same text: the prop's name and the part's. */
export const LAYOUT_TOKENS: ReadonlySet<string> = new Set([
    'total', 'range', 'first', 'prev', 'pages', 'next', 'last', 'position', 'size',
]);

/** A parsed `layout`: the parts before its `|`, and after it (null when there is none). */
export type PagerLayout = { start: string[]; end: string[] | null };

/**
 * The parts `raw` names, before and after its `|`; null when it is unset. An unknown name, or a second
 * `|`, is dropped with one dev warning each, remembered in `warned` so a rebuild per page does not
 * repeat it.
 */
export function parseLayout(raw: string, warned: Set<string>): PagerLayout | null {
    if (!raw.trim()) return null;
    const [left, right, ...extra] = raw.split('|');
    if (DEV && extra.length && !warned.has('|')) {
        warned.add('|');
        console.warn(`[pdx] <pdx-pagination> layout="${raw}" has more than one "|": the parts after the second are not drawn.`);
    }
    const names = (part: string): string[] => part.split(/\s+/).filter((name) => {
        if (!name) return false;
        if (LAYOUT_TOKENS.has(name)) return true;
        if (DEV && !warned.has(name)) {
            warned.add(name);
            console.warn(`[pdx] <pdx-pagination> layout names "${name}", which is not a part: it draws nothing. The parts are ${[...LAYOUT_TOKENS].join(', ')}.`);
        }
        return false;
    });
    return { start: names(left), end: right === undefined ? null : names(right) };
}

/**
 * Put `nodes` in `container`, in order, without taking `keep` out when it is already there: a
 * pdx-select taken out and put back is set up again, and would lose its focus and its open list. The
 * nodes before it go in before it, the rest after.
 */
export function placeParts(container: Element, nodes: Node[], keep: Node | null): void {
    const at = keep ? nodes.indexOf(keep) : -1;
    if (at >= 0 && keep!.parentNode === container) {
        for (const node of nodes.slice(0, at)) container.insertBefore(node, keep);
        for (const node of nodes.slice(at + 1)) container.appendChild(node);
        return;
    }
    for (const node of nodes) container.appendChild(node);
}
