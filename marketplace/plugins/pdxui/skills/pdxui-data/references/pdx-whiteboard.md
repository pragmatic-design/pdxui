### `<pdx-whiteboard>`

Gather notes, images and sketches on a local canvas and save the board for another session.

Start with `<pdx-whiteboard label="Ideas" />` for a private canvas. For persistence pass `:board` from `createWhiteboard()` in `@pdxui/ui/diagram/board`, save its JSON with `board.save()` and restore via `createWhiteboard(json)`. The board is local. `pdx-ready` supplies `detail.view` and `detail.board`. Keep only the model across remounts. Use the built-in New note action or addNote() to find a free position near the centre. Double-click or focus a note and press F2 to edit it again.

Drag empty space to pan. F2 edits a note at its current scale. Shift+Enter adds a line, Enter records the text and any growth in one undo step, Escape discards both. Use insertBoardFile and boardFile from @pdxui/ui/diagram/media to embed local attachments. Enforce both per-file and project limits. Pass the selected File to File Preview.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `board` | — | Whiteboard \| null | `null` | Pass a shared document and history, or start with a private empty board. |
| `tools` | — | DiagramTool[] \| null | `null` | Replace the default clipboard, touch, resize and connection tools. |
| `label` | `label` | string | `''` | Accessible name for the drawing area. |
| `height` | `height` | number | `420` | Canvas height in CSS pixels, excluding controls. |
| `padding` | `padding` | number | `28` | Margin in document units around fitted content. |
| `step` | `step` | number | `4` | Grid spacing in document units for dragging and keyboard movement. |
| `compactBelow` | `compactbelow` | number | `540` | Below this canvas width, start on the first section if fitting would shrink it. |
| `multiple` | `multiple` | boolean | `false` | Toggle items in the selection without holding Shift. |
| `controls` | `controls` | boolean | `true` | Show the built-in command strip. |
| `minimap` | `minimap` | boolean | `true` | Show a navigable overview of the workspace. |
| `pen` | `pen` | boolean | `false` | Draw a stroke instead of moving a selected item. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `fit()` | Frame all visible content. |
| `zoom(factor)` | Multiply the current scale about the viewport centre. |
| `pan(dx, dy)` | Shift the viewport in document units. |
| `addNote()` | Add a note near the centre without covering existing items and start editing its text. |
| `nextSection()` | Frame the next visible section in document order. |
| `save()` | Return the active document as JSON, or undefined before it is ready. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-ready` → `detail: { board: Whiteboard; view: WhiteboardSurface }` — Fired on `pdx-ready`.; `pen-change` → `detail: { value: boolean }` — Fired when the component writes `pen`. Does not bubble.

**Renders:** roles `alert`

**Parts:** `[data-part="canvas"]` — The interactive drawing viewport.; `[data-part="controls"]` — Built-in editing tools.; `[data-part="note"]` — Add a note near the centre.; `[data-part="overview"]` — Optional navigation map.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Start with a blank canvas** — Choose New note and type a thought. Enter saves it. Drag the note to move it or use Pen to sketch. Hold Ctrl or ⌘ and scroll to zoom at the pointer. Each board has its own undo history.

```html
<pdx-whiteboard label="Quick sketch" :height="300" :minimap="false" />
```

**Keep a checkpoint** — Change a note with F2 or double-click it. Save a version, make another edit, then reopen the saved version. The checkpoint lives in this page.

```html
<div class="commands">
  <pdx-button size="sm" @click="checkpoint = board.save()">Save version</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!checkpoint" @click="restore()">Restore version</pdx-button>
  <output class="pdx-txt-small">{{ board.document().nodes.length }} items · {{ checkpoint ? 'Version available' : 'No version saved' }}</output>
</div>
<pdx-whiteboard label="Design brief" :board="board" :height="330" />
```

```js
import { createWhiteboard } from '@pdxui/ui/diagram/board';

const _brief = createWhiteboard();
_brief.addItem({ kind: 'note', label: 'Interview three readers', x: 0, y: 0, tone: 'info' });
_brief.addItem({ kind: 'note', label: 'Sketch the home page', x: 212, y: 48, tone: 'success' });
let board = $signal(createWhiteboard(_brief.document()));
let checkpoint = $signal('');
function restore() {
  if (checkpoint) board = createWhiteboard(checkpoint);
}
```

**Pin a reference** — Choose a file or paste one on the board. Select its card to preview it. PNG, JPEG, WebP, PDF, MP4, WebM, WAV, Ogg and MP3 up to 2 MiB each. Everything stays on this page.

```html
<p>Drop a file, paste it or pick one below. Add notes and drag from a right handle to a left handle to connect them. Settings apply to new connections.</p>
<div class="commands">
  <label>New connector
    <select class="pdx-input" ::value="routing">
      <option value="straight">Straight</option><option value="orthogonal">Elbow</option>
      <option value="vertical">Vertical elbow</option><option value="curve">Curve</option>
    </select>
  </label>
  <label>Arrowheads
    <select class="pdx-input" ::value="tip">
      <option value="end">End</option><option value="both">Both</option>
      <option value="start">Start</option><option value="none">None</option>
    </select>
  </label>
  <label>Line
    <select class="pdx-input" ::value="stroke">
      <option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option>
    </select>
  </label>
