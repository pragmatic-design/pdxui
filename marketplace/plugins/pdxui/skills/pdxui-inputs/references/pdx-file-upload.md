### `<pdx-file-upload>`

Drag-and-drop or browse to upload; an image can be edited before it is added.

**Review before sending.** Set `show-preview` to let people inspect a pending
file in its row. The viewer is loaded on first use. Opening a preview never
starts an upload. Leave `auto` off if the user must approve files before
calling `uploadAll()`. For a detached viewer bind the File to `pdx-file-preview`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `accept` | `accept` | string | `''` | Accepted file types (the input accept attribute). |
| `multiple` | `multiple` | boolean | `false` | Allow selecting more than one. |
| `showPreview` | `showpreview` | boolean | `false` | Offer an inline preview before upload. The pane loads only on first use. |
| `maxSize` | `maxsize` | number | `0` | Maximum file size in bytes. |
| `maxFiles` | `maxfiles` | number | `0` | Maximum number of files. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `label` | `label` | string | `''` | The dropzone's text and name. Empty: the file-upload.drop component string. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `auto` | `auto` | boolean | `false` | Upload immediately on selection. |
| `concurrency` | `concurrency` | number | `3` | Maximum simultaneous file sends. Positive integer, defaults to three. |
| `action` | `action` | string | `''` | URL to upload files to. |
| `uploader` | — | FileUploader \| null | `null` | Uploads each file in place of the POST to `action`: `(file, { relativePath, onProgress, signal })` returning a promise. A rejection with an `Error` shows its message on the row. A property, not an attribute. |
| `pasteable` | `pasteable` | boolean | `true` | Files pasted while the focus is in the component (a screenshot, say) are added as a drop's are. |
| `directory` | `directory` | boolean | `false` | The picker opens a folder, and a dropped folder is read with everything in it; each file keeps its path. |
| `edit` | `edit` | boolean \| ImageEditorTool[] | `false` | Each image picked is edited in a `pdx-image-editor`, in a dialog, before it is added: Apply adds the edit, Cancel or Escape the image as picked. `edit` as the attribute offers every tool; an array, as a property, those tools (`['crop', 'rotate']` for an avatar). `max-size` is checked on the edited file. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the dropzone's size. |
| `value` | — | File[] | `[]` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `addFiles(files)` | Put files through the checks a drop goes through: each refusal emits `pdx-error` and is shown in the list. A file picked in a folder (`webkitRelativePath`) keeps its path. |
| `removeFile(index)` | Remove the file at this index, aborting its upload when one is running, and move focus off the row it deletes. |
| `uploadAll()` | Start uploading every file still pending; those uploading, done or failed are left alone. |
| `retryFile(index)` | Retry only the failed file at this index. Pending, running and successful files are untouched. |
| `clear()` | Clears the value. |

