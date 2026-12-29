### `<pdx-knowledge-graph-3d>`

Explore connected memories in three dimensions and trace their sources across a shared map and list.

**Takes a DataSource:** bind one to `:source`.

For a memory map use `appearance3d: { shape: 'glow', color: '#32c5ff', radius: 12 }`.
This uses a bright centre and fading halo in the existing shader. Keep labels
and types meaningful for search and keyboard navigation.

Use this tag for a spatial view of notes or agent memory. The initial map and the text list defer the WebGL renderer. Set `view="scene"` only when the user has asked for 3D. Switching away frees graphics resources. On context loss the component reports `@pdx-error` and returns to the list.

Pass `:nodes` and `:links`, independent `:source` and `:link-source` data sources, or a shared `:graph` from `createKnowledgeGraph` in `@pdxui/ui/knowledge-graph/model`. A shared graph owns selection. Configure `appearance3d` per node with `shape` (`sphere`, `point`, `star`, `diamond` or `square`), a six-digit hex `color` and a `radius` of 3 to 16 CSS pixels. Keep meaning in the node label and type for the list view. Filter to `kinds: ['provenance']` for citations. Choose a neighbourhood with `focus-id` and `:depth`. Use `@snippet detail(note)` to explain the selected record and keep restricted records off the client.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `graph` | — | KnowledgeGraph \| null | `null` | Shared index and selection. Takes precedence over local inputs. |
| `nodes` | — | KnowledgeNode[] | `[]` |  |
| `links` | — | KnowledgeLink[] | `[]` |  |
| `source` | — | import('@pdxui/core').DataSource<KnowledgeNode> \| null | `null` | The data source to render from. |
| `linkSource` | — | import('@pdxui/core').DataSource<KnowledgeLink> \| null | `null` |  |
| `load` | — | KnowledgeLoader \| null | `null` |  |
| `filter` | — | KnowledgeFilter | `{}` |  |
| `maxNodes` | `maxnodes` | number | `160` |  |
| `maxLinks` | `maxlinks` | number | `420` |  |
| `label` | `label` | string | `''` | Visible label text. |
| `height` | `height` | number | `480` |  |
| `selected` | `selected` | string | `''` | The currently selected item(s). |
| `focusId` | `focusid` | string | `''` |  |
| `depth` | `depth` | number | `1` |  |
| `view` | `view` | 'map' \| 'list' \| 'scene' | `'map'` | Set scene to request 3D immediately. Map and list do not load the WebGL renderer. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getGraph()` | Read the loaded graph, including notes outside the visible slice. |
| `select(id)` | Select and reveal a note by ID. |
| `fit()` | Reset the camera to frame the visible notes. |
| `zoom(factor)` | Zoom the active camera by a factor. |
| `locate()` | Centre the current selection. |

**Events:** `depth-change` → `detail: { value: number }` — Fired when the component writes `depth`. Does not bubble.; `focus-id-change` → `detail: { value: string }` — Fired when the component writes `focusId`. Does not bubble.; `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-select` → `detail: { node: KnowledgeNode }` — Fired when an item is selected.; `selected-change` → `detail: { value: string }` — Fired when the component writes `selected`. Does not bubble.; `view-change` → `detail: { value: 'map' | 'list' | 'scene' }` — Fired when the component writes `view`. Does not bubble.

**Renders:** roles `group`

**Slot:** `detail`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Why did the assistant suggest the train?** — Open 3D and choose Trace from here. Pick Timetable to see the memory and document behind the recommendation. Filter to Source, then select Last trip to check how far the evidence goes.

```html
<pdx-switch label="Glowing memory points" ::checked="glow" />
<p class="pdx-txt-small pdx-ink-muted">Cyan points are memories, gold marks the answer and green identifies original documents. Turn off the glow to compare shapes.</p>
<pdx-switch :disabled="glow" label="Distinguish sources in 3D" ::checked="markers" />
<p class="pdx-txt-small pdx-ink-muted">The answer is a gold star, sources are mint squares, the fare is a diamond and a related memory is a small point. Drag to orbit, even with Pan on by holding Alt.</p>
<pdx-knowledge-graph-3d label="Travel assistant" :nodes="glow ? lights : markers ? styled : notes" :links="evidence" selected="answer" :height="506">
  @snippet detail(note) {
    <p class="pdx-txt-small">{{ note.metadata?.summary }}</p>
  }
</pdx-knowledge-graph-3d>
```

```js
import type { KnowledgeNode, KnowledgeLink } from '@pdxui/ui/knowledge-graph/model';

