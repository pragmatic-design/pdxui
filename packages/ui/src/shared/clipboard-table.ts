import { getFieldValue, type CsvColumn } from '@pdxui/core';

export function shown(row: Record<string, unknown>, col: CsvColumn): string {
    const raw = getFieldValue(row, col.field);
    const value = col.format ? col.format(raw, row) : raw;
    if (value === null || value === undefined) return '';
    return value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
}

/**
 * A value as a tab-separated cell. Quoted when it holds a tab, a line break or a quote, the
 * convention spreadsheets read; a leading `=`, `+`, `-` or `@` gets an apostrophe, as the CSV export
 * does, so a pasted value is text and never a formula.
 */
function tsvCell(text: string): string {
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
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
    function render(values: string[], tag: string) {
        lines.push(values.map(tsvCell).join('\t'));
        return '<tr>' + values.map(value => '<' + tag + '>' + htmlText(value) + '</' + tag + '>').join('') + '</tr>';
    }
    const head = header ? '<thead>' + render(columns.map(c => c.header ?? c.field), 'th') + '</thead>' : '';
    const body = rows.map(row => render(columns.map(col => shown(row, col)), 'td')).join('');
    return { text: lines.join('\n'), html: '<table>' + head + '<tbody>' + body + '</tbody></table>' };
}
