### `<pdx-image-editor>`

Crop, straighten, turn, flip, resize, colour, annotate and redact an image, and export it; the edit is a model that reopens. A redaction is in the export only: the source is not changed, so keep only the export where what was hidden matters.

Use `toolLabels` for localised captions alongside the icons. Keep `tools` short
for task-specific editors. The toolbar scrolls horizontally on narrow screens.

Select Annotate, then open Layers to pick a caption, lock an item
against canvas manipulation or hide it from preview and export. The final
item is on top. Use the order buttons to move it. Arrow keys move the
selected layer, Alt+arrows resize and brackets rotate. Enter edits text.
Use `palette` for colour presets, `fonts` for available font families
and `tools` to choose which commands to expose. Each layer supports
opacity from 0 to 1. Locking a layer leaves its pixels visible.

Keep the `edits` model as JSON next to the original source. Check a restored
record with `isImageEdits` before assigning it. Include durable sticker
sources and make the same fonts available on the rendering device.
Use `toBlob()` for a flattened image. Hiding an annotation preserves the
original data in the editable project. Use Redact and distribute only
the flattened output for sensitive material.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `src` | `src` | ImageEditorSource \| null | `null` | The image: a URL, or a `Blob` or `File` as a property. Null with `provider` and `path`: the file at `path`. |
| `provider` | — | FileProvider \| null | `null` | Where `save()` writes: over the file at `path` when the provider can replace it and the type is kept (the file written is then the source, and `edits` start again empty), else a copy beside it, `<name> (edited).<ext>`. |
| `path` | `path` | string | `''` | The file's path in `provider`. A save does not change it. |
| `tools` | — | ImageEditorTool[] | `['crop', 'rotate', 'flip', 'resize', 'adjust', 'filter', 'annotate', 'redact']` | The tools offered, in toolbar order: `crop`, `rotate`, `flip`, `resize`, `adjust`, `filter`, `annotate`, `redact`. `['crop']` for an avatar. |
| `stickers` | — | { id: string; label: string; src: string }[] | `[]` | Ready images the annotate panel offers to lay over the image: a logo, a stamp. A URL or a raster data URL (an SVG one is not shown). |
| `palette` | — | string[] | `['#ffffff', '#111827', '#2563eb', '#dc2626', '#f59e0b', '#16a34a']` | Preset swatches for the annotation colour and fill controls. |
| `fonts` | — | string[] | `['sans-serif', 'serif', 'monospace', 'Georgia', 'Verdana']` | Installed typefaces available for text annotations. |
| `redactFill` | `redactfill` | string | `'#000'` | The colour of the redact tool's `fill` regions, painted into the export. |
| `filters` | — | ImageFilterPreset[] | `[...imageFilterPresets]` | The filter presets offered; add one with `[...imageFilterPresets, mine]`. A built-in label is a component string. |
| `aspects` | — | string[] | `['free', 'original', '1:1', '4:3', '3:2', '16:9']` | The crop ratios offered: `free`, `original`, or `w:h`. |
| `aspect` | `aspect` | string | `''` | A ratio the crop is locked to (`'1:1'`); the presets are then hidden. |
| `cropShape` | `cropshape` | 'rect' \| 'circle' | `'rect'` | `circle` draws a round guide and locks the crop to 1:1; the output stays square. |
| `toolLabels` | `toollabels` | boolean | `false` | Show localised tool names next to icons, including in the scrollable phone toolbar. |
| `maxWidth` | `maxwidth` | number | `0` | The output's largest width, keeping its ratio; 0 for none. |
| `maxHeight` | `maxheight` | number | `0` | The output's largest height, keeping its ratio; 0 for none. |
| `type` | `type` | '' \| 'image/png' \| 'image/jpeg' \| 'image/webp' | `''` | The output's type; empty: the source's, PNG when the canvas cannot write that. |
| `quality` | `quality` | number | `0.92` | 0..1, for JPEG and WebP. |
| `label` | `label` | string | `''` | The image's accessible name. Empty: the image-editor.label component string, «Image». |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Zoom and pan only: no tool. |
| `edits` | — | ImageEdits | `emptyEdits()` | What was done to the image, a serializable `ImageEdits`. One set from outside that is not one is refused with `pdx-error`. |
| `tool` | — | ImageEditorTool \| '' | `''` | The tool open, or '' for none. |
| `zoom` | `zoom` | number \| 'fit' | `'fit'` | `fit`, or a factor: 1 is one output pixel per CSS pixel. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toBlob(options?)` | The image with its edits, at full size, as a file of `type` (or the editor's). |
| `save()` | Exports the image, writes it through the provider when there is one, and emits `pdx-save`; what is saved is no longer a step to take back. |
| `undo()` | Takes back the last step. |
| `redo()` | Applies again the last step taken back. |
| `reset()` | Back to no edit: one step, undone as any other. |
| `focus()` | Gives the image the focus. |

**Events:** `edits-change` → `detail: { value: ImageEdits }` — Fired when the component writes `edits`. Does not bubble.; `pdx-error` → `detail: { error: unknown }` — The image could not be read or decoded, an export or a save failed (the history is kept), or an `edits` set from outside was refused.; `pdx-load` → `detail: { width: number; height: number; type: string }` — The image was read: its size upright and its type.; `pdx-save` → `detail: { blob: Blob; entry?: FileEntry }` — `save()` exported the image; with a `provider`, `entry` is the file written.; `tool-change` → `detail: { value: ImageEditorTool | '' }` — Fired when the component writes `tool`. Does not bubble.; `zoom-change` → `detail: { value: number | 'fit' }` — Fired when the component writes `zoom`. Does not bubble.

**Renders:** roles `alert` · `group` · `img` · `listbox` · `option` · `status` · `toolbar`

**States:** `:state(loading)` — The image is being read.; `:state(failed)` — The image could not be read or decoded.

**Parts:** `[data-part="toolbar"]` — The element reached as `[data-part="toolbar"]`.; `[data-part="toolButton"]` — The element reached as `[data-part="toolButton"]`.; `[data-part="undoButton"]` — The element reached as `[data-part="undoButton"]`.; `[data-part="redoButton"]` — The element reached as `[data-part="redoButton"]`.; `[data-part="zoomOutButton"]` — The element reached as `[data-part="zoomOutButton"]`.; `[data-part="zoomValue"]` — The element reached as `[data-part="zoomValue"]`.; `[data-part="zoomInButton"]` — The element reached as `[data-part="zoomInButton"]`.; `[data-part="fitButton"]` — The element reached as `[data-part="fitButton"]`.; `[data-part="resetButton"]` — The element reached as `[data-part="resetButton"]`.; `[data-part="stage"]` — The element reached as `[data-part="stage"]`.; `[data-part="canvas"]` — The element reached as `[data-part="canvas"]`.; `[data-part="panel"]` — The element reached as `[data-part="panel"]`.; `[data-part="aspects"]` — The element reached as `[data-part="aspects"]`.; `[data-part="aspectButton"]` — The element reached as `[data-part="aspectButton"]`.; `[data-part="cropCancel"]` — The element reached as `[data-part="cropCancel"]`.; `[data-part="cropDone"]` — The element reached as `[data-part="cropDone"]`.; `[data-part="rotateLeftButton"]` — The element reached as `[data-part="rotateLeftButton"]`.; `[data-part="rotateRightButton"]` — The element reached as `[data-part="rotateRightButton"]`.; `[data-part="straightenSlider"]` — The element reached as `[data-part="straightenSlider"]`.; `[data-part="flipHorizontalButton"]` — The element reached as `[data-part="flipHorizontalButton"]`.; `[data-part="flipVerticalButton"]` — The element reached as `[data-part="flipVerticalButton"]`.; `[data-part="widthInput"]` — The element reached as `[data-part="widthInput"]`.; `[data-part="heightInput"]` — The element reached as `[data-part="heightInput"]`.; `[data-part="keepRatioToggle"]` — The element reached as `[data-part="keepRatioToggle"]`.; `[data-part="error"]` — The element reached as `[data-part="error"]`.; `[data-part="status"]` — The element reached as `[data-part="status"]`.; `[data-part="adjustSlider"]` — The element reached as `[data-part="adjustSlider"]`.; `[data-part="adjustValue"]` — The element reached as `[data-part="adjustValue"]`.; `[data-part="adjustReset"]` — The element reached as `[data-part="adjustReset"]`.; `[data-part="adjustResetAll"]` — The element reached as `[data-part="adjustResetAll"]`.; `[data-part="filterList"]` — The element reached as `[data-part="filterList"]`.; `[data-part="filterOption"]` — The element reached as `[data-part="filterOption"]`.; `[data-part="annotateKind"]` — The element reached as `[data-part="annotateKind"]`.; `[data-part="annotateAdd"]` — The element reached as `[data-part="annotateAdd"]`.; `[data-part="annotateAddImage"]` — The element reached as `[data-part="annotateAddImage"]`.; `[data-part="annotateSticker"]` — The element reached as `[data-part="annotateSticker"]`.; `[data-part="annotateColor"]` — The element reached as `[data-part="annotateColor"]`.; `[data-part="annotateStrokeWidth"]` — The element reached as `[data-part="annotateStrokeWidth"]`.; `[data-part="annotateFillToggle"]` — The element reached as `[data-part="annotateFillToggle"]`.; `[data-part="annotateFill"]` — The element reached as `[data-part="annotateFill"]`.; `[data-part="annotateFontSize"]` — The element reached as `[data-part="annotateFontSize"]`.; `[data-part="annotateBold"]` — The element reached as `[data-part="annotateBold"]`.; `[data-part="annotateOpacity"]` — The element reached as `[data-part="annotateOpacity"]`.; `[data-part="annotateAngle"]` — The element reached as `[data-part="annotateAngle"]`.; `[data-part="annotateDuplicate"]` — The element reached as `[data-part="annotateDuplicate"]`.; `[data-part="annotateForward"]` — The element reached as `[data-part="annotateForward"]`.; `[data-part="annotateBackward"]` — The element reached as `[data-part="annotateBackward"]`.; `[data-part="annotateDelete"]` — The element reached as `[data-part="annotateDelete"]`.; `[data-part="redactMode"]` — The element reached as `[data-part="redactMode"]`.; `[data-part="redactAdd"]` — The element reached as `[data-part="redactAdd"]`.; `[data-part="redactDelete"]` — The element reached as `[data-part="redactDelete"]`.; `[data-part="crop"]` — The element reached as `[data-part="crop"]`.; `[data-part="annotation"]` — The element reached as `[data-part="annotation"]`.; `[data-part="annotationText"]` — The element reached as `[data-part="annotationText"]`.; `[data-part="redaction"]` — The element reached as `[data-part="redaction"]`.

**Shapes:** `ImageRedaction { x: number; y: number; width: number; height: number; id: string; mode: 'fill' | 'pixelate' }` · `ImageFilterPreset { id: string; label: string; matrix: number[] }` · `ImageEdits { version: 1; crop: ImageRect | null; straighten: number; rotation: 0 | 90 | 180 | 270; flipX: boolean; flipY: boolean; resize: { width: number; height: number } | null; adjust: Partial<Record<ImageAdjustment, number>>; filter: string | null; annotations: ImageAnnotation[]; redactions: ImageRedaction[] }` · `Size { width: number; height: number }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**An edit, and its export** — Crop, rotate, flip and resize from the toolbar; Ctrl+Z and Ctrl+Y undo and redo, Ctrl+wheel or a pinch zooms. The image itself never changes: what was done is the `edits` model, shown under the editor as the JSON you would store beside the file. Save exports the result as a PNG at most 800 pixels wide.

