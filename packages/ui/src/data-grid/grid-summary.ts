// Grid summary / total row (BUG 5) — footer aggregate row for columns with `aggregate`.
// Mirrors the header structure (leading spacers + one cell per visible column) so the totals
// stay aligned under their columns. Lives OUTSIDE the virtualized body (sticky sibling), so it
// is unaffected by virtual scroll windowing.

import type { GridContext, AnyColumn } from './grid-context';
import { gridBox, leadingCells, trackCell } from './grid-context';
import { aggregateColumn, getFieldValue } from '@pdxui/core';
import { resolveLocale, numberFormat } from '../shared/locale';

/** True when at least one visible column declares an `aggregate` → render the summary row. */
export function hasSummary(cols: AnyColumn[]): boolean {
    return cols.some(c => c.visible && c.def.aggregate != null);
}

/** Format an aggregate result for display: integers whole, other numbers to 2 decimals, in the app's locale (#1524). */
function formatSummary(v: unknown): string {
    if (v == null) return '';
    if (typeof v === 'number') {
        if (!Number.isFinite(v)) return String(v);
        const digits = Number.isInteger(v) ? 0 : 2;
        return numberFormat(resolveLocale(document.documentElement), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    }
    return String(v);
}

/** Build the summary row: leading spacers, then one cell per visible column (aggregate or empty). */
export function buildSummaryRow(gc: GridContext, cols: AnyColumn[]): HTMLElement {
    const row = gridBox('summary', 'row');
    row.dataset.part = 'summary';

    leadingCells(gc, row, 'pdx-dg-summary-cell');

    const rows = (gc.grid?.rows.peek() ?? []) as Record<string, unknown>[];
    const visibleCols = cols.filter(c => c.visible);
    for (const col of visibleCols) {
        const cell = trackCell(col, 'pdx-dg-summary-cell');

        const spec = col.def.aggregate;
        if (spec != null) {
            const values = rows.map(r => col.def.compute ? col.def.compute(r) : getFieldValue(r, col.field));
            cell.textContent = formatSummary(aggregateColumn(values, spec as never));
        }
        row.appendChild(cell);
    }
    return row;
}
