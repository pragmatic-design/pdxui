// File writers stay in the grid's optional export chunk. The PDF renderer belongs to the adapter.
import { toCsv, toXlsx, saveBlob, type CsvColumn } from '@pdxui/core';
import { shown } from '../shared/clipboard-table';
import type { GridPdfExport } from '../shared/pdf-engine';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export async function exportRows(
    format: ExportFormat, rows: Record<string, unknown>[], columns: CsvColumn[], signal: AbortSignal, pdf?: GridPdfExport | null,
): Promise<void> {
    const name = 'export-' + new Date().toISOString().slice(0, 10) + '.' + format;
    if (pdf) {
        const blob = await pdf({
            columns: columns.map(col => col.header ?? col.field),
            rows: rows.map(row => columns.map(col => shown(row, col))),
        }, signal);
        if (blob && !signal.aborted) saveBlob(blob, name);
    } else if (format === 'xlsx') saveBlob(toXlsx(rows, columns), name);
    else saveBlob(new Blob([toCsv(rows, columns)], { type: 'text/csv;charset=utf-8' }), name);
}