```html
<pdx-switch label="Show tool names" ::checked="names" />
<pdx-image-editor :tool-labels="names" :src="photo" ::edits="edits" max-width="800" label="Landscape photo" :ref="editor" @pdx-save="saved($event.detail.blob)"></pdx-image-editor>
<div class="demo-row">
  <button class="pdx-primary" size="sm" type="button" @click="editor?.save()">Save</button>
  @if (result) { <span class="pdx-txt-small">Exported {{ result }}</span> }
</div>
<pre class="edits"><code>{{ JSON.stringify(edits) }}</code></pre>
```

```js
let names = $signal(true);
import { emptyEdits, type ImageEdits, type PdxImageEditorExposed } from '@pdxui/ui/image-editor';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

let photo = $signal<Blob | null>(null);
let edits = $signal<ImageEdits>(emptyEdits());
let result = $signal('');
let editor = $signal<(HTMLElement & PdxImageEditorExposed) | null>(null);

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => { sampleImage().then((blob) => { photo = blob; }); });

function saved(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => { result = `${img.naturalWidth} × ${img.naturalHeight}, ${Math.round(blob.size / 1024)} KB ${blob.type}`; URL.revokeObjectURL(url); };
  img.src = url;
}
```

**Adjustments and filters** — The adjust tool has a slider for each of brightness, contrast, saturation, exposure, temperature, hue, gamma, sharpen, blur and vignette, each with its value and a reset; the filter tool, twelve presets shown on the image itself. A drag shows the change as it moves and is one step when it ends; an arrow key on a slider is one step. The preset and the adjustments are one colour pass, in the preview and in the export alike.

