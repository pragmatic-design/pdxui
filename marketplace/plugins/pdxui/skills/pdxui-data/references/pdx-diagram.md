### `<pdx-diagram>`

Embed flowcharts and architecture diagrams or edit steps, connections and layout with undo and redo.

Pass an object or a function to `diagramConnect({ appearance })`. A function
can read your toolbar settings for the next connection. Choose a `route` of
`straight`, `orthogonal`, `vertical` or `curve`, a `stroke` of `solid`, `dashed`
or `dotted`, and an `arrow` of `none`, `start`, `end` or `both`. A curved link
uses a cubic Bézier. The same renderer keeps the label centred during drag,
undo and restore. Use the same tool on a whiteboard or workflow editor.

Use `:graph` with a versioned document or JSON for read-only rendering. Pass `:editor` from `createDiagramEditor` in `@pdxui/ui/diagram/editor` for editing. It takes precedence over `graph`. Retain the editor when toggling preview so undo survives. The default tools enable touch, resizing and ports. Choose `pdx-org-chart` for automatic layout of reporting lines.

For an approval history, import `compileWorkflow` and `replayWorkflow` from `@pdxui/ui/diagram/workflow`. Compile the saved diagram once, check `plan.issues`, then call `replayWorkflow(plan, events, count)` to inspect the first `count` events. Keep the original link IDs in `via` and a unique ID per event. Re-importing Mermaid generates fresh link IDs. A native review loop needs an exit. Replay reads observations only. Authorize and execute actions in the application.

Pass a `FlowchartTranslate` callback to `readMermaidFlowchart(text, translate)` or `writeMermaidFlowchart(document, direction, translate)` from `@pdxui/ui/diagram/mermaid`. Return `undefined` for the default message. Use `FlowchartError.line` and `.column` for import locations and `WorkflowTraceError.code` and `.index` for replay. Translate the four `diagram-resize` handle keys (`nw`, `ne`, `se`, `sw`) with `{name}`.

Name the ports on a node with fractional coordinates, for example
`{ id: 'south', x: 0.5, y: 1 }`. Put a port on each tip of a diamond or
on the boundary of an ellipse. Set `fromPort` and `toPort` on links.
`diagramConnect({ appearance: { route: 'vertical', stroke: 'dashed', arrow: 'end', label: 'Retry' } })`
sets defaults for new links. The default route is straight. Orthogonal
routes start horizontally, vertical routes start vertically. They bend
at the midpoint and follow live edits. They do not avoid intervening nodes.
Use solid, dotted or dashed strokes. The same document works with Diagram,
Whiteboard and Workflow. A workflow expects forward arrows. Round-trip
styles through `writeDiagram` and `readDiagram`. The Mermaid subset rejects
unsupported styles instead of dropping them. Gantt keeps its own date-based
dependency connectors and does not import the diagram editor.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `graph` | — | DiagramDocument \| string \| null | `null` | Versioned document or JSON for read-only rendering. |
| `editor` | — | DiagramEditor \| null | `null` | A shared editor takes precedence over graph. Pass null to return to the viewer. |
| `tools` | — | DiagramTool[] \| null | `null` | Override the default interaction tools. An empty array keeps only the editor's core gestures. |
| `renderNode` | — | DiagramViewOptions['renderNode'] | `undefined` | Custom SVG content. Use the third argument to draw the standard shape. |
| `label` | `label` | string | `''` | Accessible name for the drawing area. |
| `height` | `height` | number | `320` | Canvas height in CSS pixels, excluding controls. |
| `padding` | `padding` | number | `24` | Margin in document units around fitted content. |
| `step` | `step` | number | `1` | Grid spacing in document units for dragging and keyboard movement. |
| `multiple` | `multiple` | boolean | `false` | Toggle items in the selection without holding Shift. |
| `controls` | `controls` | boolean | `true` | Show the built-in command strip. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `fit()` | Frame all visible content. |
| `zoom(factor)` | Multiply the current scale about the viewport centre. |
| `pan(dx, dy)` | Shift the viewport in document units. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-ready` → `detail: { view: DiagramSurface | DiagramView }` — Fired on `pdx-ready`.

**Renders:** roles `alert` · `button`

**Parts:** `[data-part="canvas"]` — The diagram viewport.; `[data-part="controls"]` — Optional zoom controls.

**Shapes:** `DiagramDocument { version: 1; nodes: DiagramNode[]; links: DiagramLink[]; groups?: DiagramGroup[]; layers?: DiagramLayer[] }` · `DiagramEditor { document: ReadonlySignal<DiagramDocument>; selection: ReadonlySignal<readonly string[]>; history: History }` · `DiagramSurface { svg: SVGSVGElement }` · `DiagramViewOptions { label: string; padding?: number }` · `DiagramView { svg: SVGSVGElement; graph: DiagramGraph; scene: DrawingScene; viewport: Rect }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Read a publishing flow** — Compare a quick release with a review cycle. Changing the document updates the same viewer.

