### `<pdx-sortable-list>`

A list the user can put in another order, by dragging a row's handle or from the keyboard alone.

It emits `pdx-reorder` with the indices and never writes to `items`: the application applies the
move, so the array it owns stays the one source of truth.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | The data items to render. |
| `idField` | `idfield` | string | `'id'` | How a row is identified. Empty: the row's index. |
| `labelField` | `labelfield` | string | `'label'` | What a row shows without an `item` slot, and what names its handle either way. |
| `handle` | `handle` | string | `''` | A selector inside the row that the POINTER may grab. Empty: the rendered handle. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `axis` | `axis` | 'vertical' \| 'horizontal' | `'vertical'` | vertical (the default) or horizontal. |

**Events:** `pdx-reorder` → `detail: { from: number; to: number; id: unknown }` — A row was dropped at another position: `from` and `to` are indices into `items`, `id` the row's `id-field`. The list is not changed: the application moves the item.

**Renders:** roles `list`

**Slot:** `item` — Renders one row's content: a snippet `item(item, index)`. Without it the row shows the item's `label-field`.

**States:** `:state(disabled)` — `disabled` is set: nothing can be moved, and the handles are `aria-disabled`.

**Parts:** `[data-part="list"]` — The `role="list"` `<ul>`, framed.; `[data-part="item"]` — A row, `<li>`. The row lifted from the keyboard carries `pdx-sortable-item-lifted`.; `[data-part="handle"]` — A row's handle, the button the pointer grabs and the keyboard moves.; `[data-part="body"]` — A row's content.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Drag a handle, or use the keyboard** — Grab the handle with the pointer, or Tab to it and press Space to lift, the arrows to move, Space to drop, Escape to cancel.

```html
<div class="demo-stack narrow">
  <pdx-sortable-list :items="tasks" @pdx-reorder="onReorder"></pdx-sortable-list>
  <p class="pdx-txt-small pdx-ink-muted">Order: {{ orderLine }}</p>
</div>
```

```js
import { useSortableTasks } from './state.pdx';

// The disabled section shows the same list, in the order this one leaves it (state.pdx.ts).
const sortableTasks = useSortableTasks();
const tasks = $derived(sortableTasks.tasks());
function onReorder(e) { sortableTasks.onReorder(e); }

const orderLine = $derived(tasks.map(t => t.label).join(' · '));
```

**Rows you render yourself** — The `item` snippet, `item(item, index)`, takes over the row's content. The handle stays the component's, so the keyboard path keeps working whatever you put in the row.

```html
<div class="demo-stack narrow">
  <pdx-sortable-list :items="steps" @pdx-reorder="onStepReorder">
    @snippet item(item, index) {
      <div class="step-row">
        <pdx-badge :value="index + 1"></pdx-badge>
        <div>
          <strong>{{ item.label }}</strong>
          <div class="pdx-txt-small pdx-ink-muted">{{ item.owner }}</div>
        </div>
      </div>
    }
  </pdx-sortable-list>
</div>
```

```js
import { move } from './data.pdx';

let steps = $signal([
  { id: 'a', label: 'Collect the logs', owner: 'Support' },
  { id: 'b', label: 'Reproduce', owner: 'Engineering' },
  { id: 'c', label: 'Ship the fix', owner: 'Engineering' },
]);

function onStepReorder(e) { steps = move(steps, e.detail); }
```

**Horizontal** — `axis="horizontal"` lays the rows side by side, and the left/right arrows move them. Tab order and the announcements are the same.

```html
<div class="demo-stack">
  <pdx-sortable-list axis="horizontal" :items="columns" @pdx-reorder="onColumnReorder"></pdx-sortable-list>
</div>
```

```js
import { move } from './data.pdx';

let columns = $signal([
  { id: 'n', label: 'Name' },
  { id: 's', label: 'Status' },
  { id: 'o', label: 'Owner' },
]);

function onColumnReorder(e) { columns = move(columns, e.detail); }
```

**Disabled** — The handles are dimmed, and neither the pointer nor the keyboard lifts a row.

```html
<div class="demo-stack narrow">
  <pdx-sortable-list disabled :items="tasks"></pdx-sortable-list>
</div>
```

```js
import { useSortableTasks } from './state.pdx';

// The list the first section reorders (state.pdx.ts).
const sortableTasks = useSortableTasks();
const tasks = $derived(sortableTasks.tasks());
```

**Accessibility** — The handle is a real button carrying `aria-roledescription="draggable"` — not `aria-grabbed`, which WAI-ARIA 1.1 deprecated. Every handle points at one off-screen block of instructions, the list costs a single Tab stop, and each step is announced by position: “Position 2 of 4”, never an index.

```html
<div class="options-table">
  <div class="opt-header"><span>Keys</span><span>What it does</span></div>
  <div class="opt-row"><code>Tab</code><span>Into the list — one stop for the whole list</span></div>
  <div class="opt-row"><code>↑ ↓</code><span>Move between handles, or move the lifted row</span></div>
  <div class="opt-row"><code>Space / Enter</code><span>Lift the row, then drop it</span></div>
  <div class="opt-row"><code>Escape</code><span>Put the lifted row back where it started</span></div>
  <div class="opt-row"><code>Home / End</code><span>First and last handle</span></div>
</div>
```