</div>
<label>Attach a file <input type="file" :disabled="!view" accept="image/png,image/jpeg,image/webp,application/pdf,video/mp4,video/webm,audio/wav,audio/ogg,audio/mpeg" @change="pick($event)" /></label>
@if (message) { <p role="alert">{{ message }}</p> }
<pdx-whiteboard :tools="tools" @dragover.prevent="dragFile($event)" @drop.prevent="dropFile($event)" @paste.capture="paste($event)" :board="board" label="References" :height="280" @pdx-ready="view = $event.detail.view" />
<div class="commands">
  <pdx-button size="sm" :disabled="!view" @click="add()">Add note</pdx-button>
  <pdx-button size="sm" @click="saved = snapshot()">Save a copy</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!saved" @click="restore()">Reopen copy</pdx-button>
  <output>{{ board.document().nodes.length }} references</output>
</div>
@if (preview === false) { <p role="alert">This attachment cannot be opened.</p> }
@if (preview) {
  @defer (immediate) {
    <pdx-file-preview :file="preview || null">
      @snippet pdfView(source, name, onError) {
        @defer (immediate) {
          <pdx-pdf-viewer :engine="engine" :src="source" :filename="name" :label="name" @pdx-error="onError()" />
        }
      }
    </pdx-file-preview>
  }
}
```

```js
import { createWhiteboard, type WhiteboardSurface } from '@pdxui/ui/diagram/board';
import { insertBoardFile, boardFile } from '@pdxui/ui/diagram/media';
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';

import { diagramTouch, diagramClipboard, diagramResize, diagramConnect } from '@pdxui/ui/diagram/editor';
let routing = $signal<'straight' | 'orthogonal' | 'vertical' | 'curve'>('curve');
let tip = $signal<'none' | 'both' | 'start' | 'end'>('end');
let stroke = $signal<'solid' | 'dashed' | 'dotted'>('solid');
const tools = [diagramTouch(), diagramClipboard(), diagramResize(), diagramConnect({
  appearance: () => ({ route: routing, arrow: tip, stroke }),
  role: (node, port) => node.shape === 'frame' || node.data?.board === 'ink' ? false : port.id === 'in' ? 'input' : 'output',
})];
function add() {
  if (!view) return;
  const { x, y } = view.center();
  const i = board.document().nodes.length;
  board.addItem({ kind: 'note', label: 'Idea ' + (i + 1), x: x + (i % 2 ? 18 : -194), y: y - 60 + (i % 5) * 10 });
}
function dragFile(e: DragEvent) {
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
}
function dropFile(e: DragEvent) {
  const file = e.dataTransfer?.files[0];
  if (file) insert(file);
}
const engine = createPdfjsEngine();
let board = $signal(createWhiteboard());
let saved = $signal<ReturnType<typeof snapshot> | null>(null);
let message = $signal('');
let view = $signal<WhiteboardSurface | null>(null);

