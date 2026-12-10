# @pdxui/pdf

PDF documents in a PDX UI app, drawn by a pluggable engine. The first engine is
[pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0), which the app installs beside this package:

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
await doc.search?.('deadline');                       // [{ page: 3, index: 120, length: 8 }]
await doc.destroy();
```

Pages are numbered from 1, and sizes are in PDF points with the page's own rotation applied.

## Entry points

| Import | Contents |
|--------|----------|
| `@pdxui/pdf` | The engine contract (`PdfEngine`, `PdfDocument`), and the search every engine shares |
| `@pdxui/pdf/pdfjs` | `createPdfjsEngine()`, the pdf.js engine |

## In a Vite app

`pdx()` configures the dev server for it: `@pdxui/pdf` is not pre-bundled, because its worker is
found by a URL relative to its own file, and pdf.js with its worker module are pre-bundled when the
server starts, so opening the first document does not reload the page. A production build makes the
worker a chunk of its own.

`createPdfjsEngine({ worker })` takes a function that returns the worker, for a bundler that does not
understand `new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' })`.

## Licence

MIT. pdf.js is Apache 2.0, installed by the app: see `licenses/THIRD-PARTY.md` in the repository.
