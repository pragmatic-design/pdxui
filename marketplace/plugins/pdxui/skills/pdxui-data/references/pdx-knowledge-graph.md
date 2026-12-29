### `<pdx-knowledge-graph>`

Trace an answer to its sources and explore related notes, links and backlinks on a map or in a list.

**Takes a DataSource:** bind one to `:source`.

Pass `:nodes` and `:links` arrays with stable string IDs, or `:source` and `:link-source` for two independently loaded data pages. A link needs `id`, `from` and `to`. Bind `::selected` to an ID. For shared selection pass `:graph` from `createKnowledgeGraph` in `@pdxui/ui/knowledge-graph/model` and use `graph.select(id)` instead. A shared graph overrides local inputs.

Use `view="list"` to defer drawing until the first map request. Use `focus-id` and `:depth` for a neighbourhood. A partial view shows loaded data within the drawing limits. For evidence trails filter to `kinds: ['provenance']` and `direction: 'out'`. Apply access checks before sending data to the client. Handle `@pdx-select` via `$event.detail.node` and `@pdx-error` via `$event.detail.error`. Render metadata in `@snippet detail(note)`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `graph` | — | KnowledgeGraph \| null | `null` | Share selection and data across views. Overrides arrays, sources and selected. |
| `nodes` | — | KnowledgeNode[] | `[]` |  |
| `links` | — | KnowledgeLink[] | `[]` |  |
| `source` | — | import('@pdxui/core').DataSource<KnowledgeNode> \| null | `null` | Currently loaded notes. Takes precedence over nodes. |
| `linkSource` | — | import('@pdxui/core').DataSource<KnowledgeLink> \| null | `null` | Currently loaded relations. Takes precedence over links. |
| `load` | — | KnowledgeLoader \| null | `null` | Load adjacent notes on explicit demand. |
| `filter` | — | KnowledgeFilter | `{}` | Restrict the displayed neighbourhood and path queries. |
| `maxNodes` | `maxnodes` | number | `160` |  |
| `maxLinks` | `maxlinks` | number | `420` |  |
| `height` | `height` | number | `420` |  |
| `label` | `label` | string | `''` | Visible label text. |
| `projection` | — | KnowledgeProjection \| null | `null` | Extra drawing mode, opened on demand. |
| `selected` | `selected` | string | `''` | The currently selected item(s). |
| `focusId` | `focusid` | string | `''` |  |
| `depth` | `depth` | number | `1` |  |
| `view` | `view` | 'map' \| 'list' \| 'scene' | `'map'` |  |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getGraph()` | Shared model or the element's local index. |
| `fit()` | Reset the camera around all displayed notes. |
| `zoom(factor)` | Zoom around the centre of the viewport. |
| `locate()` | Bring the selection back into view. |
| `select(id)` | Inspect and reveal a note by ID. |

**Events:** `depth-change` → `detail: { value: number }` — Fired when the component writes `depth`. Does not bubble.; `focus-id-change` → `detail: { value: string }` — Fired when the component writes `focusId`. Does not bubble.; `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-select` → `detail: { node: KnowledgeNode }` — Fired when an item is selected.; `selected-change` → `detail: { value: string }` — Fired when the component writes `selected`. Does not bubble.; `view-change` → `detail: { value: 'map' | 'list' | 'scene' }` — Fired when the component writes `view`. Does not bubble.

**Renders:** roles `alert` · `status`

**Slot:** `detail`

**Parts:** `[data-part="toolbar"]` — Search, relationship filter and view switch.; `[data-part="results"]` — Matching notes, including those outside the visible slice.; `[data-part="canvas"]` — Interactive graph.; `[data-part="list"]` — Text alternative to the map.; `[data-part="inspector"]` — Selected note and related records.; `[data-part="route"]` — Ordered steps between two notes.; `[data-part="status"]` — Visible counts and partial-data indication.

**Shapes:** `KnowledgeFilter { types?: readonly string[]; groups?: readonly string[]; kinds?: readonly NonNullable<KnowledgeLink['kind']>[]; since?: number; until?: number; direction?: 'out' | 'in' | 'both'; depth?: number }` · `KnowledgeProjection { label: string; unavailable: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Trace an answer to its sources** — Why did the assistant suggest Friday? Choose Trace from here, then select Decision log. Switch the relationship filter to Source to see which links support the answer. A similar note alone is not evidence.

```html
<pdx-knowledge-graph label="Launch recommendation" :nodes="notes" :links="evidence" selected="answer" :height="436">
  @snippet detail(note) {
    <p class="pdx-txt-small">{{ note.metadata?.summary }}</p>
  }
</pdx-knowledge-graph>
```

```js
import type { KnowledgeNode, KnowledgeLink } from '@pdxui/ui/knowledge-graph/model';

const notes: KnowledgeNode[] = [
  { id: 'answer', label: 'Ship on Friday', type: 'Answer', metadata: { summary: 'The assistant found a release window with full support coverage.' } },
  { id: 'window', label: 'Release window', type: 'Memory', metadata: { summary: 'The release board approved Friday morning.' } },
  { id: 'staff', label: 'Support rota', type: 'Memory', metadata: { summary: 'Mila and Ben cover the launch.' } },
  { id: 'old', label: 'Earlier launch', type: 'Related note', metadata: { summary: 'An older launch followed a similar schedule.' } },
  { id: 'minutes', label: 'Decision log', type: 'Document', origin: 'Board minutes · §4', metadata: { summary: 'Friday, 09:00 to 11:00. Avoid the Thursday maintenance window.' } },
  { id: 'calendar', label: 'Team calendar', type: 'Document', origin: 'Support · Week 16', metadata: { summary: 'Two members are on duty for the full release window.' } },
];
const evidence: KnowledgeLink[] = [
  { id: 'schedule', from: 'answer', to: 'window', kind: 'provenance', label: 'Uses release date' },
  { id: 'rota', from: 'answer', to: 'staff', kind: 'provenance', label: 'Checks coverage' },
  { id: 'related', from: 'answer', to: 'old', kind: 'similarity', directed: false, weight: 0.81, label: 'Similar wording' },
  { id: 'cites', from: 'window', to: 'minutes', kind: 'provenance', label: 'Approved in' },
  { id: 'verifies', from: 'staff', to: 'calendar', kind: 'provenance', label: 'Listed in' },
  { id: 'mentions', from: 'old', to: 'staff', label: 'Mentions' },
];
```

**Explore a research notebook** — Two data sources keep notes and links independent. Move a note with Shift and the arrow keys, add a backlink, then compare this month with the whole collection. Choose Show neighbours to narrow the map.

```html
<div class="pdx-flex pdx-flex-wrap pdx-gap-sm">
  <pdx-button variant="outline" @click="toggle()">{{ recent ? 'All dates' : 'April only' }}</pdx-button>
  <pdx-button variant="outline" @click="add()" :disabled="added">Add research backlink</pdx-button>
</div>
<pdx-knowledge-graph label="Field notebook" :source="notes" :link-source="links" :filter="period" selected="garden" :height="404">
  @snippet detail(note) {
    <small>{{ note.timestamp === undefined ? '' : new Date(note.timestamp).toLocaleDateString('en-GB', { timeZone: 'UTC' }) }}</small>
  }
</pdx-knowledge-graph>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
import type { KnowledgeNode, KnowledgeLink } from '@pdxui/ui/knowledge-graph/model';

const april = Date.UTC(2026, 3, 1);
const notes = createDataSource<KnowledgeNode>({ pageSize: 0, data: [
  { id: 'garden', label: 'Roof garden', group: 'Fieldwork', timestamp: april },
  { id: 'rain', label: 'Rain capture', group: 'Water', timestamp: april + 86400000 },
  { id: 'soil', label: 'Soil tests', group: 'Fieldwork', timestamp: april - 86400000 },
  { id: 'bees', label: 'Pollinators', group: 'Wildlife', timestamp: april + 172800000 },
  { id: 'pond', label: 'Courtyard pond', group: 'Water', timestamp: april + 259200000 },
  { id: 'herbs', label: 'Edible plants', group: 'Wildlife', timestamp: april - 345600000 },
  { id: 'hives', label: 'Urban hives', group: 'Wildlife', timestamp: april + 432000000 },
] });
const links = createDataSource<KnowledgeLink>({ pageSize: 0, data: [
  { id: '1', from: 'garden', to: 'rain', label: 'Collects' },
  { id: '2', from: 'soil', to: 'garden', label: 'Measured at' },
  { id: '3', from: 'bees', to: 'garden', label: 'Visit' },
  { id: '4', from: 'rain', to: 'pond', label: 'Feeds' },
  { id: '5', from: 'garden', to: 'herbs', label: 'Includes' },
  { id: '6', from: 'bees', to: 'hives', label: 'Nest in' },
] });
let added = $signal(false);
let recent = $signal(false);
const period = $derived(recent ? { since: april, until: Date.UTC(2026, 4, 1) - 1 } : {});
function toggle() { recent = !recent; }
function add() {
  links.add({ id: '7', from: 'pond', to: 'garden', label: 'Research backlink' });
  added = true;
}
onDestroy(() => { notes.dispose(); links.dispose(); });
```

**Navigate 10,000 notes** — The collection has 100,000 directed links. The map draws up to 160 notes and 420 links at once. Search for Memory 5432 to leave the current neighbourhood, change depth or switch to the list.

```html
@if (index) {
  <pdx-knowledge-graph label="Knowledge archive" :graph="index" focus-id="0" :depth="3" :height="480" />
} @else {
  <pdx-button @click="index = createArchive()">Load 10,000 notes</pdx-button>
}
```

```js
import { createArchive } from './archive.pdx';
import type { KnowledgeGraph } from '@pdxui/ui/knowledge-graph/model';

let index = $signal<KnowledgeGraph | null>(null);
```