```html
<pdx-switch label="Require approval" ::checked="review" />
<pdx-diagram label="Publishing flow" :graph="review ? checked : direct" :height="review ? 260 : 160" />
```

```js
import type { DiagramDocument } from '@pdxui/ui/diagram/document';

let review = $signal(false);
const draft = { id: 'draft', label: 'Draft', x: 0, y: 0, width: 96, height: 48 };
const publish = { id: 'publish', label: 'Publish', x: 164, y: 0, width: 104, height: 48 };
const direct: DiagramDocument = {
  version: 1, nodes: [draft, publish],
  links: [{ id: 'release', from: 'draft', to: 'publish', arrow: 'end' }],
};
const checked: DiagramDocument = {
  version: 1,
  nodes: [draft, { id: 'check', label: 'Ready?', shape: 'diamond', x: 152, y: -24, width: 132, height: 96,
    ports: [{ id: 'out', x: 0.5, y: 1 }] },
    { ...publish, x: 166, y: 132, shape: 'pill', ports: [{ id: 'in', x: 0.5, y: 0 }] }],
  links: [{ id: 'review', from: 'draft', to: 'check', arrow: 'end' },
    { id: 'release', from: 'check', to: 'publish', fromPort: 'out', toPort: 'in', arrow: 'end', label: 'Yes' }],
};
```

**Design a support workflow** — Add a step and drag a filled port to a hollow one, or activate both with Enter. Move a card to reroute its arrows. Preview the result without losing undo history.

```html
<div class="commands">
  <pdx-button size="sm" :disabled="preview" @click="add()">Add step</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="preview || !selected" @click="editor.duplicate()">Duplicate</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="preview || !selected" @click="editor.remove()">Delete</pdx-button>
  <pdx-button size="sm" variant="ghost" :disabled="preview || !editor.history.canUndo()" @click="editor.history.undo()">Undo</pdx-button>
  <pdx-button size="sm" variant="ghost" :disabled="preview || !editor.history.canRedo()" @click="editor.history.redo()">Redo</pdx-button>
  <pdx-switch label="Preview" ::checked="preview" />
</div>
<pdx-diagram label="Support workflow" :editor="preview ? null : editor"
  :graph="preview ? editor.document() : null" :padding="44" :step="8" :height="340" />
<output class="pdx-txt-small">{{ editor.document().nodes.length }} steps · {{ editor.document().links.length }} links</output>
```

```js
import { createDiagramEditor } from '@pdxui/ui/diagram/editor';

const box = { width: 112, height: 56 };
const editor = createDiagramEditor({
  version: 1, nodes: [
    { ...box, id: 'open', label: 'Request', x: 0, y: 0, shape: 'pill' },
    { ...box, id: 'triage', label: 'Triage', x: 192, y: 0,
      ports: [{ id: 'in', x: 0, y: 0.5 }, { id: 'out', x: 0.5, y: 1 }] },
    { ...box, id: 'fix', label: 'Resolve', x: 192, y: 144,
      ports: [{ id: 'in', x: 0.5, y: 0 }, { id: 'out', x: 0, y: 0.5 }] },
  ],
  links: [
    { id: 'queue', from: 'open', to: 'triage', toPort: 'in', arrow: 'end' },
    { id: 'assign', from: 'triage', to: 'fix', fromPort: 'out', toPort: 'in', arrow: 'end', label: 'Assign' },
  ],
});
let preview = $signal(false);
const selected = $derived(editor.selection().length);
let sequence = 0;
function add() {
  const offset = (sequence % 5) * 16;
  editor.addNode({ ...box, label: 'Step ' + (++sequence), x: offset, y: 112 + offset });
}
```

**Route a decision** — Connect Review south to Revise west with two clicks or Enter. Drag a step to watch the labels and elbows follow. Save the document, change the connections and reopen it.