let pending: AbortController | undefined;
const policy = { maxBytes: 2 * 1024 * 1024 };
function selection(): File | null | false {
  const id = board.selection()[0];
  const item = id ? board.document().nodes.find(n => n.id === id) : undefined;
  try { return item ? boardFile(item, policy) ?? null : null; }
  catch { return false; }
}
const preview = $derived(selection());
function snapshot() {
  return { document: board.save(), routing, tip, stroke };
}
function restore() {
  if (!saved) return;
  pending?.abort();
  view = null;
  board = createWhiteboard(saved.document);
  routing = saved.routing;
  tip = saved.tip;
  stroke = saved.stroke;
  message = '';
}
function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) insert(file);
}
function paste(e: ClipboardEvent) {
  const file = e.clipboardData?.files[0];
  if (!file || (e.target instanceof Element && e.target.closest('input,textarea,[contenteditable]'))) return;
  e.preventDefault();
  insert(file);
}
async function insert(file: File) {
  if (!view) return;
  pending?.abort();
  const task = pending = new AbortController();
  const { x, y } = view.center();
  const offset = (board.document().nodes.length % 4) * 22;
  message = '';
  try {
    await insertBoardFile(board, file, { x: x - 100 + offset, y: y - 70 + offset }, policy, task.signal);
  } catch (error) {
    if (!task.signal.aborted) message = error instanceof RangeError ? 'Choose a file up to 2 MiB.' : 'Choose a supported file with matching content.';
  }
}
$effect(() => () => pending?.abort());
```

**Planning whiteboard** — Collect ideas, sketch a change and connect the next steps. Drag a section by its title to move its contents together. Each workspace keeps its own history on this page.

```html
<div class="workspace">
  <div class="bar sessions">
    <pdx-button size="sm" :variant="workshop ? 'ghost' : 'outline'" @click="show(false)">Retrospective</pdx-button>
    <pdx-button size="sm" :variant="workshop ? 'outline' : 'ghost'" @click="show(true)">Design workshop</pdx-button>
    <div class="files">
      <pdx-button size="sm" variant="ghost" @click="save()">Download</pdx-button>
      <pdx-button size="sm" variant="ghost" @click="file(false)">Open copy</pdx-button>
    </div>
  </div>
  <div class="bar tools">
    <pdx-button size="sm" @click="add('note')">+ Note</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="add('text')">Text</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="file(true)">Image</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="add('section')">Section</pdx-button>
    <pdx-button size="sm" variant="ghost" :disabled="count !== 1" @click="view?.edit()">Edit</pdx-button>
    <pdx-switch label="Pen" ::checked="pen" />
    <pdx-switch label="Select several" ::checked="multiple" />
  </div>
  <div class="canvas" attach:mount>
    <pdx-context-menu :items="actions" @pdx-select="e => e.detail.item.run()">
      <div class="sheet"></div>
    </pdx-context-menu>
    <div class="overview"></div>
  </div>
  <div class="bar history">
    <pdx-button size="sm" variant="ghost" :disabled="!board.history.canUndo()" @click="board.history.undo()">Undo</pdx-button>
    <pdx-button size="sm" variant="ghost" :disabled="!board.history.canRedo()" @click="board.history.redo()">Redo</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="view?.zoom(0.8)">Zoom out</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="view?.zoom(1.25)">Zoom in</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="view?.nextSection()">Next section</pdx-button>
    <pdx-button size="sm" variant="outline" @click="view?.fit()">Fit</pdx-button>
  </div>
</div>
<output class="pdx-txt-small">{{ status }} · {{ board.document().nodes.length }} items · {{ count }} selected</output>
<p class="pdx-txt-small pdx-ink-muted">Double-click or press F2 to edit. Enter saves, Shift+Enter adds a line. Tap an output then an input to connect. Right-click or press Shift+F10 for actions. Use the overview to navigate. Downloads include local images. Opening a copy replaces the current workspace.</p>
```

```js
import { saveBlob } from '@pdxui/core';
import { createWhiteboard, attachWhiteboard, whiteboardMap, whiteboardPen, type WhiteboardSurface } from '@pdxui/ui/diagram/board';
import { diagramConnect, diagramResize, diagramTouch, diagramClipboard } from '@pdxui/ui/diagram/editor';

const retro = createWhiteboard();
const keep = retro.addItem({ kind: 'section', label: 'Keep doing', x: 0, y: 0, width: 276, height: 324 });
const tryNext = retro.addItem({ kind: 'section', label: 'Try next', x: 346, y: 0, width: 276, height: 324 });
const feedback = retro.addItem({ kind: 'note', label: 'Test prototypes with a customer every Friday', tone: 'success', parent: keep, x: 34, y: 46, width: 208, height: 110 });
retro.addItem({ kind: 'note', label: 'Pair with support on release day', tone: 'success', parent: keep, x: 34, y: 182, width: 208, height: 110 });
const invite = retro.addItem({ kind: 'note', label: 'Invite a first-time buyer to the next session', parent: tryNext, x: 380, y: 46, width: 208, height: 110 });
retro.addItem({ kind: 'note', label: 'Test checkout on a small phone', tone: 'info', parent: tryNext, x: 380, y: 182, width: 208, height: 110 });
retro.connect({ from: feedback, to: invite, arrow: 'end', label: 'Next' });

