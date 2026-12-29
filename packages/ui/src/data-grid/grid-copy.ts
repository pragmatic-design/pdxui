// Grid copy — Ctrl+C on pdx-data-grid (#1671), and the columns an export and a copy share.
//
// What the reader sees is what they copy: the visible columns in their order, each value formatted
// by the column's `format` as the cell shows it (a status reads «Closed», not `closed`). The same
// column list feeds the CSV/XLSX export, so a copy and a file never disagree.

import { clipboardTable } from '../shared/clipboard-table';
export { clipboardTable } from '../shared/clipboard-table';
import { writeClipboard } from '@pdxui/core';
import type { CsvColumn } from '@pdxui/core';
import type { GridContext, AnyColumn } from './grid-context';
import { rangeBox } from './grid-range';

/** The visible columns, with their header and the formatter the cell renderer reads (`col.def`). */
export function shownColumns(gc: GridContext): CsvColumn[] {
    if (!gc.grid) return [];
    // `visible` is the resolved column's own flag — the column chooser writes it, so an export and a
    // copy follow what the user turned off.
    const columns = (gc.grid.columns.peek() as AnyColumn[]).filter(c => c.visible !== false && !c.def.command);
    return columns.map(c => {
        // `col.def` is where a resolved column keeps what the author wrote — which is where the
        // cell renderer reads the formatter from too (`grid-cell.ts`). Read off `c.format` first and
        // the export would write `closed` and `high` while the screen says «Closed» and «High».
        const format = (c.def as { format?: unknown }).format;
        return {
            field: String(c.field),
            header: c.header ?? String(c.field),
            format: typeof format === 'function' ? (format as (v: unknown, row?: Record<string, unknown>) => unknown) : undefined,
        };
    });
}

/**
 * Copy from the grid: the selected rows (every one, not only the page's), else the focused cell.
 * `rowId` and `field` name that cell. Emits `pdx-copy` with what went to the clipboard.
 */
export async function copyFromGrid(gc: GridContext, rowId: string | null, field: string | null): Promise<void> {
    const grid = gc.grid;
    if (!grid) return;
    try {
        const size = await copySelection(gc, grid, rowId, field);
        if (size && grid === gc.grid) gc.emit('pdx-copy', size);
    } catch (error) {
        if (grid === gc.grid) gc.emit('pdx-copy-error', { error });
    }
}

async function copySelection(
    gc: GridContext, grid: NonNullable<GridContext['grid']>, rowId: string | null, field: string | null,
) {
    const idField = gc.getIdField();
    const columns = shownColumns(gc);
    let rows: Record<string, unknown>[];
    let cols: CsvColumn[];
    let header = false;
    const range = rangeBox(gc);
    if (range) {
        // A rectangle of cells (#1672): its cells, no header — a block to paste into a sheet.
        rows = range.rows;
        cols = range.fields.map(f => columns.find(c => c.field === f)).filter((c): c is CsvColumn => !!c);
    } else if (gc.selectedIds.size > 0) {
        // Selected rows are a table and carry their header.
        // Capture the selection before loading any missing pages.
        const ids = new Set(gc.selectedIds);
        const all = await grid.source.getAllRows() as Record<string, unknown>[];
        if (gc.grid !== grid) return;
        rows = all.filter(r => ids.has(r[idField]));
        cols = columns;
        header = true;
    } else {
        // One cell is a value, and has no header.
        const col = columns.find(c => c.field === field);
        const row = gc.bodyRows().find(r => String(r[idField]) === rowId);
        if (!col || !row) return;
        rows = [row];
        cols = [col];
    }
    if (rows.length === 0 || cols.length === 0) return;
    const { text, html } = clipboardTable(rows, cols, header);
    await writeClipboard(text, html);
    return { rows: rows.length, columns: cols.length };
}