```html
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
<div class="commands">
  <pdx-button size="sm" @click="saved = writeDiagram(editor.document())">Save routes</pdx-button>
  <pdx-button size="sm" :disabled="!saved" variant="outline" @click="editor = createDiagramEditor(saved)">Reopen routes</pdx-button>
  <pdx-button size="sm" :disabled="!editor.history.canUndo()" variant="ghost" @click="editor.history.undo()">Undo</pdx-button>
</div>
<pdx-diagram :editor="editor" :tools="tools" label="Decision routing" :height="352" :padding="50" />
<output>{{ editor.document().links.length }} routes</output>
```

```js
import { createDiagramEditor, diagramConnect, diagramResize, diagramTouch } from '@pdxui/ui/diagram/editor';
import { writeDiagram } from '@pdxui/ui/diagram/document';

const ports = [
  { id: 'west', x: 0, y: 0.5 }, { id: 'east', x: 1, y: 0.5 },
  { id: 'north', x: 0.5, y: 0 }, { id: 'south', x: 0.5, y: 1 },
];
const box = { width: 124, height: 80, ports };
let routing = $signal<'straight' | 'orthogonal' | 'vertical' | 'curve'>('vertical');
let tip = $signal<'none' | 'both' | 'start' | 'end'>('end');
let stroke = $signal<'solid' | 'dashed' | 'dotted'>('dashed');
const tools = [diagramTouch(), diagramConnect({
  appearance: () => ({ route: routing, stroke, arrow: tip, label: 'Retry' }),
}), diagramResize()];
let saved = $signal('');
let editor = $signal(createDiagramEditor({
  version: 1,
  nodes: [
    { ...box, id: 'review', label: 'Review', x: 0, y: 56, shape: 'diamond' },
    { ...box, id: 'publish', label: 'Publish', x: 300, y: 0 },
    { ...box, id: 'revise', label: 'Revise', x: 300, y: 188, shape: 'ellipse' },
  ],
  links: [
    { id: 'ok', from: 'review', fromPort: 'east', to: 'publish', toPort: 'west', route: 'orthogonal', arrow: 'end', label: 'Ready' },
    { id: 'sync', from: 'publish', fromPort: 'south', to: 'revise', toPort: 'north', stroke: 'dotted', arrow: 'both', label: 'Sync' },
  ],
}));
```

**Import a Mermaid flowchart** — Try a branching order flow. Drag the decision to see all three connections follow it. Select a step to remove it, then export the remaining branches.

```html
<div class="workspace">
  <div class="source">
    <pdx-textarea rows="6" aria-label="Flowchart source" ::value="source" :disabled="busy"></pdx-textarea>
    <div class="actions">
      <pdx-button size="sm" :disabled="busy" @click="loadFlow()">Import flowchart</pdx-button>
      <pdx-button size="sm" variant="outline" :disabled="!editor || busy" @click="exportFlow()">Export flowchart</pdx-button>
    </div>
    @if (error) {
      <p role="alert" class="pdx-txt-small">{{ error }}</p>
    }
    <p class="pdx-txt-small pdx-ink-muted">Import replaces the diagram only on success. Export updates the text with shapes, labels and connections. Positions are recalculated on import.</p>
  </div>
  @if (editor) {
    <div class="preview">
      <div class="board" attach:edit="editor"></div>
      <div class="actions">
        <pdx-button size="sm" variant="outline" :disabled="!editor?.selection().length" @click="editor?.remove()">Delete selected</pdx-button>
        <pdx-button size="sm" variant="ghost" :disabled="!editor?.history.canUndo()" @click="editor?.history.undo()">Undo</pdx-button>
        <pdx-button size="sm" variant="ghost" :disabled="!editor?.history.canRedo()" @click="editor?.history.redo()">Redo</pdx-button>
      </div>
    </div>
  }
</div>
```

