import { gridBox, leadingCells, trackCell, type GridContext } from './grid-context';

/** A short preview of the visible tracks. No row identity, snippets, formatters or cell navigation. */
export function drawLoading(gc: GridContext, el: HTMLElement, pending: boolean, virtualHeight: number) {
    const grid = gc.grid!;
    el.replaceChildren();
    if (!pending) {
        delete el.dataset.loading;
        return;
    }
    if (grid.rows.peek().length) {
        el.dataset.loading = 'refresh';
        return;
    }
    el.dataset.loading = 'skeleton';
    const row = gridBox('row');
    if (virtualHeight) row.style.height = virtualHeight + 'px';
    leadingCells(gc, row, undefined, true);
    for (const col of grid.columns.peek()) {
        if (col.visible) row.appendChild(trackCell(col, undefined, true));
    }
    const count = Math.min(6, grid.source.pageSize?.() || 6);
    for (let i = 1; i < count; i++) el.appendChild(row.cloneNode(true));
    el.appendChild(row);
}
