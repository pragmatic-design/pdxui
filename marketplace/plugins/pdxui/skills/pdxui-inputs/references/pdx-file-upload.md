### `<pdx-file-upload>`

Drag-and-drop or browse to upload.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `accept` | `accept` | string | `''` | Accepted file types (the input accept attribute). |
| `multiple` | `multiple` | boolean | `false` | Allow selecting more than one. |
| `maxSize` | `maxsize` | number | `0` | Maximum file size in bytes. |
| `maxFiles` | `maxfiles` | number | `0` | Maximum number of files. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `label` | `label` | string | `''` | The dropzone's text and name. Empty: the file-upload.drop component string. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `auto` | `auto` | boolean | `false` | Upload immediately on selection. |
| `action` | `action` | string | `''` | URL to upload files to. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the dropzone's size. |
| `value` | — | File[] | `[]` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `addFiles(files)` | Put files through the checks a drop goes through: each refusal emits `pdx-error` and is shown in the list. |
| `removeFile(index)` | Remove the file at this index, aborting its upload when one is running, and move focus off the row it deletes. |
| `uploadAll()` | Start uploading every file still pending; those uploading, done or failed are left alone. |
| `clear()` | Clears the value. |

**Events:** `pdx-error` → `detail: { file: File; error: string }` — Fired when an error occurs.; `pdx-progress` → `detail: { file: File; percent: number }` — Fired on `pdx-progress`.; `pdx-remove` → `detail: { file: File; index: number }` — Fired when an item is removed.; `pdx-select` → `detail: { files: File[] }` — Fired when an item is selected.; `pdx-success` → `detail: { file: File; response: unknown }` — Fired on `pdx-success`.; `pdx-upload` → `detail: { file: File }` — Fired on `pdx-upload`.; `value-change` → `detail: { value: File[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `button` · `list` · `listitem` · `progressbar` · `status`

**Slot:** `file` — Renders one file in the list: a snippet `file(file, status, progress)`.

**States:** `:state(disabled)` — `disabled` is set.; `:state(dragover)` — A drag is over the drop zone.

**Parts:** `[data-part="root"]` — The frame: the drop zone, the refusals and the list.; `[data-part="dropzone"]` — The `role="button"` area a file is dropped on, or clicked to browse.; `[data-part="list"]` — The `role="list"` of the files it holds; busy while one uploads.; `[data-part="file"]` — A file of the list.; `[data-part="remove"]` — A file's remove button.; `[data-part="progress"]` — A file's `role="progressbar"`, while it uploads.

**Tokens:** `--pdx-file-upload-bg-dragover`; `--pdx-file-upload-border-color-dragover`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Drop files or click the zone to browse. Selected file names shown below.

```html
<pdx-file-upload @pdx-select="onSelect" />
```

```js
function onSelect(e) {
  const names = e.detail.files.map(f => f.name);
  selectedFiles = names.join(', ') || 'None';
}
```

**After a drop** — What the field shows once files are in it: images with their thumbnail, any other file with its type, each with its size and a remove button; and a file the checks refuse, said under the zone and not added. The page puts four files in it as a drop would (`addFiles()`), one over the 1 MB limit. Uploading draws a progress bar on each file while it sends to `action`; this static site has no server to send to.

```html
<pdx-file-upload multiple max-size="1048576" action="/api/upload"></pdx-file-upload>
```

```js
// The same checks as a drop: a refused file is said, not added
uploadEl.addFiles([mountainsSvg, sunsetSvg, invoicePdf, bigVideo]);
```

**Image Only** — Accept only images with `accept="image/*"`. Multiple files allowed. Image thumbnails are generated automatically from file previews.

```html
<pdx-file-upload accept="image/*" multiple
  @pdx-select="onImageSelect" />
```

**Size Limit** — Max 2 MB per file. A file over the limit is refused: the component lists it under the zone (and announces it), and emits `pdx-error` for your app to react.

```html
<pdx-file-upload :max-size="2097152"
  @pdx-error="onError" />
```

```js
function onError(e) {
  errorMsg = e.detail.file.name + ': ' + e.detail.error;
}
```

**Max Files** — Limit to 3 files maximum. Files over the limit are listed under the zone as refused, each with a `pdx-error`. Removing a file moves focus to the next file's remove button.

```html
<pdx-file-upload multiple :max-files="3" />
```

**Custom Label** — Custom drop zone text and restricted file types via `accept`.

```html
<pdx-file-upload label="Drop your documents here"
  accept=".pdf,.doc,.docx" />
```

**Sizes** — 3 drop zone sizes: sm, default, lg. _(from the live demo)_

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
<pdx-file-upload disabled />
```