**Events:** `pdx-error` → `detail: { file: File; error: string; relativePath: string; files?: File[] }` — Fired when an error occurs.; `pdx-progress` → `detail: { file: File; percent: number; relativePath: string }` — Fired on `pdx-progress`.; `pdx-remove` → `detail: { file: File; index: number; relativePath: string }` — Fired when an item is removed.; `pdx-select` → `detail: { files: File[]; relativePaths: string[] }` — Fired when an item is selected.; `pdx-success` → `detail: { file: File; response: unknown; relativePath: string }` — Fired on `pdx-success`.; `pdx-upload` → `detail: { file: File; relativePath: string }` — Fired on `pdx-upload`.; `value-change` → `detail: { value: File[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `button` · `list` · `listitem` · `progressbar` · `region` · `status`

**Slot:** `file` — Renders one file in the list: a snippet `file(file, status, progress)`.; `dropzone` — Renders the drop area's content in place of its icon, label and hint: a snippet `dropzone(dragging, disabled, directory)`, drawn again while a file is over the area, and with `directory` true when it takes folders. The area around it — its button role, keyboard, drop and paste handling and the `dropzone` part — stays the component's.

**States:** `:state(disabled)` — `disabled` is set.; `:state(dragover)` — A drag is over the drop zone.

**Parts:** `[data-part="root"]` — The frame: the drop zone, the refusals and the list.; `[data-part="dropzone"]` — The `role="button"` area a file is dropped on, or clicked to browse.; `[data-part="list"]` — The `role="list"` of the files it holds; busy while one uploads.; `[data-part="file"]` — A file of the list.; `[data-part="previewToggle"]` — With show-preview, the button to inspect the local file.; `[data-part="preview"]` — The open attachment pane.; `[data-part="remove"]` — A file's remove button.; `[data-part="progress"]` — A file's `role="progressbar"`, while it uploads.; `[data-part="editDialog"]` — With `edit`, the dialog an image is edited in before it is added.; `[data-part="editor"]` — The `pdx-image-editor` in it.; `[data-part="editCancel"]` — Its Cancel button: the picked image is added as it is.; `[data-part="editApply"]` — Its Apply button: the edited image is added in its place.

**Tokens:** `--pdx-file-upload-bg`; `--pdx-file-upload-bg-dragover`; `--pdx-file-upload-border-color`; `--pdx-file-upload-border-color-dragover`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `Admission { added: Picked[]; refused: { name: string; reason: string; file?: File; files?: File[]; relativePath: string }[] }` · `FileUploaderOptions { relativePath: string; signal: AbortSignal }` · `Picked { file: File; relativePath: string }` · `Arrival { folder: string; items: Picked[]; unreadable?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Drop files or click the zone to browse. Selected file names shown below.

```html
<div class="demo-stack">
  <pdx-file-upload @pdx-select="onSelect"></pdx-file-upload>
  <div class="result-box">
    <span class="pdx-txt-small pdx-ink-muted">Selected: </span>
    <span class="pdx-txt-small">{{ selectedFiles }}</span>
  </div>
</div>
```

```js
let selectedFiles = $signal('None');

function onSelect(e) {
  const names = e.detail.files.map(f => f.name);
  selectedFiles = names.join(', ') || 'None';
}
```

**Upload in batches** — Two files can send at once. Try three samples or drop your own files. The local receiver interrupts the first sample after four bytes. Remove a row to cancel that file.

```html
<div class="demo-row">
  <pdx-button size="sm" @click="sample()">Try three files</pdx-button>
  <pdx-button size="sm" variant="outline" @click="cancel()">Cancel all</pdx-button>
</div>
<pdx-file-upload multiple auto concurrency="2" max-size="1048576" label="Local transfer · up to 1 MB" :uploader="send" :ref="zone" @pdx-remove="removed($event)" />
<div class="demo-row">
  <output data-sends aria-live="polite">{{ active }} active · {{ completed }} delivered</output>
  @if (stopped) {
    <pdx-button size="sm" variant="outline" @click="resume()">Resume from byte 4</pdx-button>
  }
</div>
<div class="pdx-txt-small pdx-ink-muted" data-receipt>{{ receipt }}</div>
```

```js
import { createChunkTransfer } from '@pdxui/core';

let zone = $signal(null);
let active = $signal(0);
let completed = $signal(0);
let stopped = $signal(false);
let receipt = $signal('Files stay in this tab.');
let first: File | null = null;
const jobs = new WeakMap();

function cancel() {
  zone.clear();
  first = null;
  stopped = false;
  completed = 0;
  receipt = 'Queue cleared';
}

function sample() {
  cancel();
  first = new File(['ABCDEFGHIJKL'], 'brief.txt');
  receipt = 'Waiting for acknowledgements';
  zone.addFiles([first, new File(['123456789012'], 'costs.csv'), new File(['abcdefghijkl'], 'notes.txt')]);
}

function removed(event) {
  if (event.detail.file === first) {
    first = null;
    stopped = false;
    receipt = 'Sample removed';
  }
}

function resume() {
  stopped = false;
  zone.retryFile(zone.value.indexOf(first));
}

async function send(file, { signal, onProgress }) {
  let job = jobs.get(file);
  if (!job) {
    job = createChunkTransfer(file.size, { chunkSize: Math.max(4, Math.ceil(file.size / 4)) });
    jobs.set(file, job);
  }
  const restart = job.loaded();
  active++;
  try {
    await job.run(async ({ start, end }) => {
      onProgress(Math.round(start * 100 / file.size));
      // Simulated transport latency. Drop its timer and listener on cancellation.
      await new Promise<void>((resolve, reject) => {
        function abort() { clearTimeout(timer); reject(signal.reason); }
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, 350);
        signal.addEventListener('abort', abort, { once: true });
      });
      signal.throwIfAborted();
      if (first === file && !restart && start === 4) {
        stopped = true;
        receipt = 'brief.txt · 4 of 12 bytes confirmed';
        throw new Error('Connection interrupted. Resume the remaining 8 bytes.');
      }
      const bytes = await file.slice(start, end).arrayBuffer();
      return start + bytes.byteLength;
    }, signal);
    signal.throwIfAborted();
    completed++;
    if (file === first) receipt = 'brief.txt · 12 of 12 bytes confirmed · resumed at ' + restart;
  } finally {
    active--;
  }
}
```

**After a drop** — Choose Preview beside a photo or the visit notes. Press Escape to close the pane. Files stay on this device. The fourth file exceeds the 1 MB upload limit and is rejected before it reaches the list.

```html
<pdx-file-upload multiple show-preview max-size="1048576" label="Attachments" :ref="zone"></pdx-file-upload>
```

```js
import { onMount } from '@pdxui/core';

let zone = $signal(null);

/** A small picture, as a file the reader could have dropped. */
function picture(name, sky, ground) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><rect width="64" height="48" fill="${sky}"/><path d="M0 48 22 20l12 14 8-8 22 22z" fill="${ground}"/></svg>`;
  return new File([svg], name, { type: 'image/svg+xml' });
}

