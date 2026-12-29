### `<pdx-workflow-editor>`

Build a process with decisions, correct ambiguous outcomes, try paths and publish a validated definition.

Use `:graph` for a versioned DiagramDocument or its JSON. For shared undo and editing, pass `:editor="draft"` with `const draft = createWorkflowEditor()` from `@pdxui/ui/diagram/authoring`. The session takes precedence. Pass `draft.diagram` only to a separate `pdx-diagram`.

Select a step before adding its successor. Connect existing steps by activating the output and then the input. Branches need distinct labels. Listen for `@pdx-save` and `@pdx-publish` and persist `$event.detail.json` in the application. Saving permits incomplete drafts. Publishing and Try path require a valid plan. Simulation is local and never executes business actions. Handle malformed imports with `@pdx-error`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `editor` | — | WorkflowEditor \| null | `null` | Shared editing session. Takes precedence over graph, including its undo history. |
| `graph` | — | DiagramDocument \| string \| null | `null` | Open this diagram or JSON as a draft. Replace it to open another version. |
| `label` | `label` | string | `''` | Accessible name of the workflow. |
| `height` | `height` | number | `360` | Height of the drawing area in CSS pixels. |
| `step` | `step` | number | `4` | Grid spacing for pointer and keyboard moves. |
| `tools` | — | DiagramTool[] \| null | `null` | Replace the default touch, connection and resize tools. |
| `renderNode` | — | DiagramViewOptions['renderNode'] | `undefined` | Custom SVG content shared between the editable surface and preview. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getEditor()` | Current draft and its selection and undo history. |
| `save()` | Request storage of the current draft. Incomplete paths are allowed. |
| `publish()` | Emit a validated definition. Incomplete paths return null without emitting. |
| `simulate()` | Enter a practice run for the current revision. |
| `leave()` | Close the practice run without changing the draft. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-publish` → `detail: { json: string }` — Fired on `pdx-publish`.; `pdx-ready` → `detail: { editor: WorkflowEditor }` — Fired on `pdx-ready`.; `pdx-save` → `detail: { json: string }` — Fired on `pdx-save`.

**Renders:** roles `alert` · `status`

**Parts:** `[data-part="toolbar"]` — Commands for editing, saving and testing the draft.; `[data-part="canvas"]` — The interactive diagram.; `[data-part="inspector"]` — Selected step and outcomes.; `[data-part="validation"]` — Current issues, with navigation to affected steps.; `[data-part="simulation"]` — Practice run and choices.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Design a publishing decision** — Select Review to rename the outcomes. Add a step after Publish or drag a port to connect two steps. Try a path, mark a failed attempt and retry. Returning to the editor keeps your changes.

```html
<pdx-workflow-editor label="Release policy" :graph="article" :height="300" @pdx-save="stored = 'Draft captured'" @pdx-publish="stored = 'Definition validated'" />
@if (stored) { <p class="pdx-txt-small" role="status">{{ stored }} for this demo. No article was published.</p> }
```

```js
import type { DiagramDocument } from '@pdxui/ui/diagram/document';

let stored = $signal('');
const article: DiagramDocument = {
  version: 1,
  nodes: [
    { id: 'draft', label: 'Draft', shape: 'pill', x: 0, y: 80, width: 108, height: 48 },
    { id: 'review', label: 'Review', shape: 'diamond', x: 180, y: 54, width: 146, height: 100 },
    { id: 'publish', label: 'Publish', x: 474, y: 6, width: 122, height: 52 },
    { id: 'archive', label: 'Archive', x: 474, y: 150, width: 122, height: 52 },
  ],
  links: [
    { id: 'submit', from: 'draft', to: 'review' },
    { id: 'approve', from: 'review', to: 'publish', label: 'Approved' },
    { id: 'decline', from: 'review', to: 'archive', label: 'Declined' },
  ],
};
```

**Repair a refund policy** — Two choices have the same name. Save the incomplete draft, follow the warning and rename the second outcome to Escalate. Publish the corrected version, then restore the draft. The published copy stays independent.

```html
<div class="pdx-flex pdx-flex-wrap pdx-gap-sm">
  <pdx-button variant="outline" :disabled="!saved" @click="restore()">Restore draft</pdx-button>
  <pdx-button variant="outline" @click="reset()">Start over</pdx-button>
</div>
<pdx-workflow-editor label="Refund policy" :editor="draft" :height="260"
  @pdx-save="saveDraft($event.detail.json)" @pdx-publish="publish($event.detail.json)" />
<p class="pdx-txt-small" role="status">{{ status }}</p>
@if (version) {
  <strong>Published policy</strong>
  <pdx-workflow label="Published refund policy" :graph="version" :height="190" />
}
```

```js
import { createWorkflowEditor } from '@pdxui/ui/diagram/authoring';

function initial() {
  const policy = createWorkflowEditor();
  const review = policy.append('Eligibility', { shape: 'diamond' });
  policy.append('Refund', { from: review, choice: 'Eligible', at: { x: 312, y: -56 } });
  policy.append('Manual review', { from: review, choice: 'Eligible', at: { x: 312, y: 92 } });
  policy.diagram.select([review]);
  return policy;
}

let draft = $signal(initial());
let saved = $signal('');
let version = $signal('');
let status = $signal('Draft and published versions live on this page only.');

function saveDraft(json: string) {
  saved = json;
  status = 'Draft saved in memory.';
}
function restore() {
  draft = createWorkflowEditor(saved);
  status = 'Draft restored with a fresh undo history.';
}
function publish(json: string) {
  version = json;
  status = 'Published a validated copy on this page.';
}
function reset() {
  draft = initial();
  saved = '';
  version = '';
  status = 'Original policy restored.';
}
```

