### `<pdx-workflow>`

Follow a request through a diagram, inspect its decisions and replay failure and recovery from an array or DataSource.

**Takes a DataSource:** bind one to `:source`.

Use `:graph` with the original diagram for this run and `:events` with a complete ordered array of `WorkflowEvent` records. Replace the array on edits. Each transition has its own unique `id` and a `via` equal to a saved link ID. Use `:source` for a shared `DataSource<WorkflowEvent>` with `pageSize: 0`. It takes precedence. Keep the data in execution order and dispose the source in its owner.

Bind `::position` to pause after a number of events or set it to `-1` to follow the latest. Bind `::selected` to inspect a step independently, or use an empty string to follow the active step. Use `@pdx-error` to report failures. Replay is read-only. Save decisions through the application. For headless validation or history use `compileWorkflow`, `replayWorkflow` and `createWorkflowTimeline` from `@pdxui/ui/diagram/workflow`.

For authoring, import `createWorkflowEditor` and `renameDiagramLink` from `@pdxui/ui/diagram/authoring`. Call `draft.append(label, { from, choice })` for a connected step, or omit the options for a root. Bind `:editor="draft"` on Workflow Editor for an inspector and practice run, or `:editor="draft.diagram"` on Diagram for a custom interface. `draft.save()` preserves incomplete JSON. `draft.publish()` returns null for unresolved `draft.plan().issues`. A valid `draft.simulate()` returns a local practice run. Use `run.send({ via: linkId })`, `run.back()` and `run.reset()`. Bind the viewer to `run.plan.document` and `run.events()` to stay on the original revision.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `graph` | — | DiagramDocument \| string \| null | `null` | Saved version of the process diagram. |
| `events` | — | WorkflowEvent[] | `[]` | Immutable event list, in execution order. |
| `source` | — | import('@pdxui/core').DataSource<WorkflowEvent> \| null | `null` | Complete run in execution order. Takes precedence over events. |
| `label` | `label` | string | `''` | Accessible name of the workflow diagram. |
| `height` | `height` | number | `300` | Height of the diagram viewport in CSS pixels. |
| `history` | `history` | boolean | `true` | Display playback controls and the five events nearest the cursor. |
| `renderNode` | — | DiagramViewOptions['renderNode'] | `undefined` | Customize the SVG group of each step. The third argument draws the default shape. |
| `position` | `position` | number | `-1` | Number of events to show. Use -1 to follow incoming events. |
| `selected` | `selected` | string | `''` | Step to inspect independently of the current run. An empty ID follows the run. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `seek(count)` | Pause after a specific event count or resume live playback with -1. |
| `locate()` | Reveal the active step, retaining zoom. |
| `zoom(factor)` | Zoom around the centre of the viewport. |
| `fit()` | Frame the entire workflow. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-ready` → `detail: { view: DiagramView }` — Fired on `pdx-ready`.; `position-change` → `detail: { value: number }` — Fired when the component writes `position`. Does not bubble.; `selected-change` → `detail: { value: string }` — Fired when the component writes `selected`. Does not bubble.

**Renders:** roles `alert` · `button` · `status`

**Parts:** `[data-part="canvas"]` — The diagram viewport.; `[data-part="status"]` — Active step and run status.; `[data-part="controls"]` — Camera controls.; `[data-part="detail"]` — Inspected step and possible transitions.; `[data-part="history"]` — Playback controls and events near the cursor.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Replay a publication** — The first review failed. Open the second event to see why, then choose Live to return to the last update. A solid connector marks a step the article has taken.

```html
<pdx-workflow label="Publication" :graph="article" :events="log" :height="170" />
```

```js
import type { DiagramDocument } from '@pdxui/ui/diagram/document';
import type { WorkflowEvent } from '@pdxui/ui/diagram/workflow';

