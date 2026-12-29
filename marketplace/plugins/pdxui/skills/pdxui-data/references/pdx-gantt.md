### `<pdx-gantt>`

Schedule work across a project, inspect dependencies and see how a change shifts delivery.

**Takes a DataSource:** bind one to `:source`.

Use Gantt to edit project dependencies on a working-day calendar. Use
Scheduler for timed appointments and core's `scheduleTasks` for dates alone.

- Pass `:workdays` in increasing ISO date order and `:tasks` with stable
  string IDs, titles and whole-day durations. Include enough days for
  downstream work. Set `duration: 0, milestone: true` for a milestone.
- `parent` groups rows. `after` lists predecessors. Use `links` for FS,
  SS, FF or SF with a signed lag in working days.
- Enable `editable` for bar dragging, renaming, resource labels, progress
  and dependency editing. Each field change is undoable with history.
  Add `creatable` for new tasks and range drawing and `context-menu` for
  row commands and subtasks. Bind `::day-width` and `::collapsed` to persist
  view settings.
- Add `reorderable` with `editable` for the title grip. Drag, Up, Down,
  Home and End move whole branches among siblings. Change the parent
  separately in the inspector. Use a complete project and persist decimal
  `order` and nullable `parent` through the source. Missing ranks use input
  positions. Tied ranks can update multiple siblings in one undo step.
  Array edits are local. A replacement array starts a new project.
- On a selected task the upper grip changes duration at a fixed start.
  Extending it can set `earliest` when a finish constraint would otherwise
  pull the start earlier. The lower triangle changes progress. Each drop
  is one edit. Use the details panel to let both dates reschedule.
- Select a predecessor bar to expose its Start and Finish points. Drag
  to a successor point or activate both points in order by touch or keyboard.
  The two boundaries choose FS, SS, FF or SF. Edit the signed lag and type
  together on the successor under **Edit dependency**. Handle
  `pdx-task-error` for duplicate predecessors, cycles or impossible dates.
- Supply `baselineStart` and `baselineFinish` for a dashed comparison below
  the bar. Bind `::show-baseline` to persist its visibility. For custom move
  controls use the inclusive `minStartOffset` and `maxStartOffset` returned
  by `scheduleTasks`. The critical path's `float` only measures slip before
  the project end or a deadline changes.
- Replacing the task array opens a new project. For shared edits pass
  `:source` with `pageSize: 0` and `history: true`. Return all ancestors
  and predecessors. Keep IDs stable across saves. Support create, update
  and destroy when enabling creation and undo. Dispose the source in its owner.

Use the bar to move a task, its ends to resize duration and the progress control for completion. A row move changes outline order. Assignments and workload are separate from row order. Check business calendars and reject failed remote saves in your transport.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `tasks` | — | GanttTask[] | `[]` | Initial task records. Replace the array to open a different project. |
| `source` | — | import('@pdxui/core').DataSource<GanttTask> \| null | `null` | Shared project. Include the ancestors and prerequisites of all loaded tasks. |
| `workdays` | — | string[] | `[]` | Open dates in strictly increasing YYYY-MM-DD order. |
| `label` | `label` | string | `''` | Visible label text. |
| `editable` | `editable` | boolean | `false` |  |
| `reorderable` | `reorderable` | boolean | `false` | Move branches among siblings and allow explicit parent changes. Requires editable and a complete project. |
| `creatable` | `creatable` | boolean | `false` | Offer insertion by command and by drawing on a free stretch of the timeline. Requires editable. |
| `createId` | — | () => string | `recordId` | Resolve a durable ID before insertion. |
| `contextMenu` | `contextmenu` | boolean | `false` | Enable row commands on right-click, Shift+F10 or long press. |
| `maxHeight` | `maxheight` | number | `420` |  |
| `dayWidth` | `daywidth` | number | `72` | Width in pixels per working day, from 36 to 144. |
| `showBaseline` | `showbaseline` | boolean | `true` | Show original date ranges underneath task bars when supplied. |
| `collapsed` | — | string[] | `[]` |  |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `selectTask(id)` | Inspect a visible task by its stable ID. |
| `undo()` | Undo the last project edit, including all successor shifts. |
| `redo()` | Reapply the last undone project edit. |

**Events:** `collapsed-change` → `detail: { value: string[] }` — Fired when the component writes `collapsed`. Does not bubble.; `day-width-change` → `detail: { value: number }` — Fired when the component writes `dayWidth`. Does not bubble.; `pdx-task-change` → `detail: { id: string; task: GanttTask }` — Fired when the task changes.; `pdx-task-create` → `detail: { id: string; task: GanttTask }` — Fired on `pdx-task-create`.; `pdx-task-error` → `detail: { id: string; error: unknown }` — Fired on `pdx-task-error`.; `pdx-task-select` → `detail: { id: string }` — Fired on `pdx-task-select`.; `show-baseline-change` → `detail: { value: boolean }` — Fired when the component writes `showBaseline`. Does not bubble.

**Renders:** roles `alert` · `cell` · `columnheader` · `group` · `region` · `row` · `rowgroup` · `rowheader` · `slider` · `status` · `table`