onMount(() => {
  requestAnimationFrame(() => {
    if (!zone) return;
    zone.addFiles([
      picture('mountains.svg', '#bfdbfe', '#475569'),
      picture('sunset.svg', '#fed7aa', '#7c2d12'),
      new File(['South entrance\nCheck lighting and replace the old sign before Friday.'], 'visit.txt', { type: 'text/plain' }),
      new File([new Uint8Array(3 * 1024 * 1024)], 'site-visit.mp4', { type: 'video/mp4' }),
    ]);
  });
});
```

**Image Only** — Accept only images with `accept="image/*"`. Multiple files allowed. Image thumbnails are generated automatically from file previews.

```html
<div class="demo-stack">
  <pdx-file-upload accept="image/*" multiple @pdx-select="onImageSelect"></pdx-file-upload>
  <div class="result-box">
    <span class="pdx-txt-small pdx-ink-muted">Images: </span>
    <span class="pdx-txt-small">{{ imageFiles }}</span>
  </div>
</div>
```

```js
let imageFiles = $signal('None');

function onImageSelect(e) {
  const names = e.detail.files.map(f => f.name);
  imageFiles = names.join(', ') || 'None';
}
```

**Edit before upload** — With `edit`, each image picked opens in `<pdx-image-editor>`, in a dialog, before it is added: Apply adds the edit under the picked name, Cancel or Escape the image as it was. As an attribute it offers every tool; as an array, those tools. Here an avatar: crop and rotate only, and `max-size` of 200 KB checked on the edited file, so a large photo cropped small is taken. The editor and the dialog load the first time an image is edited.

```html
<div class="demo-stack">
  <pdx-file-upload accept="image/*" :edit="avatarTools" max-size="204800" label="Drop your photo, or click to pick it"
    @pdx-select="onSelect" @pdx-error="onError"></pdx-file-upload>
  <div class="result-box">
    <span class="pdx-txt-small pdx-ink-muted">Held: </span>
    <span class="pdx-txt-small">{{ held }}</span>
  </div>
</div>
```

```js
const avatarTools = ['crop', 'rotate'];
let held = $signal('None');

async function onSelect(e) {
  const out = [];
  for (const file of e.detail.files) {
    const bitmap = await createImageBitmap(file);
    out.push(`${file.name} · ${bitmap.width}×${bitmap.height} · ${Math.round(file.size / 1024)} KB`);
    bitmap.close();
  }
  held = out.join(', ') || 'None';
}