const notes: KnowledgeNode[] = [
  { id: 'answer', label: 'Take the train', type: 'Answer', metadata: { summary: 'The 08:15 train gets you there before the meeting and fits the travel policy.' } },
  { id: 'route', label: 'Morning train', type: 'Memory', metadata: { summary: 'Arrival at 09:20 gives you 40 minutes to reach the venue.' } },
  { id: 'fare', label: 'Fare limit', type: 'Memory', metadata: { summary: 'The return fare is within the approved amount.' } },
  { id: 'past', label: 'Last trip', type: 'Related note', metadata: { summary: 'A trip on the same line last year. It cannot confirm today’s schedule.' } },
  { id: 'pdf', label: 'Timetable', type: 'Document', origin: 'Rail bulletin · Table 12', metadata: { summary: 'Weekdays, departure 08:15 and arrival 09:20.' } },
  { id: 'policy', label: 'Travel policy', type: 'Document', origin: 'Team handbook · Rail', metadata: { summary: 'The company pays for a return ticket up to €95.' } },
];
let markers = $signal(true);
let glow = $signal(false);
const lights = notes.map((note): KnowledgeNode => ({
  ...note, appearance3d: { shape: 'glow', radius: note.type === 'Answer' ? 16 : 12,
    color: note.type === 'Document' ? '#51ebac' : note.type === 'Answer' ? '#ffb52e' : '#32c5ff' },
}));
const styled = notes.map((note): KnowledgeNode => {
  if (note.type === 'Answer') return { ...note, appearance3d: { shape: 'star', color: '#ffc34d', radius: 15 } };
  if (note.id === 'past') return { ...note, appearance3d: { shape: 'point', radius: 10 } };
  if (note.id === 'fare') return { ...note, appearance3d: { shape: 'diamond', radius: 10 } };
  if (note.type === 'Document') return { ...note, appearance3d: { shape: 'square', color: '#55efbb', radius: 8 } };
  return note;
});
const evidence: KnowledgeLink[] = [
  { id: 'arrival', from: 'answer', to: 'route', kind: 'provenance', label: 'Relies on' },
  { id: 'cost', from: 'answer', to: 'fare', kind: 'provenance', label: 'Checks price' },
  { id: 'similar', from: 'answer', to: 'past', kind: 'similarity', directed: false, weight: 0.79, label: 'Same journey' },
  { id: 'departure', from: 'route', to: 'pdf', kind: 'provenance', label: 'Recorded in' },
  { id: 'budget', from: 'fare', to: 'policy', kind: 'provenance', label: 'Allowed by' },
];
```

**Connect ideas across notebooks** — Open 3D, rotate the scene and add a reference to the reading list. The new backlink appears without resetting the camera. Compare the Studio group with your whole collection or focus on this week.

```html
<div class="pdx-flex pdx-flex-wrap pdx-gap-sm">
  <pdx-button variant="outline" @click="studio = !studio">{{ studio ? 'All groups' : 'Studio only' }}</pdx-button>
  <pdx-button variant="outline" @click="week = !week">{{ week ? 'All dates' : 'This week' }}</pdx-button>
  <pdx-button variant="outline" @click="add()" :disabled="added">Add reference</pdx-button>
</div>
<pdx-knowledge-graph-3d label="Design notebook" selected="light" :source="notes" :link-source="links" :filter="period" :height="520">
  @snippet detail(note) {
    <small>{{ note.timestamp === undefined ? '' : new Date(note.timestamp).toLocaleDateString('en-GB', { timeZone: 'UTC' }) }}</small>
  }
</pdx-knowledge-graph-3d>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
import type { KnowledgeNode, KnowledgeLink } from '@pdxui/ui/knowledge-graph/model';

const monday = Date.UTC(2026, 3, 6);
const day = 86400000;
const notes = createDataSource<KnowledgeNode>({ pageSize: 0, data: [
  { id: 'light', label: 'Daylight study', group: 'Studio', timestamp: monday },
  { id: 'sketch', label: 'Sketchbook', group: 'Studio', timestamp: monday + day },
  { id: 'lens', label: 'Camera tests', group: 'Fieldwork', timestamp: monday + day },
  { id: 'books', label: 'Reading list', group: 'Studio', timestamp: monday + day * 2 },
  { id: 'glass', label: 'Glass tiles', group: 'Materials', timestamp: monday - day * 8 },
  { id: 'walk', label: 'Museum walk', group: 'Fieldwork', timestamp: monday - day * 7 },
  { id: 'wall', label: 'North wall', group: 'Studio', timestamp: monday + day * 3 },
] });
const links = createDataSource<KnowledgeLink>({ pageSize: 0, data: [
  { id: 'sketches', from: 'light', to: 'sketch', label: 'Drawn in' },
  { id: 'photos', from: 'lens', to: 'light', label: 'Documents' },
  { id: 'texture', from: 'light', to: 'glass', label: 'Tests' },
  { id: 'location', from: 'light', to: 'wall', label: 'Measured at' },
  { id: 'idea', from: 'sketch', to: 'books', label: 'Inspired by' },
  { id: 'visit', from: 'lens', to: 'walk', label: 'Taken on' },
] });
let added = $signal(false);
let week = $signal(false);
let studio = $signal(false);
const period = $derived({ groups: studio ? ['Studio'] : undefined, since: week ? monday : undefined });
function add() {
  links.add({ id: 'reference', from: 'books', to: 'light', kind: 'provenance', label: 'References' });
  added = true;
}
onDestroy(() => { notes.dispose(); links.dispose(); });
```

**Navigate 10,000 notes** — The collection has 100,000 directed links. This example opens 3D on request and draws up to 160 notes and 420 links at once. Search for Memory 5432 to leave the current neighbourhood, change depth or switch to the list.

```html
@if (index) {
  <pdx-knowledge-graph-3d view="scene" label="Spatial archive" :graph="index" focus-id="0" :depth="3" :height="480" />
} @else {
  <pdx-button @click="index = createArchive()">Load 10,000 notes in 3D</pdx-button>
}
```

```js
import { createArchive } from './archive.pdx';
import type { KnowledgeGraph } from '@pdxui/ui/knowledge-graph/model';

let index = $signal<KnowledgeGraph | null>(null);
```

