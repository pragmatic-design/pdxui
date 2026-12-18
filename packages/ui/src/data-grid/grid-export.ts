// Grid export — the rows the user is looking at, as a CSV or an Excel workbook (#1975: a chunk of its
// own, with core's two file writers, loaded through grid-parts.ts: a grid that never exports never
// carries them before its first screen).

import { toCsv, toXlsx, saveBlob } from '@pdxui/core';
import type { GridContext } from './grid-context';
import { shownColumns } from './grid-copy';

/**
 * The rows the user is looking at, as a CSV or an Excel workbook they can open.
 *
 * Three decisions, and each of them is what separates this from `rows.join(',')`:
 *
 *   - **which rows.** A SELECTION wins: someone who ticked four rows and pressed Export wants
 *     four. Otherwise every row the filter and the sort select — `getAllRows()`, not the page,
 *     because a user who narrowed 8000 down to 40 wants the 40 and not the 20 that fit on screen;
 *   - **which columns.** The visible ones, in the order they are on screen, under the header the
 *     user reads — and through the column's own `format`, so a coded value exports as the label
 *     the grid shows rather than as `closed`;
 *   - **the file name.** Dated, so a folder of exports is sortable and the second one does not
 *     silently replace the first.
 *
 * `pdx-grid-export` is emitted with the row count and the format either way: an application that
 * wants to log it, or to refuse it, has somewhere to listen.
 */
export async function exportRows(gc: GridContext, format: 'csv' | 'xlsx'): Promise<void> {
    if (!gc.grid) return;
    // The visible columns with their formatters: the same list a copy uses (grid-copy.ts).
    const exportColumns = shownColumns(gc);

    const selected = gc.selectedIds;
    let rows: Record<string, unknown>[];
    if (selected && selected.size > 0) {
        const idField = gc.getIdField();
        const all = await gc.grid.source.getAllRows() as Record<string, unknown>[];
        rows = all.filter(r => selected.has(r[idField]));
    } else {
        rows = await gc.grid.source.getAllRows() as Record<string, unknown>[];
    }

    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'xlsx') saveBlob(toXlsx(rows, exportColumns), `export-${stamp}.xlsx`);
    else saveBlob(new Blob([toCsv(rows, exportColumns)], { type: 'text/csv;charset=utf-8' }), `export-${stamp}.csv`);
    gc.emit('pdx-grid-export', { rows: rows.length, columns: exportColumns.length, format });
}