**Parts:** `[data-part="toolbar"]` — History and zoom controls.; `[data-part="viewport"]` — The shared scroll area for the hierarchy and bars.; `[data-part="bar"]` — A task or milestone.; `[data-part="links"]` — Dependency lines.; `[data-part="preview"]` — Proposed working dates and movement constraints during a drag.; `[data-part="inspector"]` — Details and controls for the selected task.

**Shapes:** `Endpoint { id: string; end: 'S' | 'F' }` · `GanttGesture { id: string; start: number; pointer: number; direction: number; delta: Signal<number>; from?: number; adjust?: 'duration' | 'progress' }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Product launch** — Drag the dotted grip beside Build above Design. The dates stay fixed. Click the grip to move Build to the top level, or press Up and Down to reorder siblings. Drag Brief one day later or focus its bar and press Alt + Right. Compare its new position with the dashed line below it. Toggle Baseline to hide the original dates. Select Design. Its end grip changes the number of working days and the triangle changes progress. A resource label names the assignee. Reordering rows does not change the assignee or allocate hours. Drag Design to see its allowed starts. Hold near an edge to scroll or press Escape to cancel. Select Brief, then drag its finish point to the start of Build. You can also tap the two points or focus each and press Enter. Choose Edit dependency and set a lag of 2. Undo restores the previous link. A second Undo removes it. Draw across empty days to create a task. Right-click a bar, press Shift+F10 or long-press to add a subtask. Try making Brief depend on Design. The project rejects the cycle.

```html
<pdx-gantt label="Launch plan" :tasks="tasks" :workdays="days" editable reorderable creatable context-menu></pdx-gantt>
```

```js
const days = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05',
  '2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-15', '2026-06-16'];
const tasks = [
  { id: 'brief', title: 'Brief', resource: 'Product', duration: 2, progress: 85,
    baselineStart: days[0], baselineFinish: days[1] },
  { id: 'design', title: 'Design', parent: 'brief', resource: 'Studio', duration: 3,
    after: ['brief'], progress: 40, baselineStart: days[2], baselineFinish: days[4] },
  { id: 'build', title: 'Build', parent: 'brief', resource: 'Engineering', duration: 4,
    links: [{ from: 'design', type: 'SS', lag: 1 }], progress: 15 },
  { id: 'review', title: 'Review', resource: 'QA', duration: 2, after: ['design', 'build'] },
  { id: 'ship', title: 'Release', duration: 0, milestone: true, after: ['review'] },
];
```

**Save and retry** — Select Copy and drag the narrow grip at the top to add one workday. Proofread moves too. Drag the triangle below Copy to change completion. You can also focus a grip and use the arrow keys. Move Proofread above Copy with its grip to save a new row order. The status reads the same DataSource as the timeline. Save changes, then retry the first rejected save.

```html
<pdx-gantt label="Editorial calendar" :source="source" :workdays="days" editable reorderable></pdx-gantt>
<p class="pdx-txt-small" role="status">{{ state }}</p>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
const days = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05'];
type Item = { id: string; title: string; duration: number; progress: number; order?: number; after?: string[] };
let records: Item[] = [
  { id: 'copy', title: 'Copy', duration: 2, progress: 30 },
  { id: 'proof', title: 'Proofread', duration: 1, progress: 0, after: ['copy'] },
];
let locked = true;
const source = createDataSource<Item>({
  pageSize: 0, history: true,
  transport: {
    read: async () => ({ data: records, total: records.length }),
    update: async (item) => {
      if (locked) {
        locked = false;
        throw new Error('Review in progress');
      }
      records = records.map(row => row.id === item.id ? item : row);
      return item;
    },
  },
});
const state = $derived((source.hasChanges() ? 'Pending' : 'Saved') + ' · Copy ' +
  (source.data().find(row => row.id === 'copy')?.progress ?? 0) + '%');
onDestroy(() => source.dispose());
```

**10,000 tasks** — Scroll across a year of work and down to the last team. The task column stays pinned. Focus the grip beside Team 1 and press End to move its entire branch to the bottom. Only the visible rows and date headings are rendered.

```html
@if (open) {
  <pdx-gantt label="Production" editable reorderable :tasks="tasks" :workdays="days" :day-width="48" :max-height="340"></pdx-gantt>
} @else {
  <pdx-button @click="open = true">Open 10,000 tasks</pdx-button>
}
```

```js
import { addDays, isWeekend } from '@pdxui/core';
let open = $signal(false);
const days = $derived(open ? Array.from({ length: 365 }, (_, i) => addDays('2026-01-01', i))
  .filter(day => !isWeekend(day)) : []);
const tasks = $derived(open ? Array.from({ length: 10000 }, (_, i) => ({
  id: String(i), title: i % 100 ? 'Task ' + i : 'Team ' + (1 + i / 100),
  parent: i % 100 ? String(i - i % 100) : null,
  duration: 2, earliest: days[Math.round((i % 100) / 99 * (days.length - 2))],
})) : []);
```