const flow = createWhiteboard();
const frame = flow.addItem({ kind: 'section', label: 'Order routing', x: 0, y: 0, width: 620, height: 228 });
flow.addNode({ id: 'cart', parent: frame, shape: 'pill', label: 'Basket', x: 26, y: 84, width: 116, height: 56 });
flow.addNode({ id: 'stock', parent: frame, shape: 'diamond', label: 'In stock?', x: 226, y: 60, width: 148, height: 104 });
flow.addNode({ id: 'ship', parent: frame, shape: 'pill', label: 'Dispatch', x: 468, y: 38, width: 120, height: 56 });
flow.addNode({ id: 'wait', parent: frame, label: 'Notify me', x: 468, y: 144, width: 120, height: 56 });
flow.connect({ from: 'cart', to: 'stock', arrow: 'end' });
flow.connect({ from: 'stock', to: 'ship', arrow: 'end', label: 'Yes' });
flow.connect({ from: 'stock', to: 'wait', arrow: 'end', label: 'No' });
flow.addItem({ kind: 'text', label: 'Open question', x: 8, y: 266, width: 188 });
flow.addItem({ kind: 'note', label: 'Can we reserve stock for ten minutes?', tone: 'primary', x: 226, y: 246, width: 238, height: 92 });

const spaces = [createWhiteboard(retro.document()), createWhiteboard(flow.document())];
let board = $signal(spaces[0]);
let view = $signal<WhiteboardSurface | undefined>(undefined);
let pen = $signal(false);
let multiple = $signal(false);
let workshop = $signal(false);
let status = $signal('Retrospective');
let canvas: Element | undefined;
const count = $derived(board.selection().length);

function open() {
  if (!canvas) return;
  view?.dispose();
  const map = canvas.querySelector<HTMLElement>('.overview')!;
  view = attachWhiteboard(canvas.querySelector<HTMLElement>('.sheet')!, board, {
    label: 'Planning board', editLabel: 'Item text', compactBelow: 540, step: 4, padding: 28, multiple: () => multiple,
    tools: [
      diagramTouch(), diagramClipboard(), diagramResize(),
      diagramConnect({ role: (node, port) => node.shape === 'frame' || node.data?.board === 'ink' ? false : port.id === 'in' ? 'input' : 'output' }),
      whiteboardPen(board, () => pen, 'Sketch'), whiteboardMap(map, 'Board overview'),
    ],
  });
}
function mount(host: Element) {
  canvas = host;
  open();
  return () => { canvas = undefined; view?.dispose(); view = undefined; };
}
function show(next: boolean) {
  workshop = next;
  board = spaces[next ? 1 : 0];
  pen = false;
  multiple = false;
  status = next ? 'Design workshop' : 'Retrospective';
  open();
}
function add(kind: 'section' | 'note' | 'text') {
  if (!view) return;
  pen = false;
  const { x, y } = view.center();
  const id = board.addItem({ kind, label: kind === 'section' ? 'New section' : kind === 'note' ? 'New idea' : 'Heading',
    x: x - (kind === 'section' ? 280 : 88), y: y - (kind === 'section' ? 160 : 60) });
  queueMicrotask(() => view?.edit(id));
}
function actions(target: Element) {
  const id = view?.target(target);
  if (!id) return [{ key: 'note', label: 'Add note', run: () => add('note') }];
  return [
    { key: 'edit', label: 'Edit text', run: () => view?.edit(id) },
    { key: 'duplicate', label: 'Duplicate selection', run: () => board.duplicate() },
    { key: 'remove', label: 'Delete selection', run: () => board.remove() },
  ];
}
function save() {
  saveBlob(new Blob([board.save()], { type: 'application/json' }), 'planning-board.json');
}
function file(image: boolean) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = image ? 'image/png,image/webp,image/jpeg' : '.json';
  const owner = board;
  input.onchange = () => {
    const chosen = input.files?.[0];
    if (!chosen) return;
    if (image && (chosen.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(chosen.type))) {
      status = 'Choose a PNG, JPEG or WebP up to 2 MiB';
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => { status = 'Could not read the file'; };
    reader.onload = () => {
      if (!view || owner !== board) return;
      try {
        if (image) {
          const { x, y } = view.center();
          board.addItem({ kind: 'image', src: String(reader.result), label: 'Reference image', x: x - 120, y: y - 80 });
          status = 'Image added. Use Edit to describe it.';
        } else {
          spaces[workshop ? 1 : 0] = createWhiteboard(String(reader.result));
          show(workshop);
          status = 'Local copy opened';
        }
      } catch {
        status = image ? 'Choose a PNG, JPEG or WebP image' : 'Invalid board. Your work is unchanged.';
      }
    };
    if (image) reader.readAsDataURL(chosen);
    else reader.readAsText(chosen);
  };
  input.click();
}
```
