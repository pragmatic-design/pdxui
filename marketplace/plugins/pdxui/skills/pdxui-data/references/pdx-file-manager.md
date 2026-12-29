### `<pdx-file-manager>`

A folder's files over a provider: browse, upload, rename, delete, or pick files.

The `file-picker` block shows the folder tree unless `:show-tree="false"`.
Add `manage` to edit your provider. The in-memory sample allows edits.
Cancel discards the choice, while a
completed folder or file operation persists. Enforce permissions on the server.

Use a `FileProvider` from `@pdxui/ui/file-provider` to adapt your backend.
For example, implement `list(path)` with a folder query returning a
`FileListing` and `stat(path)` with a lookup returning one `FileEntry`.
A DataSource can back that query, provided you map your IDs to stable paths
and return all children of the requested folder. Implement `createFolder(path)`
and `rename(path, name)` with commands returning the resulting entry,
`move(paths, to)` and `remove(paths)` with commands that resolve after commit.
Use `upload(path, file, options)` for the file stream and `download(path, options)`
for a blob or a URL. Reuse the same provider in the dialog and the main view.
Call `refresh()` on an open manager after writes from another client.

For a modal, copy `file-picker` with `npx pdx add file-picker`. Pass the editor's
provider, filter, initial path and optional multiple or preview flags. Commit
`$event.detail.entries` on `@pdx-pick`. Closing the dialog discards the draft selection.

For a single stored attachment outside the browser, use `pdx-file-preview` with the same provider and entry.

**Preview permissions.** Use `show-preview` with a FileProvider. A read-only
file can be previewed. For metadata only, return `permissions: { read: false,
write: false, delete: false }`, enforce access on the server and call
`refresh()` after a change. For text and media return a Blob and respect
the download signal and byte limit. See Providers for limits and URL ownership.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `provider` | — | FileProvider \| null | `null` | Where the files are: a `FileProvider`. A property, not an attribute. |
| `concurrency` | `concurrency` | number | `3` | Maximum simultaneous file sends. Positive integer, defaults to three. |
| `filter` | `filter` | string | `''` | The files shown, an `accept` list: extensions (`.pdf`), `image/*`, media types. Folders always show. |
| `selectionMode` | `selectionmode` | 'single' \| 'multiple' | `'multiple'` | `multiple` (the default) or `single`. |
| `pick` | `pick` | boolean | `false` | A picker: no rename, delete or upload, and Choose emits `pdx-pick`. |
| `manage` | `manage` | boolean | `false` | Keep management tools available while picking. Provider permissions still apply. |
| `label` | `label` | string | `''` | The list's accessible name. Empty: the file-manager.label component string, «Files». |
| `showTree` | `showtree` | boolean | `true` | The folder tree beside the files; `show-tree="false"` leaves it out. |
| `showPreview` | `showpreview` | boolean | `false` | A pane showing the entry selected: an image's picture, a way to open a PDF, the entry's details. |
| `path` | `path` | string | `'/'` | The folder shown: a double click or Enter on a folder, a crumb and Backspace write it. |
| `selected` | — | string[] | `[]` | The paths of the entries selected. |
| `view` | `view` | 'details' \| 'icons' | `'details'` | `details`, a row per entry with its size and date, or `icons`, a grid of tiles. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `refresh()` | List the folder shown again: after a change the provider made elsewhere. |

**Events:** `path-change` → `detail: { value: string }` — Fired when the component writes `path`. Does not bubble.; `pdx-open` → `detail: { entry: FileEntry }` — A file was opened, a double click or Enter, outside `pick`.; `pdx-pick` → `detail: { entries: FileEntry[] }` — Files were chosen, with `pick`: Choose, or a double click on a file.; `selected-change` → `detail: { value: string[] }` — Fired when the component writes `selected`. Does not bubble.; `view-change` → `detail: { value: 'details' | 'icons' }` — Fired when the component writes `view`. Does not bubble.