```html
<pdx-image-editor :src="photo" ::edits="edits" tool="adjust" :tools="['adjust', 'filter']" label="Landscape photo"></pdx-image-editor>
<pre class="edits"><code>{{ JSON.stringify({ adjust: edits.adjust, filter: edits.filter }) }}</code></pre>
```

```js
import { emptyEdits, type ImageEdits } from '@pdxui/ui/image-editor';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

let photo = $signal<Blob | null>(null);
let edits = $signal<ImageEdits>({ ...emptyEdits(), adjust: { saturation: 25, vignette: 40 }, filter: 'warm' });

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => { sampleImage().then((blob) => { photo = blob; }); });
```

**Annotations** — The annotate tool draws a rectangle, an ellipse, a line, an arrow, a freehand pen stroke or a text by a drag on the image, and Add puts one in the middle of the view from the keyboard. An image comes from a file or from the app's `stickers`, here a stamp. With Select chosen, an annotation is pressed or reached with Tab, moved with the arrows, resized with Alt+arrows and turned with the bracket keys; Enter edits a text and Delete removes it. The panel sets its colour, stroke, fill, font, opacity and angle, duplicates it and changes the drawing order. Annotations turn and flip with the image.

```html
<pdx-image-editor :src="photo" ::edits="edits" tool="annotate" :stickers="stickers" label="Landscape photo"></pdx-image-editor>
<p class="pdx-txt-small">Open Layers to hide or lock an item. Select the caption to edit the typeface and opacity. Keep a project copy, then try changing the drawing order and restore the copy.</p>
<div class="demo-row">
  <pdx-button size="sm" :disabled="!photo" @click="saveProject()">Save project</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!project" @click="restore()">Restore project</pdx-button>
</div>
<pre class="edits"><code>{{ JSON.stringify(edits.annotations.map((a) => a.kind)) }}</code></pre>
```

