### `<pdx-pdf-viewer>`

A PDF document's pages over an engine: zoom, rotate, go to a page, select its text.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `engine` | — | PdfEngine \| null | `null` | What reads and draws the document: an engine of `@pdxui/ui/pdf-engine`. A property, not an attribute. |
| `src` | `src` | PdfSource \| null | `null` | The document: a URL, or its bytes (`ArrayBuffer`, `Uint8Array`, `Blob`) as a property. |
| `label` | `label` | string | `''` | The pages' accessible name. Empty: the pdf-viewer.label component string, «PDF document». |
| `filename` | `filename` | string | `''` | The name a download saves the document under. Empty: the URL's last segment, or «document.pdf». |
| `page` | `page` | number | `1` | The page shown: the one a third of the way down the viewport. Writing it scrolls there. |
| `zoom` | `zoom` | PdfZoom | `'fit-width'` | `fit-width`, `fit-page`, or a factor: `1` is 100%, a point per CSS pixel. |
| `rotation` | `rotation` | PdfRotation | `0` | A quarter turn clockwise on top of each page's own: 0, 90, 180 or 270. |
| `panel` | `panel` | '' \| 'thumbnails' \| 'outline' | `''` | The side panel: '' closed, `thumbnails`, or `outline` (the thumbnails for a document without one). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `goToPage(n)` | Scroll to page `n`, kept within the document. |
| `zoomIn()` | Zoom in to the next step above the scale shown: from a fit, the step above the fit's scale. |
| `zoomOut()` | Zoom out to the next step below the scale shown. |
| `rotate(direction?)` | A quarter turn: clockwise (`1`, the default) or counter-clockwise (`-1`). |
| `find(text)` | Opens the find field on `text` and goes to its first match from the page shown. |
| `findNext()` | Goes to the next match, from the last back to the first. |
| `findPrevious()` | Goes to the previous match, from the first round to the last. |
| `print()` | Prints the document: every page as the document has it (the view's zoom and rotation are the reader's, not the document's), one per sheet. |
| `download()` | Saves the document under `filename`, or its URL's name. |

**Events:** `page-change` → `detail: { value: number }` — Fired when the component writes `page`. Does not bubble.; `panel-change` → `detail: { value: '' | 'thumbnails' | 'outline' }` — Fired when the component writes `panel`. Does not bubble.; `pdx-error` → `detail: { error: unknown }` — The document could not be opened, a page could not be drawn, or it could not be printed or downloaded.; `pdx-load` → `detail: { pageCount: number }` — The document opened: how many pages it has.; `rotation-change` → `detail: { value: PdfRotation }` — Fired when the component writes `rotation`. Does not bubble.; `zoom-change` → `detail: { value: PdfZoom }` — Fired when the component writes `zoom`. Does not bubble.

**Renders:** roles `alert` · `group` · `region` · `search` · `status` · `toolbar`

**States:** `:state(loading)` — The document is being opened.; `:state(failed)` — The document could not be opened, or a page could not be drawn.

**Parts:** `[data-part="toolbar"]` — The element reached as `[data-part="toolbar"]`.; `[data-part="panelButton"]` — The element reached as `[data-part="panelButton"]`.; `[data-part="searchButton"]` — The element reached as `[data-part="searchButton"]`.; `[data-part="previous"]` — The element reached as `[data-part="previous"]`.; `[data-part="next"]` — The element reached as `[data-part="next"]`.; `[data-part="pager"]` — The element reached as `[data-part="pager"]`.; `[data-part="pageInput"]` — The element reached as `[data-part="pageInput"]`.; `[data-part="pageCount"]` — The element reached as `[data-part="pageCount"]`.; `[data-part="zoomOutButton"]` — The element reached as `[data-part="zoomOutButton"]`.; `[data-part="zoom"]` — The element reached as `[data-part="zoom"]`.; `[data-part="zoomInButton"]` — The element reached as `[data-part="zoomInButton"]`.; `[data-part="rotateButton"]` — The element reached as `[data-part="rotateButton"]`.; `[data-part="output"]` — The element reached as `[data-part="output"]`.; `[data-part="printButton"]` — The element reached as `[data-part="printButton"]`.; `[data-part="downloadButton"]` — The element reached as `[data-part="downloadButton"]`.; `[data-part="search"]` — The element reached as `[data-part="search"]`.; `[data-part="searchInput"]` — The element reached as `[data-part="searchInput"]`.; `[data-part="searchCount"]` — The element reached as `[data-part="searchCount"]`.; `[data-part="previousMatch"]` — The element reached as `[data-part="previousMatch"]`.; `[data-part="nextMatch"]` — The element reached as `[data-part="nextMatch"]`.; `[data-part="closeFind"]` — The element reached as `[data-part="closeFind"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="sidePanel"]` — The element reached as `[data-part="sidePanel"]`.; `[data-part="views"]` — The element reached as `[data-part="views"]`.; `[data-part="thumbnailsButton"]` — The element reached as `[data-part="thumbnailsButton"]`.; `[data-part="outlineButton"]` — The element reached as `[data-part="outlineButton"]`.; `[data-part="thumbnails"]` — The element reached as `[data-part="thumbnails"]`.; `[data-part="outline"]` — The element reached as `[data-part="outline"]`.; `[data-part="pages"]` — The element reached as `[data-part="pages"]`.; `[data-part="error"]` — The element reached as `[data-part="error"]`.; `[data-part="status"]` — The element reached as `[data-part="status"]`.; `[data-part="page"]` — The element reached as `[data-part="page"]`.; `[data-part="text"]` — The element reached as `[data-part="text"]`.; `[data-part="thumbnail"]` — The element reached as `[data-part="thumbnail"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A document** — The engine is a property: here pdf.js, from `@pdxui/pdf/pdfjs`, which is fetched when the document opens. The pages scroll in one column and only those near the viewport are drawn; the text over each page is a layer you can select and copy, and a screen reader reads. Page 3 is landscape and keeps its own size. The page, the zoom and the rotation are models: the line under the viewer follows them, and the buttons beside it write them.

```html
<pdx-pdf-viewer :engine="engine" :src="sample" ::page="page" ::zoom="zoom" ::rotation="rotation"></pdx-pdf-viewer>
<div class="demo-row">
  <span class="pdx-txt-small">Page <strong>{{ page }}</strong> · zoom <strong>{{ zoom }}</strong> · rotation <strong>{{ rotation }}°</strong></span>
  <button class="pdx-outline" size="sm" type="button" @click="page = 4">Go to the signatures</button>
  <button class="pdx-outline" size="sm" type="button" @click="zoom = 'fit-page'">Fit the page</button>
</div>
```

```js
import type { PdfRotation, PdfZoom } from '@pdxui/ui/pdf-viewer';
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { samplePdf } from './sample-pdf.pdx';

// Creating the engine loads nothing: pdf.js is fetched when the first document opens.
const engine = createPdfjsEngine();
const sample = samplePdf();
let page = $signal(1);
let zoom = $signal<PdfZoom>('fit-width');
let rotation = $signal<PdfRotation>(0);
```

**Thumbnails, outline, find, print** — The first button of the toolbar opens a side panel: the pages' thumbnails, or the document's outline (its bookmarks), when it has one. The search button, or Ctrl+F on the pages, finds a word in every page and marks it over the drawn text; Enter goes to the next match. Print and download are at the far end. The panel is a model, and `find()`, `print()` and `download()` are methods for a toolbar of your own.

```html
<pdx-pdf-viewer :engine="engine" :src="sample" filename="service-agreement" ::panel="panel" :ref="viewer"></pdx-pdf-viewer>
<div class="demo-row">
  <span class="pdx-txt-small">Panel <strong>{{ panel || 'closed' }}</strong></span>
  <button class="pdx-outline" size="sm" type="button" @click="panel = 'outline'">Show the outline</button>
  <button class="pdx-outline" size="sm" type="button" @click="viewer?.find('fee')">Find «fee»</button>
</div>
```

```js
import type { PdxPdfViewerExposed } from '@pdxui/ui/pdf-viewer';
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { samplePdf } from './sample-pdf.pdx';

const engine = createPdfjsEngine();
const sample = samplePdf();
let panel = $signal<'' | 'thumbnails' | 'outline'>('thumbnails');
let viewer = $signal<(HTMLElement & PdxPdfViewerExposed) | null>(null);
```

**Your own file** — `src` takes a URL, or the document's bytes as a property: a `Blob` (a `File` from an input, or a download), an `ArrayBuffer` or a `Uint8Array`. Choose a PDF from your computer: it is read in the page and sent nowhere. A file that is not a PDF fires `pdx-error` and says so.

```html
<div class="demo-row">
  <input class="pdx-input" type="file" accept="application/pdf,.pdf" aria-label="Choose a PDF" @change="choose($event)" />
  @if (pages) { <span class="pdx-txt-small">{{ pages }} pages</span> }
</div>
<pdx-pdf-viewer :engine="engine" :src="file" zoom="fit-page" @pdx-load="pages = $event.detail.pageCount" @pdx-error="pages = 0"></pdx-pdf-viewer>
```

```js
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';

const engine = createPdfjsEngine();
let file = $signal<File | null>(null);
let pages = $signal(0);

function choose(e: Event): void {
  file = (e.target as HTMLInputElement).files?.[0] ?? null;
}
```

