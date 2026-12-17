// Grid fit — an auto column's least width is what its content needs (#1493).
//
// A column's least width was its type's (70px for a sortable boolean), and the header's own chrome —
// the sort button, the funnel, the resize handle — is wider than that: on the editing page "Active"
// read "Act…" and a Salary cell "105.000,0…" while the Email column had width to spare. After a render
// the grid measures what is cut and raises the column's least width to what would show it whole. A
// header's label always counts, and so does a number or a date cell (#1929); a text cell counts up to
// the column's basis width, so a column of long text still shrinks and cuts rather than pushing the
// grid into a scroll. The core ignores it for a column
// the reader resized: one narrowed by hand may cut.

import type { AnyColumn, GridContext } from './grid-context';

/**
 * Whether `next` differs from `prev` only in the columns' least widths: the same columns in the
 * same order, every other property the same. What the measure below produces, and the one change
 * the grid applies to the cells it has drawn instead of drawing them again: a second full render
 * right after the first paint took the rows a reader held out of the document.
 */
export function onlyLeastWidthsChanged(prev: AnyColumn[], next: AnyColumn[]): boolean {
    if (prev.length !== next.length) return false;
    let changed = false;
    for (let i = 0; i < next.length; i++) {
        const a = prev[i];
        const b = next[i];
        const keys = Object.keys(b) as (keyof AnyColumn)[];
        if (keys.length !== Object.keys(a).length) return false;
        for (const key of keys) {
            if (key === 'minWidth') changed ||= a.minWidth !== b.minWidth;
            else if (!Object.is(a[key], b[key])) return false;
        }
    }
    return changed;
}

/**
 * Whether two column lists draw the same body cells (#1957): every resolved key equal but the sort,
 * which only the header draws. A sort changes the columns at once and the rows when they arrive;
 * the body is drawn again for the rows, not for the caret.
 */
export function sameBodyColumns(prev: AnyColumn[], next: AnyColumn[]): boolean {
    if (prev === next) return true;
    if (prev.length !== next.length) return false;
    for (let i = 0; i < next.length; i++) {
        const a = prev[i];
        const b = next[i];
        const keys = Object.keys(b) as (keyof AnyColumn)[];
        if (keys.length !== Object.keys(a).length) return false;
        for (const key of keys) {
            if (key === 'sortDir' || key === 'sortIndex') continue;
            if (!Object.is(a[key], b[key])) return false;
        }
    }
    return true;
}

/**
 * Write each column's least width on the cells already drawn — its header, its row cells, its
 * summary cell: those `applyColSize` sized, which carry the column's `data-field` and a `min-width`.
 * `root` is the grid's `.pdx-dg-root`; a grid nested in a detail row is another root, left alone.
 */
export function applyLeastWidths(root: HTMLElement, cols: AnyColumn[]): void {
    for (const col of cols) {
        if (!col.visible) continue;
        const min = `${col.minWidth}px`;
        for (const el of root.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(col.field)}"]`)) {
            if (el.style.minWidth && el.closest('.pdx-dg-root') === root) el.style.minWidth = min;
        }
    }
}

/** The column types whose cells are shown whole, never cut (#1929). */
const WHOLE_VALUE_TYPES: ReadonlySet<string> = new Set(['number', 'currency', 'date']);

/** How far `text` overflows its box. */
function overflow(text: HTMLElement): number {
    return text.scrollWidth - text.clientWidth;
}

/** Measure the header and the body, and raise each auto column's least width to what it cuts. */
export function fitContentMins(gc: GridContext, header: HTMLElement, body: HTMLElement): void {
    const grid = gc.grid;
    if (!grid) return;
    for (const col of grid.columns.peek()) {
        if (!col.visible) continue;
        const sel = `[data-field="${CSS.escape(col.field)}"]`;
        let need = 0;
        const th = header.querySelector<HTMLElement>(`[role="columnheader"]${sel}`);
        const label = th?.querySelector<HTMLElement>('.pdx-dg-th-label');
        if (th && label) {
            const over = overflow(label);
            if (over > 0.5) need = th.getBoundingClientRect().width + over;
        }
        let cellNeed = 0;
        for (const text of body.querySelectorAll<HTMLElement>(`[role="gridcell"]${sel} .pdx-dg-td-text`)) {
            const over = overflow(text);
            if (over > 0.5) {
                const cell = text.closest<HTMLElement>('[role="gridcell"]')!;
                cellNeed = Math.max(cellNeed, cell.getBoundingClientRect().width + over);
            }
        }
        // A number or a date is never cut (#1929): a cut amount is a wrong amount, where a cut name can
        // still be read on hover. Its column grows to its widest value, past the width it declares; a
        // text column's cells count up to that width, and the rest is cut with the ellipsis.
        need = Math.max(need, WHOLE_VALUE_TYPES.has(col.type) ? cellNeed : Math.min(cellNeed, col.width));
        if (need > col.minWidth + 0.5) grid.fitMinWidth(col.field, need);
    }
}
