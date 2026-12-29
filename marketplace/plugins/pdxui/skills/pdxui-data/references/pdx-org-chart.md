### `<pdx-org-chart>`

Explore how teams report to one another and move an entire branch to a new manager.

**Takes a DataSource:** bind one to `:source`.

Use an organization chart for reporting lines. Use Tree for a generic
outline and `createHierarchy` for validation without a view.

- Bind `::items` to an array of people with unique string IDs, names and
  optional role and manager ID. Omit manager for a root. A shared
  `:source` takes precedence. Load managers first in paged sources.
- Set `editable` for reassignment and add `creatable` to create reports.
  A `canMove(person, manager)` predicate also receives null for a new root.
  Keep the same constraints on the server. Listen for `pdx-reject`.
- Use `view="outline"` for narrow panels. Bind selection by ID.
  `reveal(id)` opens the path. Both search and CSV cover loaded people.
  Use `@snippet person(row)` for compact custom content.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | import('@pdxui/core').DataSource<OrgPerson> \| null | `null` | Shared directory. Supply managers before or alongside their reports. |
| `label` | `label` | string | `''` | Visible label text. |
| `height` | `height` | number | `440` |  |
| `searchable` | `searchable` | boolean | `true` |  |
| `editable` | `editable` | boolean | `false` |  |
| `creatable` | `creatable` | boolean | `false` |  |
| `contextMenu` | `contextmenu` | boolean | `false` |  |
| `exportable` | `exportable` | boolean | `false` |  |
| `createId` | — | () => string | `recordId` |  |
| `canMove` | — | ((person: OrgPerson, manager: OrgPerson \| null) => boolean) \| null | `null` | Applied after cycle detection to all reporting line changes. |
| `items` | — | OrgPerson[] | `[]` | Stable IDs and optional manager IDs. Use ::items for two-way edits. |
| `selected` | `selected` | string | `''` | The currently selected item(s). |
| `collapsed` | — | string[] | `[]` |  |
| `view` | `view` | 'chart' \| 'outline' | `'chart'` |  |
| `orientation` | `orientation` | 'vertical' \| 'horizontal' | `'vertical'` | Layout orientation — horizontal or vertical. |
| `zoom` | `zoom` | number | `0` | Zero fits the chart down to the minimum readable scale. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `reveal(id)` | Select, open ancestors, centre the node and return keyboard focus to it. |
| `move(id, manager)` | Change a reporting line, preserving the moved person's descendants. |
| `undo()` | Undo the latest edit using the directory history. |
| `redo()` | Replay a previously undone edit. |
| `exportCsv()` | Export the loaded directory, including people in folded branches. |

**Events:** `collapsed-change` → `detail: { value: string[] }` — Fired when the component writes `collapsed`. Does not bubble.; `items-change` → `detail: { value: OrgPerson[] }` — Fired when the component writes `items`. Does not bubble.; `orientation-change` → `detail: { value: 'vertical' | 'horizontal' }` — Fired when the component writes `orientation`. Does not bubble.; `pdx-create` → `detail: { person: OrgPerson }` — Fired when a new item is created.; `pdx-move` → `detail: { person: OrgPerson; previous: string | null }` — Fired on `pdx-move`.; `pdx-reject` → `detail: { id: string; error: unknown }` — Fired on `pdx-reject`.; `selected-change` → `detail: { value: string }` — Fired when the component writes `selected`. Does not bubble.; `view-change` → `detail: { value: 'chart' | 'outline' }` — Fired when the component writes `view`. Does not bubble.; `zoom-change` → `detail: { value: number }` — Fired when the component writes `zoom`. Does not bubble.

**Renders:** roles `alert` · `group` · `presentation` · `status` · `tree` · `treeitem`

**Slot:** `person`

**Parts:** `[data-part="toolbar"]` — Search and view controls.; `[data-part="viewport"]` — Native scroll area for the active view.; `[data-part="node"]` — One visible person.; `[data-part="links"]` — Reporting lines in chart view.; `[data-part="actions"]` — Selected person, commands and remote paging.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Reorganize a team** — Drag Jo’s handle onto Mira or choose Move and select a manager with the arrow keys and Enter. Open the context menu to add a report. The director must stay at the root. Undo a change or export everyone, including collapsed teams.

```html
<pdx-org-chart label="Product team" ::items="people" editable creatable context-menu exportable
  :canMove="permitted"></pdx-org-chart>
<p class="pdx-txt-small" role="status">{{ people.length }} people · Jo reports to {{ manager }}</p>
```

```js
let people = $signal([
  { id: 'lead', name: 'Uma Patel', role: 'Director' },
  { id: 'ux', name: 'Ada Sun', role: 'Design', manager: 'lead' },
  { id: 'ops', name: 'Mira Shah', role: 'Operations', manager: 'lead' },
  { id: 'jo', name: 'Jo Park', role: 'Research', manager: 'ux' },
  { id: 'sam', name: 'Sam Lee', role: 'Illustration', manager: 'ux' },
  { id: 'eli', name: 'Eli Roy', role: 'Logistics', manager: 'ops' },
]);
const managerId = $derived(people.find(row => row.id === 'jo')?.manager);
const manager = $derived(people.find(row => row.id === managerId)?.name ?? 'nobody');
function permitted(person: { id: string }) { return person.id !== 'lead'; }
```

**Load a directory in batches** — Load the next three people to see each desk’s staff. Managers arrive first so every reporting line is complete. A custom card puts the desk before the name.

```html
<pdx-org-chart label="Newsroom" :source="source" orientation="horizontal">
  @snippet person(row) {
    <div>
      <small class="pdx-ink-muted">{{ row.role }}</small>
      <strong class="pdx-txt-body pdx-block">{{ row.name }}</strong>
    </div>
  }
</pdx-org-chart>
<p class="pdx-txt-small" role="status">{{ source.data().length }} of {{ directory.length }} people loaded</p>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
const directory = [
  { id: 'editor', name: 'Lina Moretti', role: 'Editor' },
  { id: 'local', name: 'Ivy Li', role: 'Local', manager: 'editor' },
  { id: 'world', name: 'Omar Ali', role: 'World', manager: 'editor' },
  { id: 'city', name: 'Max Cole', role: 'City', manager: 'local' },
  { id: 'sport', name: 'Liv Chen', role: 'Sports', manager: 'local' },
  { id: 'asia', name: 'Ian Lim', role: 'Asia', manager: 'world' },
];
const source = createDataSource({
  pageSize: 3,
  transport: {
    read: async ({ page, pageSize }) => ({
      data: directory.slice((page - 1) * pageSize, page * pageSize), total: directory.length,
    }),
  },
});
onDestroy(() => source.dispose());
```

**Explore 10,000 people** — Choose the hand or hold Space and drag to explore. Zoom out to see more teams, then click the percentage to return to the selection. Find Person 9999 or press End on a card. Switch to the outline on a small screen. Only a window of the directory is mounted.

```html
@if (open) {
  <pdx-org-chart label="Global directory" :items="rows"></pdx-org-chart>
} @else {
  <pdx-button @click="open = true">Load 10,000 people</pdx-button>
}
```

```js
let open = $signal(false);
const rows = $derived(open ? Array.from({ length: 10000 }, (_, i) => ({
  id: String(i), name: 'Person ' + i,
  manager: i ? String(Math.floor((i - 1) / 6)) : null,
})) : []);
```

