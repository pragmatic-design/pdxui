### `<pdx-splitter>`

Resizable panes.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `orientation` | `orientation` | string | `'horizontal'` | Orientation: horizontal (side-by-side) or vertical (stacked) |
| `panes` | — | unknown[] | `[]` | Pane configurations — array matching child elements |
| `gutterSize` | `guttersize` | number | `6` | Gutter size in px |
| `autoSaveId` | `autosaveid` | string | `''` | localStorage key for persistence (empty = no save) |
| `keyboardStep` | `keyboardstep` | number | `2` | Keyboard step size in % |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getSizes()` | The pane sizes now, in percent of the space the gutters leave. |
| `setSizes(sizes)` | Apply pane sizes, in percent, and save them when `auto-save-id` is set. |
| `resetSizes()` | Forget the saved sizes and lay the panes out again from their props. |
| `isDragging()` | Whether a divider is being dragged right now. |

**Events:** `pdx-resize` → `detail: { sizes: number[] }` — The sizes changed: by a drag, the arrows, Home/End or a double-click; in percent.; `pdx-resize-end` → `detail: { sizes: number[] }` — A drag ended; the sizes it left.; `pdx-resize-start` → `detail: { sizes: number[] }` — A drag began; the sizes before it.

**Renders:** roles `separator`

**States:** `:state(horizontal)` — `orientation="horizontal"`: the panes side by side.; `:state(vertical)` — `orientation="vertical"`: the panes stacked.; `:state(dragging)` — A gutter is being dragged: the panes take no pointer until it is let go.

**Parts:** `[data-part="pane"]` — One of the app's children, laid out as a pane (`.pdx-splitter-pane`).; `[data-part="gutter"]` — The handle between two panes (`role="separator"`), dragged or moved with the arrows.

**Shapes:** `SplitterPane { min?: number; max?: number; defaultSize?: number; collapsible?: boolean; collapsedSize?: number }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Horizontal Split** — Drag the handle to resize. Arrow keys to resize by keyboard.

```html
<div class="demo-split">
  <pdx-splitter orientation="horizontal" :panes="hPanes">
    <div class="pane-content pane-left">
      <strong>Left Pane</strong>
      <p class="pdx-txt-small pdx-ink-muted">Sidebar content. Min 15%, max 50%.</p>
    </div>
    <div class="pane-content pane-right">
      <strong>Right Pane</strong>
      <p class="pdx-txt-small pdx-ink-muted">Main content area. Drag the handle to resize.</p>
    </div>
  </pdx-splitter>
</div>
```

```js
const hPanes = [
  { min: 15, max: 50, defaultSize: 30 },
  { min: 20 },
];
```

**Vertical Split** — Editor area

```html
<div class="demo-split">
  <pdx-splitter orientation="vertical" :panes="vPanes">
    <div class="pane-content">
      <strong>Top Pane</strong>
      <p class="pdx-txt-small pdx-ink-muted">Editor area</p>
    </div>
    <div class="pane-content">
      <strong>Bottom Pane</strong>
      <p class="pdx-txt-small pdx-ink-muted">Terminal / output panel</p>
    </div>
  </pdx-splitter>
</div>
```

```js
const vPanes = [
  { min: 15, defaultSize: 60 },
  { min: 15, defaultSize: 40 },
];
```

**Three Panes**

```html
<div class="demo-split">
  <pdx-splitter orientation="horizontal" :panes="threePanes">
    <div class="pane-content pane-left">
      <pdx-icon name="folder" size="20"></pdx-icon>
      <strong>Explorer</strong>
    </div>
    <div class="pane-content">
      <pdx-icon name="code" size="20"></pdx-icon>
      <strong>Editor</strong>
    </div>
    <div class="pane-content">
      <pdx-icon name="terminal" size="20"></pdx-icon>
      <strong>Terminal</strong>
    </div>
  </pdx-splitter>
</div>
```

```js
const threePanes = [
  { min: 10, max: 30, defaultSize: 20 },
  { min: 30, defaultSize: 55 },
  { min: 10, max: 35, defaultSize: 25 },
];
```

**Collapsible (Double-Click Handle)** — Double-click the handle to collapse/expand the left pane.

```html
<div class="demo-split">
  <pdx-splitter orientation="horizontal" :panes="collapsiblePanes">
    <div class="pane-content pane-left">
      <strong>Sidebar</strong>
      <p class="pdx-txt-small pdx-ink-muted">Double-click handle to collapse</p>
    </div>
    <div class="pane-content">
      <strong>Content</strong>
    </div>
  </pdx-splitter>
</div>
```

```js
const collapsiblePanes = [
  { min: 0, max: 50, defaultSize: 30, collapsible: true, collapsedSize: 0 },
  { min: 20 },
];
```

**Nested Splits (IDE Layout)**

```html
<div class="demo-split demo-split-tall">
  <pdx-splitter orientation="horizontal" :panes="idePanesH">
    <div class="pane-content pane-left">
      <pdx-icon name="folder" size="18"></pdx-icon>
      <span class="pdx-txt-small">Files</span>
    </div>
    <pdx-splitter orientation="vertical" :panes="idePanesV">
      <div class="pane-content">
        <pdx-icon name="code" size="18"></pdx-icon>
        <span class="pdx-txt-small">Editor</span>
      </div>
      <div class="pane-content">
        <pdx-icon name="terminal" size="18"></pdx-icon>
        <span class="pdx-txt-small">Terminal</span>
      </div>
    </pdx-splitter>
  </pdx-splitter>
</div>
```

```js
const idePanesH = [
  { min: 10, max: 30, defaultSize: 20 },
  { min: 40 },
];

const idePanesV = [
  { min: 20, defaultSize: 65 },
  { min: 15, defaultSize: 35 },
];
```

