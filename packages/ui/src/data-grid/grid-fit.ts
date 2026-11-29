// Grid fit — an auto column's least width is what its content needs (#1493).
//
// A column's least width was its type's (70px for a sortable boolean), and the header's own chrome —
// the sort button, the funnel, the resize handle — is wider than that: on the editing page "Active"
// read "Act…" and a Salary cell "105.000,0…" while the Email column had width to spare. After a render
// the grid measures what is cut and raises the column's least width to what would show it whole. A
// header's label always counts; a cell counts up to the column's basis width, so a column of long text
// still shrinks and cuts rather than pushing the grid into a scroll. The core ignores it for a column
// the reader resized: one narrowed by hand may cut.

import type { GridContext } from './grid-context';

/** How far `text` overflows its box, and the width of `cell` it sits in. */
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
        need = Math.max(need, Math.min(cellNeed, col.width));
        if (need > col.minWidth + 0.5) grid.fitMinWidth(col.field, need);
    }
}
