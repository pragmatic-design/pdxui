import type { PdfTable } from '@pdxui/ui/pdf-engine';

export interface PdfLayout {
    title: string;
    subtitle?: string;
    footer?: string;
    /** Localized empty-state text. Omit for a language-neutral dash. */
    empty?: string;
    /** Language of the printed content. Defaults to undetermined (und). */
    lang?: string;
    dir?: 'ltr' | 'rtl';
    paper?: 'A4' | 'A3' | 'Letter';
    orientation?: 'portrait' | 'landscape';
    /** A family installed on the printing device or rendering server. */
    font?: string;
    align?: readonly ('start' | 'center' | 'end')[];
    /** Maximum columns in each horizontal band, including repeated columns. */
    columnsPerPage?: number;
    /** Leading columns to repeat in every band, usually the record identifier. */
    repeatColumns?: number;
}

export interface PdfReport extends PdfLayout, PdfTable {}

const isText = (value: unknown): value is string => typeof value === 'string';
const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = (value: string) => value.replace(/[&<>"']/g, c => entities[c]);

/** A standalone print document. Accept only text cells and constrained layout options, never markup. */
export function pdfHtml(report: PdfReport): string {
    const { columns, rows, title, subtitle = '', footer = '', empty = '—', lang = 'und', dir = 'ltr',
        paper = 'A4', orientation = 'portrait', font = 'Arial', align = [],
        columnsPerPage: count = orientation === 'portrait' ? 6 : 9, repeatColumns: repeat = count > 1 ? 1 : 0 } = report;
    if (![title, subtitle, footer, empty, lang, font].every(isText)
        || !/^[a-z]{2,8}(-[a-z0-9]{1,8})*$/i.test(lang) || !/^[\p{L}\p{N} _-]{1,80}$/u.test(font)
        || !['ltr', 'rtl'].includes(dir) || !['A4', 'A3', 'Letter'].includes(paper)
        || !['portrait', 'landscape'].includes(orientation)
        || !Array.isArray(align) || align.some(a => !['start', 'center', 'end'].includes(a))) {
        throw new TypeError('Invalid PDF layout');
    }
    if (!Array.isArray(columns) || !columns.length || !columns.every(isText) || !Array.isArray(rows)
        || rows.some(row => !Array.isArray(row) || row.length !== columns.length || !row.every(isText))) {
        throw new TypeError('Expected headers and matching rows of text');
    }
    if (!Number.isSafeInteger(count) || !Number.isSafeInteger(repeat) || repeat < 0 || repeat >= count) {
        throw new RangeError('Expected 0 ≤ repeatColumns < columnsPerPage');
    }

    const order = columns.map((_, i) => i);
    const fixed = order.slice(0, repeat);
    const sections: string[] = [];
    const heading = escapeText(title);
    for (let start = 0; start < order.length; start += start === 0 ? count : count - repeat) {
        const band = start === 0 ? order.slice(0, count) : fixed.concat(order.slice(start, start + count - repeat));
        const cell = (i: number, value: string, header = false) => {
            const tag = header ? 'th' : 'td';
            return `<${tag}${header ? ' scope="col"' : ''} class="${align[i] ?? 'start'}"><bdi>${escapeText(value)}</bdi></${tag}>`;
        };
        sections.push(`<section><h1>${heading}</h1>${subtitle ? `<p>${escapeText(subtitle)}</p>` : ''}
<table><thead><tr>${band.map(i => cell(i, columns[i], true)).join('')}</tr></thead>
<tbody>${rows.length ? rows.map((row, i) => (footer && i > 0 && i === rows.length - 1
                    ? '</tbody><tbody class="closing">' : '') + '<tr>' + band.map(j => cell(j, row[j])).join('') + '</tr>').join('')
                : `<tr><td colspan="${band.length}">${escapeText(empty)}</td></tr>`}
${footer ? `<tr><td class="note" colspan="${band.length}"><footer>${escapeText(footer)}</footer></td></tr>` : ''}
</tbody></table></section>`);
    }
    return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${heading}</title><style>
/* Standalone paper palette. The report has no application stylesheet or screen theme. */
:root{color-scheme:light;--paper-ink:CanvasText;--paper:Canvas;
--paper-muted:color-mix(in srgb,CanvasText 75%,Canvas);--paper-rule:color-mix(in srgb,CanvasText 25%,Canvas);
--paper-accent:var(--paper-ink);--paper-heading:var(--paper-ink);
--paper-tint:color-mix(in srgb,CanvasText 8%,Canvas);--paper-stripe:color-mix(in srgb,CanvasText 3%,Canvas)}
@page {size: ${paper} ${orientation}; margin: 15mm 13mm 17mm;
    @bottom-center {direction:ltr;content: counter(page) " / " counter(pages); font: 9pt sans-serif; color: var(--paper-muted)}}
body{margin:0;color:var(--paper-ink);background:var(--paper);font:10pt/1.4 "${font}",Arial,sans-serif;overflow-wrap:anywhere}
section+section{break-before:page}
h1{font-size:20pt;letter-spacing:-.02em;margin:0;break-after:avoid}
p,footer{margin:4pt 0 0;color:var(--paper-muted)}
footer{margin-block-start:10pt;font-size:9pt}
table{width:100%;margin-block-start:15pt;border-spacing:0;table-layout:fixed;font-variant-numeric:tabular-nums}
thead{display:table-header-group}
tr,.closing{break-inside:avoid}
.note{border:0;background:var(--paper);padding:0;text-align:start}
th,td{padding:5pt 6pt;border-bottom:1px solid var(--paper-rule);vertical-align:top;white-space:pre-wrap}
th{border-block:1.5pt solid var(--paper-accent);color:var(--paper-heading);background:var(--paper-tint)}
tbody tr:nth-child(even){background:var(--paper-stripe)}
.start{text-align:start}.end{text-align:end}.center{text-align:center}
@media screen{body{padding:5%}section+section{margin-block-start:3em}}
</style></head><body>${sections.join('')}</body></html>`;
}
