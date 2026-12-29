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

import { applyColSize, type AnyColumn, type GridContext } from './grid-context';

/** Compare resolved columns except for the properties drawn elsewhere. */
export function sameColumnsExcept(prev: AnyColumn[], next: AnyColumn[], ignore: string[]): boolean {
    if (prev === next) return true;
    if (prev.length !== next.length) return false;
    return next.every((b, i) => {
        const a = prev[i];
        const keys = Object.keys(b) as (keyof AnyColumn)[];
        return keys.length === Object.keys(a).length &&
            keys.every(key => Object.is(a[key], b[key]) || ignore.includes(key));
    });
}

/** Update only changed columns. Compare with the last paint, since several
 * columns may change between frames. Exclude grids nested in a detail row. */
export function applyWidths(root: HTMLElement, prev: AnyColumn[], cols: AnyColumn[]): void {
    cols.forEach((col, i) => {
        const old = prev[i];
        if (!col.visible || (old.width === col.width && old.flex === col.flex && old.minWidth === col.minWidth)) return;
        for (const el of root.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(col.field)}"]`)) {
            if (el.style.minWidth && el.closest('.pdx-dg-root') === root) applyColSize(el, col);
        }
    });
}

/** When the grid scrolls, every flex track is already at its minimum. Compute
 * each inset once for the whole column, including cells rendered later. */
export function pinColumns(root: HTMLElement, cols: AnyColumn[]): void {
    const pins = cols.filter(c => c.visible && c.frozen);
    if (!pins.length) return;
    if (root.matches(':dir(rtl)')) pins.reverse();
    for (const side of ['left', 'right']) {
        let offset = 0;
        for (const col of pins) {
            if (col.frozen !== side) continue;
            root.style.setProperty('--dg-pin-' + col.field, offset + 'px');
            offset += col.flex ? col.minWidth : Math.max(col.minWidth, col.width);
        }
        pins.reverse();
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
    // scrollWidth rounds to integers and can miss the fraction that triggers an
    // ellipsis. Share a range across plain headers. A flex track needs its floor
    // before a later shrink, a fixed track only when the text already overflows.
    let range: Range | undefined;
    for (const col of grid.columns.peek()) {
        if (!col.visible) continue;
        const sel = `[data-field="${CSS.escape(col.field)}"]`;
        let need = 0;
        const th = header.querySelector<HTMLElement>(`[role="columnheader"]${sel}`);
        const label = th?.querySelector<HTMLElement>('.pdx-dg-th-label');
        if (th && label) {
            if (label.childElementCount === 0) {
                range ??= header.ownerDocument.createRange();
                range.selectNodeContents(label);
                const extra = range.getBoundingClientRect().width - label.getBoundingClientRect().width;
                if (col.flex || extra > 0) need = Math.ceil(th.getBoundingClientRect().width + extra);
            } else {
                const over = overflow(label);
                if (over > 0.5) need = th.getBoundingClientRect().width + over;
            }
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
        // A star has a zero basis. Long text must not turn it into a content track.
        const limit = WHOLE_VALUE_TYPES.has(col.type) || col.def.width === 'content' ? col.maxWidth : col.width;
        need = Math.min(col.maxWidth, Math.max(need, Math.min(cellNeed, limit)));
        if (need > col.minWidth + 0.5) grid.fitMinWidth(col.field, need);
    }
}
