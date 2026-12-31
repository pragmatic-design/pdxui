// A selection in a list, followed by the list.
//
// `row.id === selected` on a row's element is a fact about two rows at a time: the one the selection
// leaves and the one it reaches. Read through a keyed selector's `is()`, each row still held an effect
// for it and a signal of its own — 1,000 of each in a list of 1,000 rows, 640 of the bytes a
// js-framework-benchmark row added to the heap (bench-retainers.mjs) — to be told about a change that
// is not its own 998 times out of 1,000.
//
// Where the compiler sees that a binding's value follows from that comparison alone, it writes the
// binding as a SITE — a function of the element and of whether the row is selected, declared once for
// the list — and the row calls `selectRow` with it, its key and what the key is compared with, read as
// the row is built and outside any tracking: the element is written, and carries the site. The list follows the
// signal with one effect of its own (`rowSelections`): on a change it finds the rows of the two keys
// and writes the sites their elements carry. A row holds nothing reactive for it.

import { effect, untracked } from '../reactivity/signal';
import type { MappedItem } from './list';

/** What a row's element shows of the selection: called when the row is built, and when it changes for the row. */
export type SelectionSite = (el: Element, on: boolean) => void;

/** The property an element carries its sites under: one function, or an array when it has more. */
const SITE = '__pdx_sel';

type Carrying = Element & { [SITE]?: SelectionSite | SelectionSite[] };

/**
 * In a row keyed `key`: `el` shows whether `source` is that key. Written now, by `site`, and again by
 * the row's list when the selection reaches or leaves the row ({@link rowSelections}). The read of
 * `source` subscribes nothing, wherever the row is built.
 *
 * `idle`: the compiler knows the site does nothing to a row just built that is not selected — it adds
 * classes the markup does not have — so it is written only for the selected row. A list of 1,000 rows
 * otherwise asked each for its class list to remove a class none of them had.
 */
export function selectRow(el: Element, site: SelectionSite, key: unknown, source: () => unknown, idle?: boolean): void {
    const carrying = el as Carrying;
    const had = carrying[SITE];
    carrying[SITE] = had === undefined ? site : typeof had === 'function' ? [had, site] : [...had, site];
    const on = key === untracked(source);
    if (on || !idle) site(el, on);
}

/** What a list's rows compare their key with, and the sites they carry for it. */
export type RowSelection = [source: () => unknown, ...sites: SelectionSite[]];

/**
 * The option of a list whose rows carry selection sites: the list follows each source with one effect,
 * and on a change writes the sites of the row it left and of the row it reached. The rows are found by
 * their key among the list's own — no row registers itself, so none has anything to let go of when it
 * is removed — and the effect belongs to the scope the list is rendered in, and ends with it. Only this
 * list's sites are written: an element inside a row may carry another list's.
 */
export function rowSelections(selections: RowSelection[]): (rows: () => readonly MappedItem<unknown>[]) => void {
    return (rows) => {
        for (const [source, ...sites] of selections) {
            let current = untracked(source);
            effect(() => {
                const next = source();
                if (next === current) return;
                const previous = current;
                current = next;
                // Untracked: what a site reads as it writes is not what the list follows.
                untracked(() => {
                    let pending = 2;
                    for (const row of rows()) {
                        const on = row.key === next;
                        if (!on && row.key !== previous) continue;
                        for (const node of row.nodes) if (node.nodeType === 1) write(node as Carrying, sites, on);
                        if (--pending === 0) return;
                    }
                });
            });
        }
    };
}

/** Write the sites of `sites` that `el` and the elements below it carry. */
function write(el: Carrying, sites: readonly SelectionSite[], on: boolean): void {
    const carried = el[SITE];
    if (typeof carried === 'function') { if (sites.includes(carried)) carried(el, on); }
    else if (carried) for (const site of carried) if (sites.includes(site)) site(el, on);
    for (let child = el.firstElementChild; child; child = child.nextElementSibling) write(child, sites, on);
}
