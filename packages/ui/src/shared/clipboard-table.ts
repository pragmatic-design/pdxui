import { getFieldValue, type CsvColumn } from '@pdxui/core';

function valueOf(row: Record<string, unknown>, col: CsvColumn): unknown {
    const raw = getFieldValue(row, col.field);
    return col.format ? col.format(raw, row) : raw;
}

function textOf(value: unknown): string {
    if (value === null || value === undefined) return '';
    return value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
}

export function shown(row: Record<string, unknown>, col: CsvColumn): string {
    return textOf(valueOf(row, col));
}

/**
 * What a spreadsheet would read as a formula: text that starts with `=`, `+`, `-` or `@`. It gets an
 * apostrophe, as the CSV export gives it, so a pasted value is text and never a formula. A number is
 * left as it is: it cannot carry a formula, and a guarded `-5` is a balance the sheet cannot sum.
 */
function guarded(text: string, isNumber: boolean): string {
    return !isNumber && /^[=+\-@]/.test(text) ? `'${text}` : text;
}

/** A guarded value as a tab-separated cell: quoted when it holds a tab, a line break or a quote. */
function tsvCell(text: string): string {
    return /[\t\r\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function htmlText(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Rows as tab-separated text and as an HTML table; the header row only when asked for. */
export function clipboardTable(
    rows: readonly Record<string, unknown>[],
    columns: readonly CsvColumn[],
    header: boolean,
): { text: string; html: string } {
    // Build both representations in one pass so a large copy need not keep
    // a second matrix of formatted values alive alongside both outputs.
    const lines: string[] = [];
    // The text form and the HTML form carry the SAME guarded value: a spreadsheet pastes the HTML
    // one by preference, and a guard on the text alone would be skipped there.
    function render(values: string[], tag: string) {
        lines.push(values.map(tsvCell).join('\t'));
        return '<tr>' + values.map(value => '<' + tag + '>' + htmlText(value) + '</' + tag + '>').join('') + '</tr>';
    }
    const cell = (row: Record<string, unknown>, col: CsvColumn): string => {
        const value = valueOf(row, col);
        return guarded(textOf(value), typeof value === 'number' || typeof value === 'bigint');
    };
    const head = header ? '<thead>' + render(columns.map(c => guarded(c.header ?? c.field, false)), 'th') + '</thead>' : '';
    const body = rows.map(row => render(columns.map(col => cell(row, col)), 'td')).join('');
    return { text: lines.join('\n'), html: '<table>' + head + '<tbody>' + body + '</tbody></table>' };
}
