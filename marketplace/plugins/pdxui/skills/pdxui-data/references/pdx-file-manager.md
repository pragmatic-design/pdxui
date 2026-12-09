### `<pdx-file-manager>`

A folder's files over a provider: browse, upload, rename, delete, or pick files.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `provider` | — | FileProvider \| null | `null` | Where the files are: a `FileProvider`. A property, not an attribute. |
| `filter` | `filter` | string | `''` | The files shown, an `accept` list: extensions (`.pdf`), `image/*`, media types. Folders always show. |
| `selectionMode` | `selectionmode` | 'single' \| 'multiple' | `'multiple'` | `multiple` (the default) or `single`. |
| `pick` | `pick` | boolean | `false` | A picker: no rename, delete or upload, and Choose emits `pdx-pick`. |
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

**Parts:** `[data-part="toolbar"]` — The element reached as `[data-part="toolbar"]`.; `[data-part="newFolder"]` — The element reached as `[data-part="newFolder"]`.; `[data-part="upload"]` — The element reached as `[data-part="upload"]`.; `[data-part="picker"]` — The element reached as `[data-part="picker"]`.; `[data-part="rename"]` — The element reached as `[data-part="rename"]`.; `[data-part="delete"]` — The element reached as `[data-part="delete"]`.; `[data-part="views"]` — The element reached as `[data-part="views"]`.; `[data-part="viewIcons"]` — The element reached as `[data-part="viewIcons"]`.; `[data-part="viewDetails"]` — The element reached as `[data-part="viewDetails"]`.; `[data-part="search"]` — The element reached as `[data-part="search"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="tree"]` — The element reached as `[data-part="tree"]`.; `[data-part="main"]` — The element reached as `[data-part="main"]`.; `[data-part="breadcrumb"]` — The element reached as `[data-part="breadcrumb"]`.; `[data-part="error"]` — The element reached as `[data-part="error"]`.; `[data-part="progress"]` — The element reached as `[data-part="progress"]`.; `[data-part="area"]` — The element reached as `[data-part="area"]`.; `[data-part="columns"]` — The element reached as `[data-part="columns"]`.; `[data-part="sort"]` — The element reached as `[data-part="sort"]`.; `[data-part="files"]` — The element reached as `[data-part="files"]`.; `[data-part="entry"]` — The element reached as `[data-part="entry"]`.; `[data-part="entryIcon"]` — The element reached as `[data-part="entryIcon"]`.; `[data-part="entryName"]` — The element reached as `[data-part="entryName"]`.; `[data-part="entrySize"]` — The element reached as `[data-part="entrySize"]`.; `[data-part="entryModified"]` — The element reached as `[data-part="entryModified"]`.; `[data-part="renameInput"]` — The element reached as `[data-part="renameInput"]`.; `[data-part="empty"]` — The element reached as `[data-part="empty"]`.; `[data-part="pickBar"]` — The element reached as `[data-part="pickBar"]`.; `[data-part="count"]` — The element reached as `[data-part="count"]`.; `[data-part="choose"]` — The element reached as `[data-part="choose"]`.; `[data-part="confirm"]` — The element reached as `[data-part="confirm"]`.; `[data-part="menu"]` — The element reached as `[data-part="menu"]`.; `[data-part="status"]` — The element reached as `[data-part="status"]`.; `[data-part="preview"]` — The element reached as `[data-part="preview"]`.; `[data-part="previewImage"]` — The element reached as `[data-part="previewImage"]`.; `[data-part="previewIcon"]` — The element reached as `[data-part="previewIcon"]`.; `[data-part="previewName"]` — The element reached as `[data-part="previewName"]`.; `[data-part="previewDetails"]` — The element reached as `[data-part="previewDetails"]`.; `[data-part="previewOpen"]` — The element reached as `[data-part="previewOpen"]`.; `[data-part="previewError"]` — The element reached as `[data-part="previewError"]`.; `[data-part="previewEmpty"]` — The element reached as `[data-part="previewEmpty"]`.

**Tokens:** `--pdx-file-manager-height`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `EntrySort { key: SortKey; descending: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Browse and change** — A team's shared files, held by the in-memory provider. Open a folder from the tree, or double-click it, Backspace to go up; F2 renames, Delete asks first. Drag files onto a folder, in the list or in the tree, to move them. "Archive" is read-only: the provider says so in its permissions, and the toolbar turns its actions off and the folder takes no drop. Upload sends through the same provider. A pane previews the file selected: Brand/mark.svg as a picture, a PDF with a way to open it.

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
    { path: '/Contracts/acme-2026.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/Contracts/globex-renewal.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/Invoices/' },
    { path: '/Invoices/INV-2041.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/Invoices/INV-2042.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/Brand/' },
    { path: '/Brand/logo.png', content: 'png', mime: 'image/png' },
    { path: '/Brand/mark.svg', content: MARK, mime: 'image/svg+xml' },
    { path: '/Brand/palette.txt', content: 'primary: #2051d8', mime: 'text/plain' },
    { path: '/Archive/', permissions: locked },
    { path: '/Archive/2024-report.pdf', content: 'pdf', mime: 'application/pdf', permissions: locked },
    { path: '/budget.xlsx', content: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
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