```js
import { emptyEdits, isImageEdits, type ImageEdits } from '@pdxui/ui/image-editor';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

/** A stamp drawn on a canvas, as a PNG data URL: a bound `src` does not take an SVG data URL. */
function stamp(): string {
  const c = document.createElement('canvas');
  c.width = 240; c.height = 96;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#c0262d';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 230, 86);
  g.font = 'bold 40px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('APPROVED', 120, 50);
  return c.toDataURL('image/png');
}

let stickers = $signal<{ id: string; label: string; src: string }[]>([]);
let project = $signal('');
function saveProject() {
  if (photo) project = JSON.stringify(edits);
}
function restore() {
  const snapshot = JSON.parse(project);
  if (isImageEdits(snapshot)) edits = snapshot;
}
let photo = $signal<Blob | null>(null);
let edits = $signal<ImageEdits>({
  ...emptyEdits(),
  annotations: [
    { id: 'peak', kind: 'ellipse', x: 620, y: 150, width: 420, height: 260, rotation: 0, stroke: '#e11d48', strokeWidth: 12, fill: null },
    { id: 'pointer', kind: 'arrow', x1: 220, y1: 640, x2: 580, y2: 380, stroke: '#e11d48', strokeWidth: 12 },
    { id: 'caption', kind: 'text', x: 90, y: 660, width: 420, height: 80, rotation: 0, text: 'The summit', color: '#ffffff', fontSize: 64, fontFamily: 'sans-serif', bold: true },
  ],
});

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => {
  sampleImage().then((blob) => { photo = blob; });
  stickers = [{ id: 'approved', label: 'Approved stamp', src: stamp() }];
});
```

