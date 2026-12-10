// Rows pinned to the top and bottom of the grid (#1707): a totals row the app computes, a "current
// user" row, a template row. Each set is a row group of its own, a sibling of the body inside the
// scroll area, kept in view while the body scrolls (sticky), and outside the virtualised body.
//
// They are the app's rows, not the source's: no sort, filter, paging, selection or change set
// reaches them, and the body's listeners (grid-delegate.ts) are not bound on them, so a click or a
// checkbox does nothing there. With `pinned-editable` (#1809) a cell opens the body's editor, and
// the commit writes to the row object and emits `pdx-pinned-edit` (grid-edit.ts). They share the body's columns: the same
// cells, widths, frozen columns, `cell` snippet and `cellClass`, and the leading cells of an
// expandable or selectable grid, empty, so the columns line up.

import type { GridContext, AnyColumn } from './grid-context';
import { applyColSize } from './grid-context';
import { getFieldValue } from '@pdxui/core';
import { renderCellNode } from './grid-cell';
import { i18nMark } from './grid-chrome-strings';
import { appendCellEditor, commitOnPointerOutside, isEditableColumn, startPinnedEdit } from './grid-edit';

export type PinnedPlace = 'top' | 'bottom';

/** The section for `rows`, or null when there are none. */
export function buildPinnedSection(
    gc: GridContext,
    rows: readonly Record<string, unknown>[] | null | undefined,
    cols: AnyColumn[],
    place: PinnedPlace,
): HTMLElement | null {
    if (!rows || rows.length === 0) return null;
    const section = document.createElement('div');
    section.className = `pdx-dg-pinned pdx-dg-pinned-${place}`;
    section.dataset.part = `pinned-${place}`;
    section.setAttribute('role', 'rowgroup');
    i18nMark(section, place === 'top' ? 'pinned.top' : 'pinned.bottom', 'label');

    const visibleCols = cols.filter(c => c.visible);
    const idField = gc.getIdField();
    rows.forEach((row, i) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'pdx-dg-row pdx-dg-row-pinned';
        rowEl.dataset.part = 'pinned-row';
        const rowClass = gc.getRowClass?.(row, i);
        if (rowClass) rowEl.classList.add(...rowClass.split(' ').filter(Boolean));
        rowEl.setAttribute('role', 'row');
        rowEl.setAttribute('data-pinned-index', String(i));
        // Its id, from `id-field` as a body row's, under a name of its own: a pinned row may share an
        // id with a row of the source, and the body's lookups by `data-row-id` must not find it.
        const id = row[idField];
        if (id != null) rowEl.setAttribute('data-pinned-id', String(id));

        if (gc.isExpandable()) rowEl.appendChild(leadingCell('pdx-dg-expand-cell'));
        if (gc.getSelectionMode() !== 'none') rowEl.appendChild(leadingCell('pdx-dg-checkbox'));

        for (const col of visibleCols) {
            const td = document.createElement('div');
            td.className = 'pdx-dg-td';
            td.dataset.part = 'cell';
            if (col.align === 'right') td.classList.add('pdx-dg-td-right');
            else if (col.align === 'center') td.classList.add('pdx-dg-td-center');
            applyColSize(td, col);
            td.setAttribute('role', 'gridcell');
            td.setAttribute('data-field', col.field);
            td.setAttribute('data-label', col.header);
            const editing = gc.editingCell?.pinned;
            // A command column acts on a source row: a pinned row's stays empty.
            if (editing && editing.place === place && editing.index === i && gc.editingCell!.field === col.field && isEditableColumn(col)) {
                // `pinned-editable` (#1809): the body's editor, on the app's row.
                appendCellEditor(gc, td, row as Record<string, unknown>, col, getFieldValue(row, col.field));
                commitOnPointerOutside(gc, section);
            } else if (!col.def.command) {
                const value = col.def.compute ? col.def.compute(row) : getFieldValue(row, col.field);
                td.appendChild(gc.customCell(row, col, value, i) ?? renderCellNode(value, col, row));
                if (col.def.cellClass) {
                    const cls = typeof col.def.cellClass === 'function' ? col.def.cellClass(value, row) : col.def.cellClass;
                    if (cls) td.classList.add(...cls.split(' ').filter(Boolean));
                }
            }
            rowEl.appendChild(td);
        }
        section.appendChild(rowEl);
    });
    // A double-click opens a cell's editor where a body cell's does: in cell and batch mode (#1809).
    // Enter and F2 are the grid's keys (grid-a11y), as on the body.
    section.addEventListener('dblclick', (e) => {
        const mode = gc.editMode();
        if (mode !== 'cell' && mode !== 'batch') return;
        const cell = (e.target as Element).closest?.<HTMLElement>('[data-field]');
        const rowEl = cell?.closest<HTMLElement>('[data-pinned-index]');
        if (!cell || !rowEl || !section.contains(rowEl)) return;
        if (startPinnedEdit(gc, place, Number(rowEl.dataset.pinnedIndex), cell.dataset.field!)) e.stopPropagation();
    });
    return section;
}

/** An empty cell in the place of the expand chevron or the selection box: the columns line up. */
function leadingCell(kind: string): HTMLElement {
    const cell = document.createElement('div');
    cell.className = `pdx-dg-td ${kind}`;
    cell.setAttribute('role', 'gridcell');
    return cell;
}

/**
 * Where the sections stick: the top one under the sticky header and filter row, the bottom one over
 * the summary row, both sticky at the bottom. Measured, as the header's height depends on the theme,
 * the density and a two-row header.
 */
export function placePinned(
    scrollEl: HTMLElement,
    top: HTMLElement | null,
    bottom: HTMLElement | null,
    summary: HTMLElement | null,
    stickyHeader: boolean,
): void {
    if (top) {
        let offset = 0;
        if (stickyHeader) {
            for (const el of scrollEl.querySelectorAll<HTMLElement>(':scope > .pdx-dg-header, :scope > .pdx-dg-filter-row')) {
                offset += el.offsetHeight;
            }
        }
        top.style.top = `${offset}px`;
    }
    if (bottom) bottom.style.bottom = `${summary?.offsetHeight ?? 0}px`;
}
