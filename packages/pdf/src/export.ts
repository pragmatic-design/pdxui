import type { GridPdfExport, PdfTable } from '@pdxui/ui/pdf-engine';
import type { PdfLayout, PdfReport } from './report.js';

export { pdfHtml, type PdfLayout, type PdfReport } from './report.js';
export type { GridPdfExport, PdfTable } from '@pdxui/ui/pdf-engine';

/** Project a list into a table of text, without exposing other fields to the renderer. */
export function pdfTable<T>(rows: readonly T[], columns: readonly {
    header: string;
    value: (row: T, index: number) => unknown;
}[]): PdfTable {
    return {
        columns: columns.map(col => col.header),
        rows: rows.map((row, i) => columns.map(col => String(col.value(row, i) ?? ''))),
    };
}

/** Open the system print dialog. Only the user can choose the destination or confirm saving. */
export async function printPdf(report: PdfReport, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    const { printReport } = await import('./print.js');
    return printReport(report, signal);
}

/** Omit the renderer for browser printing. Return PDF bytes as a Blob for the grid to download. */
export function gridPdf(layout: PdfLayout, render: (
    report: PdfReport, signal: AbortSignal,
) => ReturnType<GridPdfExport> = printPdf): GridPdfExport {
    return async ({ columns, rows }, signal) => {
        signal.throwIfAborted();
        return render({ ...layout, columns, rows }, signal);
    };
}