**Redaction** — The redact tool hides a part of the image: a drag on the image draws a region, and Add puts one in the middle of the view from the keyboard. A region is filled with `redact-fill` (black by default) or pixelated in blocks large enough that the detail cannot be read back; there is no blur, which can be partly undone. A region is pressed or reached with Tab, moved with the arrows, resized with Alt+arrows and removed with Delete; the panel sets the mode of the next regions and of the selected ones. Regions are painted last, over the annotations, and follow the image when it turns, flips or is cropped.

```html
<p class="pdx-txt-small pdx-ink-muted">
  What is redacted is gone from the export, not from the source: the source is never changed, and the
  <code>edits</code> model only says where the regions are. A page that keeps the original file beside its
  <code>edits</code> keeps what was redacted. Where that matters, store only the export.
</p>
<pdx-image-editor :src="photo" ::edits="edits" tool="redact" label="Landscape photo"></pdx-image-editor>
<pre class="edits"><code>{{ JSON.stringify(edits.redactions.map((r) => r.mode)) }}</code></pre>
```

```js
import { emptyEdits, type ImageEdits } from '@pdxui/ui/image-editor';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

let photo = $signal<Blob | null>(null);
let edits = $signal<ImageEdits>({
  ...emptyEdits(),
  redactions: [
    { id: 'plate', mode: 'fill', x: 120, y: 620, width: 360, height: 90 },
    { id: 'face', mode: 'pixelate', x: 700, y: 180, width: 300, height: 220 },
  ],
});

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => {
  sampleImage().then((blob) => { photo = blob; });
});
```

**An avatar** — `tools` keeps only the crop, `aspect="1:1"` locks the ratio and `crop-shape="circle"` draws a round guide: the export is still a square, shown here in a circle. `max-width` and `type` make it a 256-pixel JPEG.

```html
<div class="demo-row avatar-row">
  <pdx-image-editor :src="photo" :tools="['crop']" tool="crop" aspect="1:1" crop-shape="circle" max-width="256" type="image/jpeg" label="Profile picture" :ref="editor" @edits-change="preview()" @pdx-load="preview()"></pdx-image-editor>
  @if (avatar) { <img class="avatar" :src="avatar" alt="The avatar as exported" /> }
</div>
```

```js
import type { PdxImageEditorExposed } from '@pdxui/ui/image-editor';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

let photo = $signal<Blob | null>(null);
let avatar = $signal('');
let editor = $signal<(HTMLElement & PdxImageEditorExposed) | null>(null);

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => { sampleImage().then((blob) => { photo = blob; }); });

async function preview(): Promise<void> {
  const blob = await editor?.toBlob();
  if (!blob) return;
  if (avatar) URL.revokeObjectURL(avatar);
  avatar = URL.createObjectURL(blob);
}
```

**Your own photo** — `src` takes a URL, or a `Blob` such as the `File` of an input. Choose a photo from your computer: it is read in the page and sent nowhere. A phone photo taken upright is shown upright, by its EXIF orientation. A file that is not an image fires `pdx-error` and says so.

```html
<div class="demo-row">
  <input class="pdx-input" type="file" accept="image/*" aria-label="Choose a photo" @change="choose($event)" />
  @if (size) { <span class="pdx-txt-small">{{ size }}</span> }
</div>
<pdx-image-editor :src="file" label="Your photo" @pdx-load="size = $event.detail.width + ' × ' + $event.detail.height + ' ' + $event.detail.type" @pdx-error="size = ''"></pdx-image-editor>
```

