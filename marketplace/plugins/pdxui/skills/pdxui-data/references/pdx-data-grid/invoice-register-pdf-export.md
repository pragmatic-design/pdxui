# Invoice register · PDF export

Select invoices across pages or leave the selection empty for all matching records. Hide a column or sort by balance, then choose Export → PDF. Review a copy before opening the print dialog. Choose Save as PDF there to keep a searchable file.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<pdx-data-grid :source="invoices" :columns="columns" :pdf-export="preview" show-toolbar
  label="Invoice register" selection="multiple" striped></pdx-data-grid>
@if (report) {
  <div class="tools">
    <strong role="status">{{ report.rows.length }} {{ report.rows.length === 1 ? 'invoice' : 'invoices' }} in preview</strong>
    <pdx-button size="sm" variant="outline" @click="flip()">{{ report.dir === 'rtl' ? 'Left to right' : 'Right to left' }}</pdx-button>
    <pdx-button size="sm" variant="outline" @click="closePreview()">Close preview</pdx-button>
    <pdx-button size="sm" @click="printReport()">Print or save PDF</pdx-button>
  </div>
  <iframe title="Invoice register preview" sandbox="" :srcdoc="html"></iframe>
  <p class="pdx-txt-small pdx-ink-muted">
    The preview shows continuous content. The print dialog shows page breaks, repeated headers and page numbers.
    Export again to refresh the selection.
  </p>
}
@if (error) { <p role="alert">{{ error }}</p> }
```

```js
import { createDataSource } from '@pdxui/core';
import { gridPdf, pdfHtml, printPdf, type PdfReport } from '@pdxui/pdf/export';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const columns = [
  { field: 'code', header: 'Invoice', sortable: true },
  { field: 'customer', header: 'Customer', sortable: true },
  { field: 'status', header: 'Status', sortable: true },
  { field: 'balance', header: 'Balance', sortable: true, type: 'number', format: (n: number) => money.format(n) },
];
const invoices = createDataSource({
  pageSize: 5,
  data: Array.from({ length: 200 }, (_, i) => ({
    id: i + 1, code: 'INV-' + (1001 + i), customer: ['Juniper', 'Northwind', 'Oak Studio', 'Marina'][i % 4],
    status: i % 3 === 1 ? 'Paid' : 'Open', balance: i % 3 === 1 ? 0 : 125 + i * 7.5,
  })),
});
let report = $signal<PdfReport | null>(null);
let error = $signal('');
const html = $derived(report ? pdfHtml(report) : '');
const preview = gridPdf({ title: 'Invoice register', footer: 'Accounts receivable · USD' }, copy => {
  error = '';
  report = { ...copy, subtitle: copy.rows.length + (copy.rows.length === 1 ? ' record' : ' records'), align: copy.columns.map(c => c === 'Balance' ? 'end' : 'start') };
});
function flip() {
  if (report) report = { ...report, dir: report.dir === 'rtl' ? 'ltr' : 'rtl' };
}
function closePreview() {
  report = null;
  error = '';
}
async function printReport() {
  if (!report) return;
  try { await printPdf(report); }
  catch { error = 'Printing is unavailable. Check your browser settings and try again.'; }
}
```
