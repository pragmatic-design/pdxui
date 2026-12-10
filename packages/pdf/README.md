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

`createPdfjsEngine({ worker })` takes a function that returns the worker, for a bundler that does not
understand `new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' })`.

## Licence

MIT. pdf.js is Apache 2.0, installed by the app: see `licenses/THIRD-PARTY.md` in the repository.