**Renders:** roles `alert` · `group` · `listbox` · `option` · `region` · `status` · `toolbar`

**States:** `:state(loading)` — Matched with `:state(loading)`.; `:state(pick)` — Matched with `:state(pick)`.

**Parts:** `[data-part="toolbar"]` — The element reached as `[data-part="toolbar"]`.; `[data-part="newFolder"]` — The element reached as `[data-part="newFolder"]`.; `[data-part="upload"]` — The element reached as `[data-part="upload"]`.; `[data-part="picker"]` — The element reached as `[data-part="picker"]`.; `[data-part="rename"]` — The element reached as `[data-part="rename"]`.; `[data-part="delete"]` — The element reached as `[data-part="delete"]`.; `[data-part="views"]` — The element reached as `[data-part="views"]`.; `[data-part="viewIcons"]` — The element reached as `[data-part="viewIcons"]`.; `[data-part="viewDetails"]` — The element reached as `[data-part="viewDetails"]`.; `[data-part="search"]` — The element reached as `[data-part="search"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="tree"]` — The element reached as `[data-part="tree"]`.; `[data-part="main"]` — The element reached as `[data-part="main"]`.; `[data-part="breadcrumb"]` — The element reached as `[data-part="breadcrumb"]`.; `[data-part="error"]` — The element reached as `[data-part="error"]`.; `[data-part="progress"]` — The element reached as `[data-part="progress"]`.; `[data-part="area"]` — The element reached as `[data-part="area"]`.; `[data-part="columns"]` — The element reached as `[data-part="columns"]`.; `[data-part="sort"]` — The element reached as `[data-part="sort"]`.; `[data-part="files"]` — The element reached as `[data-part="files"]`.; `[data-part="entry"]` — The element reached as `[data-part="entry"]`.; `[data-part="entryIcon"]` — The element reached as `[data-part="entryIcon"]`.; `[data-part="entryName"]` — The element reached as `[data-part="entryName"]`.; `[data-part="entrySize"]` — The element reached as `[data-part="entrySize"]`.; `[data-part="entryModified"]` — The element reached as `[data-part="entryModified"]`.; `[data-part="renameInput"]` — The element reached as `[data-part="renameInput"]`.; `[data-part="empty"]` — The element reached as `[data-part="empty"]`.; `[data-part="pickBar"]` — The element reached as `[data-part="pickBar"]`.; `[data-part="count"]` — The element reached as `[data-part="count"]`.; `[data-part="choose"]` — The element reached as `[data-part="choose"]`.; `[data-part="confirm"]` — The element reached as `[data-part="confirm"]`.; `[data-part="menu"]` — The element reached as `[data-part="menu"]`.; `[data-part="status"]` — The element reached as `[data-part="status"]`.; `[data-part="preview"]` — The element reached as `[data-part="preview"]`.; `[data-part="previewError"]` — The element reached as `[data-part="previewError"]`.

**Tokens:** `--pdx-file-manager-height`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `EntrySort { key: SortKey; descending: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Browse and change** — Open Brand and select mark.svg, or select meeting-notes.txt and press Preview. Payroll is listed for reference but its contents are restricted. Archive allows reading only. Upload a PDF to open it in a new tab, or a short audio or video file to preview it on demand. Files stay in memory until you leave the page. Double-click to open, Backspace to go up, F2 to rename, Delete to ask for confirmation. Drag onto a folder to move files.

```html
<pdx-file-manager show-preview :provider="provider" ::path="path" ::selected="selected" @pdx-open="onOpen($event)"></pdx-file-manager>
<div class="demo-row">
  <p class="pdx-txt-small">Folder: <code>{{ path }}</code></p>
  <p class="pdx-txt-small">Selected: <strong>{{ selected.length }}</strong></p>
  <p class="pdx-txt-small">Last opened: <strong>{{ lastOpened || '—' }}</strong></p>
</div>
```

```js
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import type { FileEntry } from '@pdxui/ui/file-provider';