function onError(e) {
  held = `${e.detail.file.name}: ${e.detail.error}`;
}
```

**Size Limit** — Max 2 MB per file. A file over the limit is refused: the component lists it under the zone (and announces it), and emits `pdx-error` for your app to react.

```html
<div class="demo-stack">
  <pdx-file-upload :max-size="2097152" @pdx-error="onError" @pdx-select="onSizeSelect"></pdx-file-upload>
  @if (errorMsg) {
    <div class="error-box">
      <span class="pdx-txt-small pdx-ink-muted">Last pdx-error: </span>
      <span class="pdx-txt-small">{{ errorMsg }}</span>
    </div>
  }
  @if (sizeFiles) {
    <div class="result-box">
      <span class="pdx-txt-small pdx-ink-muted">Accepted: </span>
      <span class="pdx-txt-small">{{ sizeFiles }}</span>
    </div>
  }
</div>
```

```js
let errorMsg = $signal('');
let sizeFiles = $signal('');

function onError(e) {
  errorMsg = e.detail.file.name + ': ' + e.detail.error;
}

function onSizeSelect(e) {
  const names = e.detail.files.map(f => f.name);
  sizeFiles = names.join(', ');
}
```

**Max Files** — Limit to 3 files maximum. Files over the limit are listed under the zone as refused, each with a `pdx-error`. Removing a file moves focus to the next file's remove button.

```html
<div class="demo-stack">
  <pdx-file-upload multiple :max-files="3"></pdx-file-upload>
</div>
```

**Paste from the clipboard** — Copy a screenshot or a file, put the focus on the drop area, and press Ctrl+V: what was pasted goes through the same checks as a drop — here, images only. An image the clipboard gives no name of its own is named `pasted-<date>-<time>.png`, so two screenshots do not share one. `pasteable="false"` leaves pastes to the page.

```html
<div class="demo-stack">
  <pdx-file-upload multiple accept="image/*" label="Paste a screenshot here, or drop images"></pdx-file-upload>
</div>
```

**A whole folder** — With `directory` the picker opens a folder, and a folder dropped on the area is read with everything in it, subfolders included. Each file keeps its path in the folder: the list shows it, the events carry it as `relativePath`, and an upload sends it as the file's name, so the server can rebuild the folder. A folder over `max-files` is refused whole, with one `pdx-error`; here, up to 20 files.

```html
<div class="demo-stack">
  <pdx-file-upload directory multiple :max-files="20"></pdx-file-upload>
</div>
```

**Custom Label** — Custom drop zone text and restricted file types via `accept`.

```html
<div class="demo-stack">
  <pdx-file-upload label="Drop your documents here" accept=".pdf,.doc,.docx"></pdx-file-upload>
</div>
```

**Custom drop area** — The `dropzone(dragging, disabled)` snippet draws what the area shows, in place of its icon, label and hint; it draws again while a file is over the area. The area itself stays the component's: it is still a button, Enter or Space opens the file dialog, a drop still lands, and its name is what the snippet shows. Its colours are tokens set on the host — `--pdx-file-upload-bg`, `--pdx-file-upload-border-color` and their `-dragover` pair — so a page restyles it from its own scoped style. The second upload keeps the default content and changes only the tokens.

```html
<div class="demo-stack">
  <pdx-file-upload class="report-upload" accept=".pdf" max-size="10485760">
    @snippet dropzone(dragging) {
      <span class="report-area">
        <svg class="report-art" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>
        <strong class="report-title">{{ dragging ? 'Release to add your report' : 'Drop your quarterly report' }}</strong>
        <span class="report-browse">or <span class="report-link">browse files</span></span>
        <span class="report-hint">PDF, up to 10 MB</span>
      </span>
    }
  </pdx-file-upload>

  <pdx-file-upload class="invoice-upload" label="Drop invoices here" accept=".pdf,.xml"></pdx-file-upload>
</div>
```

**Sizes** — 3 drop zone sizes: sm, default, lg.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Small</span>
    <pdx-file-upload size="sm" label="Small drop zone"></pdx-file-upload>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Default</span>
    <pdx-file-upload label="Default drop zone"></pdx-file-upload>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Large</span>
    <pdx-file-upload size="lg" label="Large drop zone"></pdx-file-upload>
  </div>
</div>
```

**Disabled** — Non-interactive state. Drop zone is visually muted and ignores clicks and drops.

```html
<div class="demo-stack">
  <pdx-file-upload disabled></pdx-file-upload>
</div>
```