const article: DiagramDocument = {
  version: 1,
  nodes: ['Draft', 'Review', 'Published'].map((id, i) => ({
    id, label: id, x: i * 208, y: 0, width: 124, height: 54,
  })),
  links: [
    { id: 'submit', from: 'Draft', to: 'Review' },
    { id: 'publish', from: 'Review', to: 'Published' },
  ],
};
const log: WorkflowEvent[] = [
  { id: 'a', via: 'submit', note: 'Sent to the editor', at: '09:30' },
  { id: 'b', type: 'fail', note: 'Missing image credit', at: '09:32' },
  { id: 'c', type: 'retry', note: 'Photographer credited', at: '09:45' },
  { id: 'd', via: 'publish', at: '09:50' },
];
```

**Follow an expense claim** — Finance requested a receipt for claim #482. Add the receipt, then decide the outcome. Both the workflow and the claim summary read the same DataSource. Pause on an earlier event to keep it in view as updates arrive.

```html
<div class="pdx-flex pdx-flex-wrap pdx-gap-sm">
  @if (count === 2) {
    <pdx-button @click="record('resubmit', 'Receipt attached')">Add receipt</pdx-button>
  } @else if (count === 3) {
    <pdx-button @click="record('approve', 'Payment scheduled')">Approve claim</pdx-button>
    <pdx-button variant="outline" @click="record('reject', 'Outside the travel policy')">Decline claim</pdx-button>
  }
  <pdx-button variant="outline" :disabled="count === 2" @click="reset()">Start over</pdx-button>
</div>
<p class="pdx-txt-small" role="status">Claim #482 · {{ count }} events · {{ latest }}</p>
<pdx-workflow label="Expense claim" :graph="claim" :source="source" ::position="position" ::selected="selected" :height="350" />
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
import type { DiagramDocument } from '@pdxui/ui/diagram/document';
import type { WorkflowEvent } from '@pdxui/ui/diagram/workflow';

const claim: DiagramDocument = {
  version: 1,
  nodes: [
    { id: 'new', label: 'Filed', shape: 'pill', x: 0, y: 110, width: 100, height: 50 },
    { id: 'check', label: 'Finance', shape: 'diamond', x: 192, y: 80, width: 158, height: 110,
      ports: [{ id: 'down', x: 0.5, y: 1 }, { id: 'back', x: 0.25, y: 0.75 }] },
    { id: 'receipt', label: 'Receipt', x: 0, y: 280, width: 100, height: 50,
      ports: [{ id: 'top', x: 0.5, y: 0 }, { id: 'right', x: 1, y: 0.5 }] },
    { id: 'paid', label: 'Approved', shape: 'pill', x: 470, y: 110, width: 122, height: 50 },
    { id: 'rejected', label: 'Declined', shape: 'pill', x: 470, y: 280, width: 122, height: 50 },
  ],
  links: [
    { id: 'file', from: 'new', to: 'check' },
    { id: 'approve', from: 'check', to: 'paid', label: 'Approve' },
    { id: 'reject', from: 'check', fromPort: 'down', to: 'rejected', label: 'Decline' },
    { id: 'request', from: 'check', fromPort: 'down', to: 'receipt', toPort: 'right', label: 'Missing file' },
    { id: 'resubmit', from: 'receipt', fromPort: 'top', to: 'check', toPort: 'back', label: 'Resubmit' },
  ],
};
const source = createDataSource<WorkflowEvent>({
  pageSize: 0,
  data: [
    { id: '1', via: 'file', note: 'Rail ticket · €84' },
    { id: '2', via: 'request', note: 'Please attach the receipt' },
  ],
});
onDestroy(() => source.dispose());
let position = $signal(-1);
let selected = $signal('');
const count = $derived(source.data().length);
const latest = $derived(source.data().at(-1)?.note);
function record(via: string, note: string) {
  source.add({ id: String(count + 1), via, note });
}
function reset() {
  source.cancelChanges();
  position = -1;
  selected = '';
}
```