```js
import { createDiagramEditor, attachDiagramEditor, diagramTouch, type DiagramEditor } from '@pdxui/ui/diagram/editor';
import type { FlowchartDirection } from '@pdxui/ui/diagram/mermaid';

let source = $signal('flowchart TD\n  Order([Order]) --> Paid{Paid?}\n  Paid -->|Yes| Ship[Ship]\n  Paid -->|No| Hold[Hold]');
let editor = $signal<DiagramEditor | undefined>(undefined);
let busy = $signal(false);
let error = $signal('');
let direction: FlowchartDirection = 'TD';

function edit(host: Element, read: () => DiagramEditor | undefined) {
  const active = read();
  if (!active) return;
  const surface = attachDiagramEditor(host as HTMLElement, active, {
    label: 'Imported flowchart', step: 8, padding: 32, tools: [diagramTouch()],
  });
  return () => surface.dispose();
}

async function loadFlow() {
  if (busy) return;
  busy = true;
  try {
    const { readMermaidFlowchart } = await import('@pdxui/ui/diagram/mermaid');
    const flow = readMermaidFlowchart(source);
    editor = createDiagramEditor(flow.document);
    direction = flow.direction;
    error = '';
  } catch (reason) {
    error = reason instanceof Error ? reason.message : 'Could not import the flowchart.';
  } finally {
    busy = false;
  }
}

async function exportFlow() {
  if (!editor || busy) return;
  try {
    const { writeMermaidFlowchart } = await import('@pdxui/ui/diagram/mermaid');
    source = writeMermaidFlowchart(editor.document(), direction);
    error = '';
  } catch (reason) {
    error = reason instanceof Error ? reason.message : 'Could not export the flowchart.';
  }
}
```

**How the storefront loads** — Follow a product page request. Switch paths to see when the origin server needs to run.

```html
<figure>
  <div class="controls">
    <pdx-segmented label="Edge response" size="sm" ::value="path" :options="paths" />
    <span class="pdx-txt-small pdx-ink-muted">Solid lines show the request path</span>
  </div>
  <div class="map" :data-hit="path === 'Cache hit' ? '' : null" attach:show="size.isCompact()"></div>
  <figcaption class="pdx-txt-small">
    <output>{{ path === 'Cache hit'
      ? 'The edge returns a saved copy of the page. No origin request is needed.'
      : 'The edge finds no copy. The origin queries the catalog and builds the page.' }}</output>
  </figcaption>
</figure>
```

```js
import { onDestroy, useContainerSize } from '@pdxui/core';
import { drawDiagram } from '@pdxui/ui/diagram/view';
import type { DiagramNode } from '@pdxui/ui/diagram/document';

const paths = ['Cache hit', 'Cache miss'];
let path = $signal('Cache hit');
let frame = $signal<HTMLElement | null>(null);
const size = useContainerSize(() => frame, { compact: 560 });
onDestroy(size.dispose);

function card(group: SVGGElement, node: DiagramNode) {
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  shape.setAttribute('width', String(node.width));
  shape.setAttribute('height', String(node.height));
  shape.setAttribute('rx', '10');
  group.append(shape);
  for (const [label, y] of [[node.label, '26'], [String(node.data?.kind), '47']]) {
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(node.width / 2));
    text.setAttribute('y', y);
    text.textContent = label;
    group.append(text);
  }
}

// Only a breakpoint change needs a different drawing. The path switch updates CSS.
function show(host: Element, narrow: () => boolean) {
  const compact = narrow();
  const top = { id: 'in', x: 0.5, y: 0 };
  const bottom = { id: 'out', x: 0.5, y: 1 };
  function node(id: string, label: string, kind: string, x: number, y: number) {
    return { id, label, data: { kind }, x, y, width: 128, height: 62, ports: [top, bottom] };
  }
  function link(id: string, from: string, to: string) {
    const ports = compact ? { fromPort: 'out', toPort: 'in' } : {};
    return { id, from, to, ...ports, arrow: 'end' as const };
  }
  drawDiagram(host, {
    version: 1,
    nodes: [
      node('browser', 'Browser', 'Client', compact ? 76 : 0, compact ? 0 : 76),
      node('edge', 'Edge', 'Gateway', compact ? 76 : 178, compact ? 98 : 76),
      node('cache', 'Page cache', 'HTML', compact ? 0 : 356, compact ? 222 : 0),
      node('origin', 'Origin', 'Web server', compact ? 152 : 356, compact ? 222 : 152),
      node('catalog', 'Catalog', 'Database', compact ? 152 : 534, compact ? 320 : 152),
    ],
    links: [
      link('request', 'browser', 'edge'),
      link('lookup', 'edge', 'cache'),
      link('fetch', 'edge', 'origin'),
      link('read', 'origin', 'catalog'),
    ],
  }, { label: 'Storefront architecture', padding: 10, renderNode: card });
}
```

