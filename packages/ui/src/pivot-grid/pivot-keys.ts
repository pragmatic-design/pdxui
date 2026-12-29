import { writeClipboard, type PivotView, type PivotRange, type PivotSlice } from '@pdxui/core';
import { gridMove } from '../shared/grid-move';
import { clipboardTable } from '../shared/clipboard-table';

export type Point = { row: number; column: number };
export type Selection = { anchor: Point; focus: Point };

export function bounds({ anchor: a, focus: b }: Selection) {
    return { top: Math.min(a.row, b.row), bottom: Math.max(a.row, b.row),
        start: Math.min(a.column, b.column), end: Math.max(a.column, b.column) };
}

export async function copyPivot(view: PivotView | ((range: PivotRange) => Promise<PivotSlice>), selection: Selection, format: Intl.NumberFormat) {
    const { top, bottom, start, end } = bounds(selection);
    const range = { rowStart: top - 1, rowCount: bottom - top + 1,
        columnStart: start - 1, columnCount: end - start + 1 };
    const slice = typeof view === 'function' ? await view(range) : view.slice(range);
    if (bottom > slice.rowCount) slice.rows.push(slice.totals);
    const display = (value: unknown) => typeof value === 'number' ? format.format(value) : '';
    const columns = slice.columns.filter(c => c.index > start && c.index <= end + 1)
        .map(c => ({ field: c.field, format: display }));
    const { text, html } = clipboardTable(slice.rows, columns, false);
    await writeClipboard(text, html);
    return { rows: slice.rows.length, columns: columns.length };
}

/** Scroll before moving focus. The destination may be outside both rendered windows. */
export function pivotMove(event: KeyboardEvent, box: HTMLElement, from: Point, last: Point, edge: (index: number) => number, fixed: number) {
    const rtl = getComputedStyle(box).direction === 'rtl';
    const result = gridMove(event, from.row, from.column, last.row, () => last.column, from.column, rtl);
    if (!result) return null;
    event.preventDefault();
    const [row, col] = result;
    const column = Math.max(0, Math.min(last.column, col));
    const offset = (current: number, index: number, size: number, space: number) =>
        Math.max(0, Math.min((index - 1) * size, Math.max(current, index * size - space)));
    if (row === 0) box.scrollTop = 0;
    else if (row === last.row) box.scrollTop = box.scrollHeight;
    else box.scrollTop = offset(box.scrollTop, row, 44, box.clientHeight - 88);
    if (column > fixed || (row === 0 && !column && (event.ctrlKey || event.metaKey))) {
        const left = column ? Math.min(edge(column - 1) - edge(fixed), Math.max(Math.abs(box.scrollLeft), edge(column) - box.clientWidth + 152)) : 0;
        box.scrollLeft = (rtl ? -1 : 1) * left;
    }
    return { row, column };
}