const locked = { write: false, delete: false };
// A picture the preview pane can draw.
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" rx="12" fill="#2051d8"/><circle cx="60" cy="40" r="22" fill="#f5c542"/></svg>';
const provider = createMemoryFileProvider({
  entries: [
    { path: '/Contracts/' },
    { path: '/Contracts/acme-2026.txt', content: 'Approved for review', mime: 'text/plain' },
    { path: '/Contracts/globex-renewal.txt', content: 'Approved for review', mime: 'text/plain' },
    { path: '/Invoices/' },
    { path: '/Invoices/INV-2041.txt', content: 'Approved for review', mime: 'text/plain' },
    { path: '/Invoices/INV-2042.txt', content: 'Approved for review', mime: 'text/plain' },
    { path: '/Brand/' },
    { path: '/Brand/mark.svg', content: MARK, mime: 'image/svg+xml' },
    { path: '/Brand/palette.txt', content: 'primary: #2051d8', mime: 'text/plain' },
    { path: '/Archive/', permissions: locked },
    { path: '/Archive/2024-report.txt', content: 'Approved for review', mime: 'text/plain', permissions: locked },
    { path: '/payroll.txt', mime: 'text/plain', permissions: { ...locked, read: false } },
    { path: '/meeting-notes.txt', content: 'Thursday: move the launch', mime: 'text/plain' },
  ],
});

let path = $signal('/');
let selected = $signal<string[]>([]);
let lastOpened = $signal('');

function onOpen(e: CustomEvent<{ entry: FileEntry }>): void {
  lastOpened = e.detail.entry.name;
}
```

**Attach files without leaving the draft** — Choose a single cover image or attach several documents with Ctrl or Shift. Both dialogs share the Campaign folder. Manage folders or upload files without leaving the draft. File operations persist even if you cancel the choice. Bind a FileProvider to forward list, createFolder, rename and move to your backend. Escape and Cancel leave the previous choices intact. Copy this dialog with `npx pdx add file-picker` and pass the same provider as your editor.

```html
<div class="demo-row">
  <app-file-picker :provider="store" filter="image/*" label="Choose cover" manage preview @pdx-pick="cover = $event.detail.entries[0].name" />
  <output>{{ cover }}</output>
</div>
<div class="demo-row">
  <app-file-picker :provider="store" filter=".txt,.csv" label="Attach documents" multiple preview manage @pdx-pick="attach($event)" />
  <output>{{ attachments }}</output>
</div>
```

```js
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import type { FileEntry } from '@pdxui/ui/file-provider';

