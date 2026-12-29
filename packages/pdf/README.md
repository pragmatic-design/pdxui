# @pdxui/pdf

The engines that read and draw PDF documents for PDX UI's `pdx-pdf-viewer`. The viewer owns the
contract (`@pdxui/ui/pdf-engine`); an engine implements it, and changing engine is changing one prop.
The first engine is [pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0), which the app installs
beside this package:

```bash
pnpm add @pdxui/pdf pdfjs-dist
```

`pdfjs-dist` is an optional peer dependency. Nothing of it is downloaded until the first document is
opened, and it parses in a module worker of its own.

```ts
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';

const doc = await createPdfjsEngine().load('/contract.pdf');
doc.pageCount;                                        // 3
await doc.pageSize(2);                                // { width: 792, height: 612 }, in points
await doc.render(2, canvas, { scale: 1.5, pixelRatio: devicePixelRatio });
await doc.textRuns?.(2);                              // [{ text, x, y, width, fontSize, angle, endOfLine }, …]
await doc.outline?.();                                // [{ title: 'Introduction', page: 1, children: [] }, …]
await doc.destroy();
```

Pages are numbered from 1; lengths are points, in the page as a reader sees it (its own rotation
applied, origin at the top left). An engine gives data, the page drawn into a canvas and its text as
runs; the viewer draws the text layer, the search highlights and the selection from them.

## Entry points

| Import | Contents |
|--------|----------|
| `@pdxui/pdf` | The contract's types, re-exported from `@pdxui/ui/pdf-engine` |
| `@pdxui/pdf/pdfjs` | `createPdfjsEngine()`, the pdf.js engine |

## Another engine

An engine is an object with `load(source)` that returns a `PdfDocument`. Drawing a page is required;
`textRuns`, `search` and `outline` are capabilities the viewer uses when they are there. Every engine passes the
conformance suite in `tests/conformance.ts`, on the three-page fixture: run it for a new engine by
registering it in `tests/app/main.ts` and adding a `conformance.<name>.spec.ts`.

## In a Vite app

`pdx()` configures the dev server for it: `@pdxui/pdf` is not pre-bundled, because its worker is
found by a URL relative to its own file, and pdf.js with its worker module are pre-bundled when the
server starts, so opening the first document does not reload the page. A production build makes the
worker a chunk of its own.

Concurrent viewers share the lazy module import and initial worker startup check.
Each open document owns a parser worker, so a parser failure cannot interrupt another
document. Call `await document.destroy()` when closing a document to release its worker.

`createPdfjsEngine({ worker })` takes a function that returns a fresh worker per document, for a bundler that does not
understand `new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' })`.

## Print and download

For export only, install `@pdxui/pdf` alongside `@pdxui/ui`. Use the same text
table for a print dialog, a sandboxed preview or a searchable PDF attachment.
No reader, parsing worker or browser automation library comes with this entry.

```ts
import { pdfTable, printPdf, type PdfReport } from '@pdxui/pdf/export';

const invoices = [{ number: 'INV-42', customer: 'Juniper', cents: 12500 }];
const report: PdfReport = {
  title: 'Invoice register', lang: 'en', dir: 'ltr',
  paper: 'A4', orientation: 'portrait', align: ['start', 'start', 'end'],
  ...pdfTable(invoices, [
    { header: 'Invoice', value: row => row.number },
    { header: 'Customer', value: row => row.customer },
    { header: 'Balance (USD)', value: row => (row.cents / 100).toFixed(2) },
  ]),
};
await printPdf(report);
```

Call `printPdf` from a user action in a browser. It opens the system print
dialog on a separate report frame. The user controls the destination.
`pdfHtml(report)` returns a standalone text-only document for preview in a
sandboxed iframe. The print dialog determines actual pagination. Browser
support for CSS page numbers varies. An embedding policy must allow the
print frame, its inline styles and modal dialogs.

For `pdx-data-grid`, bind `:pdf-export="pdf"` with
`const pdf = gridPdf({ title: 'Invoices' })` from the same entry.
Enable `show-toolbar` or call `grid.exportPdf()`. Supply a second argument
to `gridPdf` to handle the report and cancellation signal yourself. Return
a PDF Blob to trigger a download. See the [grid guide](https://pdxui.com/docs/data#exporting-a-grid-to-pdf).

### Server rendering with Playwright Chromium

Use this entry only in a server process that already owns a Playwright Chromium
browser. Reuse that browser across requests and close it on shutdown. The
adapter owns just one temporary page and its isolated context per call.

```ts
import { renderPdf, type PdfBrowser } from '@pdxui/pdf/chromium';
import type { PdfReport } from '@pdxui/pdf/export';

export async function attachment(browser: PdfBrowser, report: PdfReport, signal: AbortSignal) {
  const bytes = await renderPdf(report, browser, signal);
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="invoices.pdf"',
    },
  });
}
```

Build reports from authorised records. Enforce request size, cell length, row and
column counts, concurrency and time limits before calling the adapter. It accepts
text tables only. It does not evaluate formulas or fetch assets. Pass a signal to
cancel a disconnected request. Rendering needs memory for the table and document.

### Layout

- Use `title`, optional `subtitle`, a final `footer` and an `empty` message.
  Supply localised text, `lang` and `dir` (`ltr` or `rtl`). Each cell isolates
  its text direction. Install the chosen `font` on the printing device or server.
- Choose `A4`, `A3` or `Letter`, in `portrait` or `landscape`. Align individual
  columns with `start`, `center` or `end`.
- Wide tables split into bands of `columnsPerPage` columns (six in portrait and
  nine in landscape). The first column repeats by default when space allows.
  Set `repeatColumns` to zero to disable this or to a number below the band width.
  Repeated columns count toward that width. Each band starts on a new sheet.

## Licence

MIT. pdf.js is Apache 2.0, installed by the app: see `licenses/THIRD-PARTY.md` in the repository.