```js
let file = $signal<File | null>(null);
let size = $signal('');

function choose(e: Event): void {
  file = (e.target as HTMLInputElement).files?.[0] ?? null;
}
```

**Saving to a file store** — With a `provider` and a `path`, the editor opens the file from the store and `save()` writes the edit back: over the file when the provider has `replace`, the file may be written and the type is kept, and the file written is then the image being edited, with `edits` empty again; otherwise as a copy beside it, `landscape (edited).png`, then `(edited 2)`. A different type never goes under the same name. Here the store is the in-memory provider, and the folder is listed under the editor after each save. Turn replace off and save twice.

```html
<div class="demo-row">
  <pdx-switch ::checked="replaces" label="The store can replace a file"></pdx-switch>
</div>
@if (store) {
  <app-file-picker :provider="store" path="/photos" filter="image/*" label="Choose from photo library" preview @pdx-pick="selectPhoto($event)" />
}
<button type="button" @click="browse = !browse" :aria-expanded="String(browse)">Manage photos</button>
@defer (when (browse)) {
  @if (browse && store) {
    <pdx-file-upload label="Upload to Photos" accept="image/*,text/plain,video/*,audio/*,application/pdf"
      :uploader="upload" auto @pdx-success="list()"></pdx-file-upload>
    <pdx-file-manager :provider="store" path="/photos" pick selection-mode="single" show-preview
      :showTree="false" :ref="manager" @pdx-pick="selectPhoto($event)"></pdx-file-manager>
  }
}
<p class="pdx-txt-small">Editing {{ path }}. Select a filter, then save to the same folder.</p>
<pdx-image-editor :provider="replaces ? store : copyOnly" :path="path" tool="filter" :label="path" :ref="editor"
  @pdx-save="list()" @pdx-error="failure = String($event.detail.error)"></pdx-image-editor>
<div class="demo-row">
  <button class="pdx-primary" size="sm" type="button" @click="editor?.save()">Save</button>
  @if (failure) { <span class="pdx-txt-small">{{ failure }}</span> }
</div>
<ul class="files pdx-txt-small">
  @for (files as file; track file) { <li><code>{{ file }}</code></li> }
</ul>
```

```js
import type { PdxImageEditorExposed } from '@pdxui/ui/image-editor';
import type { PdxFileManagerExposed } from '@pdxui/ui/file-manager';
import type { FileEntry, FileProvider } from '@pdxui/ui/file-provider';
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';
import { onMount } from '@pdxui/core';
import { sampleImage } from './sample-image.pdx';

let store = $signal<FileProvider | null>(null);
let copyOnly = $signal<FileProvider | null>(null);
let path = $signal('/photos/landscape.png');
let browse = $signal(false);
let manager = $signal<PdxFileManagerExposed | null>(null);
function selectPhoto(event: CustomEvent<{ entries: FileEntry[] }>) {
  const photo = event.detail.entries[0];
  if (!photo?.mime?.startsWith('image/')) {
    failure = 'Choose an image to edit.';
    return;
  }
  path = photo.path;
  failure = '';
}
async function upload(file: File, options: { signal: AbortSignal }) {
  if (!store) throw new Error('Photo store unavailable');
  return store.upload('/photos', file, { signal: options.signal });
}
let replaces = $signal(true);
let files = $signal<string[]>([]);
let failure = $signal('');
let editor = $signal<(HTMLElement & PdxImageEditorExposed) | null>(null);

// The photo is drawn on a canvas: in the browser only, not when the page is generated on the server.
onMount(() => {
  sampleImage().then((blob) => {
    const memory = createMemoryFileProvider({ entries: [{ path: '/photos/landscape.png', content: blob, mime: 'image/png' }] });
    // The same store without replace: what a server without POST /replace gives.
    const { replace: _replace, ...rest } = memory;
    copyOnly = rest;
    store = memory;
    list();
  });
});

async function list(): Promise<void> {
  failure = '';
  const from = store as FileProvider | null;
  if (!from) return;
  await manager?.refresh();
  files = (await from.list('/photos')).entries.map((e) => `${e.name} · ${Math.round((e.size ?? 0) / 1024)} KB`);
}
```

