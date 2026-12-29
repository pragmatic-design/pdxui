### `<pdx-context-menu>`

A right-click menu.

For three to six short, flat actions, import `radialMenu` from
`@pdxui/ui/context-menu/radial` and bind `:layout="radialMenu"` on
`pdx-context-menu`. Omit the binding and import for the ordinary list.
Use the same `items` and `@pdx-select` for both. The menu falls back to the
list near an edge, at high zoom, with a custom item snippet or when commands
need separators, shortcuts or longer labels. Give the wrapped target a keyboard
focus stop. For a visible button bind its click to the menu's `show()` method.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] \| ((target: Element) => T[]) | `[]` | Menu items or a resolver called with the invocation target. Return an empty array from the resolver to omit the menu. |
| `layout` | — | typeof radialMenu \| null | `null` | Pass radialMenu for a ring of 3–6 short actions. The usual list handles complex items and tight spaces. |
| `disabled` | `disabled` | boolean | `false` | Disabled — prevents context menu from opening |
| `minWidth` | `minwidth` | number | `180` | Min width of the menu panel |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show(clientX?, clientY?)` | Shows it. |
| `close()` | Closes it. |
| `toggle(clientX?, clientY?)` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — The menu opened (`true`) or closed (`false`): its open state, read-only (#288). The parent never writes it, so it is not a model, and `::open` on it is an error.; `pdx-select` → `detail: { key: string; item: MenuItem }` — An entry was chosen.

**Renders:** roles `menu` · `menuitem` · `menuitemcheckbox` · `menuitemradio` · `presentation` · `separator`

**Slot:** `item` — Renders one menu entry: a snippet `item(item)`.

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="item"]` — The element reached as `[data-part="item"]`.; `[data-part="separator"]` — The element reached as `[data-part="separator"]`.; `[data-part="label"]` — The element reached as `[data-part="label"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Right-Click Area** — Right-click (or long-press on touch) anywhere in the box below — or Tab to it and press Shift+F10 or the menu key.

```html
<pdx-context-menu :items="menuItems" @pdx-select="onSelect">
  <div class="ctx-target" tabindex="0" role="group" aria-label="Document area">
    <p class="pdx-ink-muted">Right-click here for context menu</p>
  </div>
</pdx-context-menu>
<div class="event-log pdx-txt-mono pdx-txt-small" id="ctx-log">{{ ctxLog }}</div>
```

```js
import { useContextMenuLog } from './state.pdx';

// Both menus on the page write to this line (state.pdx.ts).
const contextMenuLog = useContextMenuLog();
const ctxLog = $derived(contextMenuLog.ctxLog());
function onSelect(e) { contextMenuLog.onSelect(e); }

const menuItems = [
  { key: 'cut', label: 'Cut', icon: 'scissors', shortcut: 'Ctrl+X' },
  { key: 'copy', label: 'Copy', icon: 'copy', shortcut: 'Ctrl+C' },
  { key: 'paste', label: 'Paste', icon: 'clipboard', shortcut: 'Ctrl+V' },
  { key: 'sep1', type: 'separator' },
  { key: 'select-all', label: 'Select All', shortcut: 'Ctrl+A' },
  { key: 'sep2', type: 'separator' },
  { key: 'delete', label: 'Delete', icon: 'trash', shortcut: 'Del', danger: true },
];
```

**Radial review actions** — Click the card, right-click a point or hold on touch. Compare the same commands in a list. A long label or a point near the screen edge also opens the list.

```html
<div class="review">
  <pdx-context-menu :ref="menu" :layout="ring ? radialMenu : null" :items="actions" @pdx-select="e => decide(e.detail.key)">
    <button type="button" class="review-card" @click="menu.show()" aria-haspopup="menu" aria-label="Review cover">
      <span class="pdx-txt-small pdx-ink-muted">Issue 12 · Cover story</span>
      <strong>City after rain</strong>
      <span class="pdx-txt-small">Review artwork</span>
    </button>
  </pdx-context-menu>
  <div class="review-options">
    <pdx-switch ::checked="ring" label="Radial layout"></pdx-switch>
    <output aria-live="polite">{{ status }}</output>
  </div>
</div>
```

```js
import { radialMenu } from '@pdxui/ui/context-menu/radial';

let menu = $signal(null);
let ring = $signal(true);
let status = $signal('Awaiting review');
const actions = $derived([
  { key: 'approve', label: 'Approve', icon: 'check', disabled: status === 'Approved' },
  { key: 'flag', label: 'Flag', icon: 'flag', disabled: status === 'Needs changes' },
  { key: 'hold', label: 'Hold', icon: 'pin', disabled: status === 'On hold' },
  { key: 'reset', label: 'Reset', icon: 'undo', disabled: status === 'Awaiting review' },
]);
function decide(key) {
  status = key === 'approve' ? 'Approved' : key === 'flag' ? 'Needs changes' : key === 'hold' ? 'On hold' : 'Awaiting review';
}
```

**With Disabled Items**

```html
<pdx-context-menu :items="disabledItems" @pdx-select="onSelect">
  <div class="ctx-target ctx-target-sm" tabindex="0" role="group" aria-label="Area with disabled items">
    <p class="pdx-ink-muted">Right-click — some items disabled</p>
  </div>
</pdx-context-menu>

<h3>One action on a cell, row or card</h3>
<p>Use Shift+F10, a right click or a touch hold to inspect a task. The menu reads its current ID after sorting.</p>
<button type="button" @click="explore = !explore" :aria-expanded="String(explore)">Compare tasks</button>
@defer (when (explore)) {
  @if (explore) {
    <pdx-context-menu :items="actionsFor" @pdx-select="e => e.detail.item.run()">
      <pdx-data-grid label="Task details" :data="tasks" :columns="fields"></pdx-data-grid>
      <pdx-kanban label="Task cards" :columns="lanes" ::items="tasks"></pdx-kanban>
    </pdx-context-menu>
    <output>{{ inspected }}</output>
  }
}
```

```js
import { useContextMenuLog } from './state.pdx';

const contextMenuLog = useContextMenuLog();
function onSelect(e) { contextMenuLog.onSelect(e); }

const disabledItems = [
  { key: 'undo', label: 'Undo', icon: 'undo', shortcut: 'Ctrl+Z', disabled: true },
  { key: 'redo', label: 'Redo', icon: 'redo', shortcut: 'Ctrl+Y', disabled: true },
  { key: 'sep', type: 'separator' },
  { key: 'save', label: 'Save', icon: 'save', shortcut: 'Ctrl+S' },
  { key: 'export', label: 'Export', icon: 'download' },
];
let explore = $signal(false);
let inspected = $signal('Choose a task');
const fields = [{ field: 'title', header: 'Task', sortable: true }, { field: 'status', header: 'Status' }];
const lanes = [{ key: 'todo', label: 'To do' }, { key: 'done', label: 'Done' }];
let tasks = $signal([
  { id: 'release', title: 'Release notes', status: 'todo' },
  { id: 'audit', title: 'Audit', status: 'done' },
]);

function actionsFor(target: Element) {
  const row = target.closest<HTMLElement>('[data-row-id], [data-part="card"]');
  const id = row?.dataset.rowId ?? row?.dataset.key;
  const task = tasks.find(t => t.id === id);
  if (!task) return [];
  const actions = [{ key: 'inspect', label: 'Inspect ' + task.title, run: () => { inspected = task.title; } }];
  const field = target.closest<HTMLElement>('[data-field]')?.dataset.field;
  if (field === 'status') actions.push({ key: 'status', label: 'Read status', run: () => { inspected = task.status; } });
  return actions;
}
```

