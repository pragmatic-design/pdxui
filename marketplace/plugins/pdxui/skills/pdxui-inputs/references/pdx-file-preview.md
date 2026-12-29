### `<pdx-file-preview>`

Review a local attachment or a stored document before opening or sharing it.

**Choose the smallest attachment view.** For a local File, bind
`<pdx-file-preview :file="attachment" />`. For a stored item, bind
`:entry="selected" :provider="storage"` instead. Changing the item or removing
the preview cancels reads, releases its object URLs and stops media.
If supplying a local thumbnail URL, its creator must revoke it.

Use `show-preview` on File Upload or File Manager for their built-in panes.
A standalone pane is useful on a ticket, in a review drawer or beside a form.
Text, CSV, Markdown, JSON, XML, YAML and code are literal up to 64 KiB and 2,048 lines. Images, PDFs and media downloads have a 16 MiB
limit. Use the `pdfView(source, name, onError)` snippet with `@defer (immediate)`, `pdx-pdf-viewer` and `createPdfjsEngine()` from `@pdxui/pdf/pdfjs` for on-demand inline PDF viewing of local files and provider Blobs. A provider URL opens in a new tab. Unsupported files show metadata. A provider
must enforce access and limits, including for URLs it returns. Use
`@pdx-preview-error` for telemetry, never upload on preview. See Providers.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `provider` | — | FileProvider \| null | `null` | Where the entry's content is read from. |
| `entry` | — | FileEntry \| null | `null` | The entry to show: the one selected, or null. |
| `count` | `count` | number | `0` | How many entries are selected: with more than one, the pane says how many. |
| `file` | — | File \| null | `null` | A local attachment, in preference to a remote entry. |
| `thumbnail` | `thumbnail` | string | `''` | Existing thumbnail for a local image. Its owner manages its lifetime. |

**Events:** `pdx-preview-error` → `detail: { entry: FileEntry; reason: 'read' | 'limit' | 'decode' | 'format' }` — A read, size check or decoder failed. Cancelled reads are silent.

**Renders:** roles `status`

**Slot:** `pdfView` — Inline viewer for PDF bytes, mounted when the user requests it.

**Parts:** `[data-part="previewImage"]` — Image or thumbnail.; `[data-part="previewIcon"]` — File type icon.; `[data-part="previewName"]` — File name.; `[data-part="previewDetails"]` — Format, size and date when available.; `[data-part="previewOpen"]` — The link or button that opens a PDF.; `[data-part="previewPdf"]` — Expand or close the embedded PDF viewer.; `[data-part="previewRead"]` — Request the content or retry a failed read.; `[data-part="previewText"]` — Literal text.; `[data-part="previewAudio"]` — Audio player.; `[data-part="previewVideo"]` — Video player.; `[data-part="previewError"]` — Permission or content error.; `[data-part="previewEmpty"]` — No current entry.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Review a local attachment** — Try the sample, then pick an image, a plain text note, a PDF or a media clip. A PDF opens in a new tab. Removing your file restores the sample.

```html
<div class="attachments">
  <pdx-file-upload label="Choose a replacement" ::value="files" />
  <pdx-file-preview :file="files[0] ?? sample" />
</div>
<p class="pdx-txt-small pdx-ink-muted">
  For a preview on each upload row, add <code>show-preview</code> to File Upload.
</p>
```

```js
import { onMount } from '@pdxui/core';

let files = $signal<File[]>([]);
let sample = $signal<File | null>(null);
onMount(() => {
  sample = new File(['Order 184 · Collection note\n\nUse the south entrance.\nAsk for the receiving team at desk 3.'], 'collection.txt', { type: 'text/plain' });
});
```

**Check a delivery before signing** — Preview the four-page PDF here or open it in a new tab. Switch to the local copy to check it before upload. The CSV stays plain text, including the angle brackets.

```html
<div class="demo-row">
  <button type="button" class="pdx-outline" :aria-pressed="String(!local && selected === report)" @click="choose(report)">Stored PDF</button>
  <button type="button" class="pdx-outline" :aria-pressed="String(!!local)" @click="openCopy()">Local copy</button>
  <button type="button" class="pdx-outline" :aria-pressed="String(!local && selected === sheet)" @click="choose(sheet)">Delivery CSV</button>
</div>
<pdx-file-preview :entry="selected" :file="local" :provider="storage">
  @snippet pdfView(source, name, onError) {
    @defer (immediate) {
      <pdx-pdf-viewer :engine="engine" :src="source" :filename="name" :label="name" @pdx-error="onError()" />
    }
  }
</pdx-file-preview>
```

```js
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import type { FileEntry } from '@pdxui/ui/file-provider';
import { samplePdf } from '../comp-pdf-viewer/sample-pdf.pdx';

const engine = createPdfjsEngine();
const bytes = new Blob([new Uint8Array(samplePdf())], { type: 'application/pdf' });
const report: FileEntry = { path: '/delivery.pdf', name: 'delivery.pdf', kind: 'file', mime: 'application/pdf' };
const sheet: FileEntry = { path: '/items.csv', name: 'items.csv', kind: 'file', mime: 'text/csv' };
const storage = createMemoryFileProvider({ entries: [
  { path: report.path, content: bytes, mime: report.mime },
  { path: sheet.path, content: 'Warehouse,Cartons,Status\nEast,24,<pending>\nNorth,12,Received', mime: sheet.mime },
] });
let local = $signal<File | null>(null);
let selected = $signal(report);
function openCopy() {
  local = new File([bytes], report.name, { type: 'application/pdf' });
}
function choose(document: FileEntry) {
  local = null;
  selected = document;
}
```

**Review a delivery folder** — Open the dispatch note. The first request fails on purpose. Try again, then inspect the restricted invoice and the archive. Watch which selections actually read data.

```html
<div class="demo-row">
  @for (documents as doc; track doc.path) {
    <pdx-button :variant="current.path === doc.path ? 'primary' : 'outline'" @click="current = doc">{{ doc.name }}</pdx-button>
  }
</div>
<pdx-file-preview :provider="provider" :entry="current" />
<output>Content requests: {{ reads }}</output>
```

```js
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import type { FileEntry, FileProvider } from '@pdxui/ui/file-provider';

const documents: FileEntry[] = [
  { path: '/dispatch.txt', name: 'dispatch.txt', kind: 'file', mime: 'text/plain' },
  { path: '/invoice.pdf', name: 'invoice.pdf', kind: 'file', mime: 'application/pdf', permissions: { read: false, write: false, delete: false } },
  { path: '/photos.zip', name: 'photos.zip', kind: 'file', mime: 'application/zip' },
];
let current = $signal(documents[0]);
let reads = $signal(0);
const storage = createMemoryFileProvider({
  entries: [{ path: '/dispatch.txt', content: 'Dispatch approved · 24 cartons ready for pickup.', mime: 'text/plain' }],
});
const provider: FileProvider = {
  ...storage,
  async download(path, options) {
    reads += 1;
    if (reads === 1) throw new Error('Temporary outage');
    return storage.download(path, options);
  },
};
```