const store = createMemoryFileProvider({ entries: [
  { path: '/cover.svg', mime: 'image/svg+xml', content: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><circle cx="80" cy="45" r="36" fill="#287569"/></svg>' },
  { path: '/Campaign/' },
  { path: '/Campaign/poster.svg', mime: 'image/svg+xml', content: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#287569"/><circle cx="80" cy="45" r="28" fill="#f3d9a0"/></svg>' },
  { path: '/Campaign/outline.txt', mime: 'text/plain', content: 'Autumn campaign' },
  { path: '/brief.txt', mime: 'text/plain', content: 'Spring issue' },
  { path: '/sales.csv', mime: 'text/csv', content: 'Region,Orders\nEast,24' },
] });
let cover = $signal('No cover selected');
let attachments = $signal('No attachments');
function attach(event: CustomEvent<{ entries: FileEntry[] }>) {
  attachments = event.detail.entries.map(file => file.name).join(', ');
}
```

**Resume a download** — Choose a report or double-click it. The local provider pauses after the first block. Resume keeps those bytes. Cancel discards them.

```html
<pdx-file-manager :provider="provider" pick selection-mode="single" show-tree="false" @pdx-pick="pick($event)" />
<div class="receipt">
  <strong>{{ name || 'Choose a report' }}</strong>
  <progress aria-label="Received bytes" :value="received" :max="total || 1"></progress>
  <output data-bytes aria-live="polite">{{ state }} · {{ received }} / {{ total }} bytes</output>
  <div class="demo-row">
    <pdx-button size="sm" :disabled="state !== 'Paused'" @click="receive(false)">Resume download</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!name" @click="cancel()">Cancel</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="state !== 'Ready'" @click="save()">Save file</pdx-button>
  </div>
</div>
```

```js
import { createChunkTransfer, onDestroy, saveBlob } from '@pdxui/core';
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';

const provider = createMemoryFileProvider({ entries: [
  { path: '/orders.csv', content: 'order,total\nA,25\nB,50\n', mime: 'text/csv' },
  { path: '/items.csv', content: 'item,count\nPens,25\nPaper,40\n', mime: 'text/csv' },
] });
let name = $signal('');
let received = $signal(0);
let total = $signal(0);
let state = $signal('Waiting');
let version = null;
let job = null;
let owner = null;
const parts: Blob[] = [];

function cancel() {
  owner?.abort();
  owner = null;
  parts.length = 0;
  job = null;
  version = null;
  name = '';
  received = 0;
  total = 0;
  state = 'Cancelled';
}
onDestroy(cancel);

async function pick(event) {
  cancel();
  const entry = event.detail.entries[0];
  if (!entry) return;
  name = entry.name;
  state = 'Opening';
  const session = new AbortController();
  owner = session;
  try {
    const blob = await provider.download(entry.path, { signal: session.signal });
    if (session.signal.aborted) return;
    // The local provider has the complete immutable file. For HTTP supply
    // readByteRange(url, range, etag) instead of slicing this snapshot.
    version = blob;
    total = blob.size;
    job = createChunkTransfer(blob.size, { chunkSize: 8 });
    await receive(true);
  } catch (error) {
    if (!session.signal.aborted) state = error.message;
  }
}

async function receive(interrupt) {
  const session = new AbortController();
  owner = session;
  state = 'Receiving';
  try {
    await job.run(async ({ start, end }) => {
      if (interrupt && start > 0) {
        session.abort();
        session.signal.throwIfAborted();
      }
      const part = version.slice(start, end);
      parts.push(part);
      return start + part.size;
    }, session.signal);
    if (owner === session) state = 'Ready';
  } catch (error) {
    if (owner === session) state = session.signal.aborted ? 'Paused' : error.message;
  } finally {
    if (owner === session) received = job.loaded();
  }
}

function save() {
  saveBlob(new Blob(parts, { type: 'text/csv' }), name);
}
```

**Pick a file** — With `pick` it is a picker: no rename, delete or upload, and Choose (or a double click on a file) emits `pdx-pick`. `filter="image/*"` shows the images and every folder. Ctrl or Shift picks several; `selection-mode="single"` would take one at a time. `show-tree="false"` leaves the folder tree out, for a picker in a small space.

```html
<pdx-file-manager :provider="provider" pick filter="image/*" view="icons" show-tree="false" @pdx-pick="onPick($event)"></pdx-file-manager>
<p class="pdx-txt-small">Picked: <strong>{{ picked || '—' }}</strong></p>
```

```js
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import type { FileEntry } from '@pdxui/ui/file-provider';

const provider = createMemoryFileProvider({
  entries: [
    { path: '/Avatars/' },
    { path: '/Avatars/maria.png', content: 'png', mime: 'image/png' },
    { path: '/Avatars/luca.jpg', content: 'jpg', mime: 'image/jpeg' },
    { path: '/banner.webp', content: 'webp', mime: 'image/webp' },
    { path: '/logo.svg', content: '<svg/>', mime: 'image/svg+xml' },
    { path: '/brief.pdf', content: 'pdf', mime: 'application/pdf' },
  ],
});

let picked = $signal('');

function onPick(e: CustomEvent<{ entries: FileEntry[] }>): void {
  picked = e.detail.entries.map((f) => f.path).join(', ');
}
```

