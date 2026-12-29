### `<pdx-kanban>`

Columns of cards, moved by pointer, keyboard or menu.

**Takes a DataSource:** bind one to `:source`.

- Use `::items` to keep an array in board order. For shared changes and history pass `:source` with stable IDs, `pageSize: 0` and a numeric `order-field` (default `order`). Partial pages are read-only.
- A drop edits column and rank together. Cancel `before-move` to prevent it. Persist both fields through the source and check its error after sync. A tie can update multiple ranks in one undo step.
- Use `toolbar` and choose `column-actions`. Handle `column-command` with `changeKanbanColumns` from `@pdxui/ui/kanban/columns`. Validate occupancy and permissions on the server before closing a column.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | Shared cards. When set, moves update this source instead of writing items. Load the complete board to enable moves. |
| `orderField` | `orderfield` | string | `'order'` | Numeric rank within a source column. Leave gaps or use a decimal field for single-row moves. |
| `columns` | — | { key: string; label: string; limit?: number }[] | `[]` | The columns, in order: a `key` its items' column field holds, a `label`, and an optional `limit`. |
| `toolbar` | `toolbar` | boolean | `false` | Show the optional command bar above the scrolling columns. |
| `columnActions` | — | ('add' \| 'rename' \| 'move' \| 'close')[] | `['add', 'rename', 'move', 'close']` | Column commands in the toolbar. Move also enables dragging column headers. Pass an empty list for a custom-only toolbar. |
| `columnField` | `columnfield` | string | `'status'` | The item field that names its column. |
| `keyField` | `keyfield` | string | `'id'` | The item field that identifies it. |
| `titleField` | `titlefield` | string | `'title'` | The item field a card shows, and the announcements name it by. |
| `label` | `label` | string | `''` | The board's accessible name. Empty: «Board». |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | The cards are shown and not moved. |
| `loadError` | — | Error \| null | `null` | The error of the app's last load of the cards (#1916), or null. While it is set, the error alert takes the board's place: a failed load is not an empty board. |
| `items` | — | T[] | `[]` | The cards. The component writes a new array on a move: the item a copy with its column field set. |
| `activeColumn` | `activecolumn` | string | `''` | Selected column key for the editor. An absent key falls back to the first column. |

**Events:** `active-column-change` → `detail: { value: string }` — Fired when the component writes `activeColumn`. Does not bubble.; `before-move` → `detail: { item: T; from: { column: string; index: number }; to: { column: string; index: number } }` — Asked before every move; `preventDefault()` refuses it and the board stays as it was.; `column-command` → `detail: { type: 'add' | 'rename' | 'move' | 'close'; key: string; label: string; index: number }` — A requested edit. The app supplies any new key and applies the change to columns.; `items-change` → `detail: { value: T[] }` — Fired when the component writes `items`. Does not bubble.; `move` → `detail: { item: T; from: { column: string; index: number }; to: { column: string; index: number } }` — A move was made in source or items. The event item is the moved copy.; `pdx-retry` — Retry for array mode. A source refreshes itself when Retry is pressed.

**Renders:** roles `group`

**Slot:** `toolbarStart` — Commands before the column editor.; `toolbarEnd` — Commands after the column editor.; `error` — Shown in place of the error alert's message and Retry while `load-error` is set: a snippet `error(err, retry)`, the error and the function that emits `pdx-retry`.; `cardContent` — What a card draws; without it, its title.

**States:** `:state(lifted)` — A card is picked up from the keyboard.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(error)` — The app's load failed (`load-error`): the error alert says so, with Retry, in the place of the board and its empty columns.

**Parts:** `[data-part="toolbar"]` — Optional command bar above the columns.; `[data-part="root"]` — The board, `role="group"` named by `label`.; `[data-part="column"]` — A column; `[data-column]` is its key, `[data-over]` marks one over its limit.; `[data-part="header"]` — A column's title and count.; `[data-part="count"]` — The number of cards, with the limit when the column has one.; `[data-part="list"]` — A column's list of cards, named by its title.; `[data-part="card"]` — A card, the list item the keyboard moves; `[data-key]` is its key.; `[data-part="moveButton"]` — A card's Move menu button.; `[data-part="empty"]` — What an empty column says.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, in the board's place while `load-error` is set.

**Tokens:** `--pdx-kanban-drop-bg` — A column's background while a card is held over it (default: the primary's soft tint).; `--pdx-kanban-drop-border` — The ring inside a column a card is held over (default: the primary).; `--pdx-kanban-incoming` — Written by the board while a card is dragged, not set by a page: the dragged card's height and the gap, which the column it is held over reserves at its end.; `--pdx-kanban-column-width`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Drag a card by its body, or focus the board and press Space to pick a card up, the arrows to carry it, Space to drop it. The ⋯ menu moves a card with single clicks. `::items` holds the result; Doing has a limit of 2.

```html
<pdx-kanban label="Sprint board" :columns="columns" ::items="tasks" @move="onMove"></pdx-kanban>
<p class="pdx-txt-small pdx-ink-muted">{{ last }}</p>
```

```js
const columns = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'Doing', limit: 2 },
  { key: 'done', label: 'Done' },
];
let tasks = $signal([
  { id: 't1', title: 'Write the release notes', status: 'todo' },
  { id: 't2', title: 'Fix the login redirect', status: 'todo' },
  { id: 't3', title: 'Review the pricing page', status: 'doing' },
  { id: 't4', title: 'Ship the theme picker', status: 'done' },
]);
let last = $signal('No move yet.');

function onMove(e) {
  const { item, from, to } = e.detail;
  last = item.title + ': ' + from.column + ' → ' + to.column + ', position ' + (to.index + 1);
}
```

**Refusing a move** — `before-move` is asked first, whichever way the card moves. Here a card reaches Done only from Review: `preventDefault()` refuses the rest, the board stays as it was, and the refusal is announced.

```html
<pdx-kanban label="Workflow" :columns="columns" ::items="tasks" @before-move="onBeforeMove"></pdx-kanban>
<p class="pdx-txt-small pdx-ink-muted">{{ refused }}</p>
```

```js
const columns = [
  { key: 'todo', label: 'To do' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Done' },
];
let tasks = $signal([
  { id: 'w1', title: 'Draft the contract', status: 'todo' },
  { id: 'w2', title: 'Approve the budget', status: 'review' },
]);
let refused = $signal('');

function onBeforeMove(e) {
  const { item, from, to } = e.detail;
  if (to.column === 'done' && from.column !== 'review') {
    e.preventDefault();
    refused = item.title + ' cannot skip Review.';
  } else {
    refused = '';
  }
}
```

**Task board** — Move a ticket by dragging, using its menu or pressing Space and the arrow keys. Open accepts two tickets. Drag a column by its heading or use the arrows in Columns.

```html
<pdx-kanban toolbar :column-actions="commands" ::active-column="chosen" @column-command="onColumn"
  label="Support tickets" :columns="columns" ::items="tickets" key-field="ref" column-field="stage" title-field="subject"
  :readonly="locked" @before-move="checkMove" @move="saveMove()">
  @snippet toolbarStart() {
    <pdx-button variant="primary" size="sm" :ref="taskTrigger" :disabled="locked" aria-label="New task" title="New task">
      <span class="task-icon"><pdx-icon name="plus" size="sm" /></span><span class="task-label">New task</span>
    </pdx-button>
  }
  @snippet toolbarEnd() {
    <span class="pdx-toolbar-spacer"></span>
    <pdx-button variant="ghost" size="sm" aria-label="Undo" title="Undo" :disabled="locked || !history.canUndo()" @click="travel(true)"><pdx-icon name="undo" size="sm" /></pdx-button>
    <pdx-button variant="ghost" size="sm" aria-label="Redo" title="Redo" :disabled="locked || !history.canRedo()" @click="travel(false)"><pdx-icon name="redo" size="sm" /></pdx-button>
    <pdx-button variant="ghost" size="sm" aria-label="Board settings" title="Board settings" :ref="settingsTrigger"><pdx-icon name="settings" size="sm" /></pdx-button>
  }
  @snippet cardContent(ticket) {
    <div class="board-ticket">
      @if (!compact) { <span class="pdx-txt-small pdx-ink-muted">{{ ticket.ref }}</span> }
      <span class="pdx-txt-body">{{ ticket.subject }}</span>
      @if (!compact) { <pdx-badge :variant="ticket.priority === 'high' ? 'danger' : 'muted'" :value="ticket.priority" /> }
    </div>
  }
</pdx-kanban>
<p role="status" class="pdx-txt-small pdx-ink-muted">{{ message }}</p>
@if (conflict && !taskOpen) {
  <pdx-button variant="outline" size="sm" @click="reloadBoard">Reload board</pdx-button>
}
@if (taskTrigger) {
  <pdx-popover :anchor="taskTrigger" placement="bottom-start" ::open="taskOpen" aria-label="New task">
    @if (taskOpen) {
      <div class="panel">
        <strong>New task</strong>
        <pdx-input aria-label="Task title" placeholder="What needs doing?" @keydown="taskShortcut" ::value="subject" :disabled="locked" />
        <pdx-select label="Column" :options="columns" value-field="key" ::value="chosen" :disabled="locked" />
        <div class="tools">
          <pdx-button variant="primary" :action="addTask" aria-keyshortcuts="Control+Enter Meta+Enter">Add task</pdx-button>
          <span class="pdx-txt-small pdx-ink-muted">Ctrl / Cmd + Enter</span>
        </div>
        @if (conflict) {
          <pdx-button variant="outline" size="sm" @click="reloadBoard">Reload board</pdx-button>
        }
        @if (message && message !== 'Saved') { <span class="pdx-txt-small pdx-ink-muted">{{ message }}</span> }
      </div>
    }
  </pdx-popover>
}
@if (settingsTrigger) {
  <pdx-popover :anchor="settingsTrigger" placement="bottom-end" aria-label="Board settings">
    <div class="panel settings">
      <strong>Board settings</strong>
      <pdx-switch label="Compact cards" ::checked="compact" />
      <pdx-switch label="Reorder columns" ::checked="reorder" />
      <pdx-switch label="Manage board" ::checked="manage" />
      <pdx-switch label="Simulate conflict" ::checked="reject" />
      <pdx-switch label="Keep on this device" :checked="persistent" :disabled="locked" @checked-change="setPersistence($event.detail.value)" />
      <span class="pdx-txt-small pdx-ink-muted">Stores sample tickets in this browser. Switch off to remove the copy. Use sample data only.</span>
      <details class="sound">
        <summary>Save sound</summary>
        <p class="pdx-txt-small pdx-ink-muted">Choose a local file for successful saves. Conflicts and undo stay silent. The file stays on this device.</p>
        <div class="tools">
          <input hidden type="file" accept="audio/*" aria-label="Save sound file" :ref="picker" @change="chooseSound" />
          <pdx-button variant="outline" size="sm" @click="picker?.click()">Choose file</pdx-button>
          <span>{{ filename || 'No file selected' }}</span>
          <pdx-switch label="Play on save" :disabled="!filename" :checked="enabled" @checked-change="setSound($event.detail.value)" />
          <pdx-button variant="ghost" size="sm" :disabled="!enabled" @click="stopSound()">Stop sound</pdx-button>
          <output>{{ playback }}</output>
        </div>
      </details>
    </div>
  </pdx-popover>
}
```

```js
import type { AudioCue } from '@pdxui/core';
import { createAudioCue, createHistory, createLocalRecord, createPermissions, matchesPrimaryShortcut, onDestroy, onMount } from '@pdxui/core';
import { isBoard } from './board.pdx';
import { changeKanbanColumns } from '@pdxui/ui/kanban/columns';
import type { KanbanColumn, ColumnChange } from '@pdxui/ui/kanban/columns';

let picker = $signal<HTMLInputElement | null>(null);
let filename = $signal('');
let enabled = $signal(false);
let playback = $signal('Sound off');
let cue: AudioCue | undefined;
let turn = 0;

function chooseSound(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  cue?.dispose();
  cue = createAudioCue(file);
  filename = file.name;
  setSound(false);
}

function setSound(active: boolean) {
  turn++;
  enabled = active;
  cue?.setEnabled(active);
  playback = active ? 'Ready' : 'Sound off';
}

function stopSound() {
  turn++;
  cue?.stop();
  playback = 'Stopped';
}

async function playSound() {
  if (!cue || !enabled) return;
  const current = ++turn;
  const started = await cue.play();
  if (turn === current) playback = started ? 'Playback started' : 'Sound unavailable';
}

onDestroy(() => {
  turn++;
  cue?.dispose();
  cue = undefined;
});

let compact = $signal(false);
let manage = $signal(true);
let reject = $signal(false);
let busy = $signal(false);
let taskTrigger = $signal<HTMLElement | null>(null);
let settingsTrigger = $signal<HTMLElement | null>(null);
let taskOpen = $signal(false);
let reorder = $signal(true);
const commands = $derived(reorder ? ['add', 'rename', 'move', 'close'] : ['add', 'rename', 'close']);
let subject = $signal('');
let taskSerial = 103;
let chosen = $signal('new');
let message = $signal('');
const permissions = createPermissions(() => manage);
const allowed = permissions.hasPermission('board.edit');
const history = createHistory({ limit: 20 });
let serial = 0;
let columns = $signal<KanbanColumn[]>([
  { key: 'new', label: 'New' },
  { key: 'open', label: 'Open', limit: 2 },
  { key: 'solved', label: 'Solved' },
]);
const index = $derived(columns.findIndex(c => c.key === chosen));
const locked = $derived(busy || !allowed());
let tickets = $signal([
  { ref: 'SUP-101', subject: 'Cannot export to PDF', stage: 'new', priority: 'high' },
  { ref: 'SUP-102', subject: 'Invoice shows the wrong VAT', stage: 'open', priority: 'high' },
  { ref: 'SUP-103', subject: 'Dark mode on the login page', stage: 'open', priority: 'low' },
]);

function count(key: string) { return tickets.filter(t => t.stage === key).length; }
function snapshot() { return { columns, tickets, chosen }; }
function apply(value: ReturnType<typeof snapshot>) {
  columns = value.columns;
  tickets = value.tickets;
  chosen = value.chosen;
}

// Only committed columns and tickets belong on this device. The selected
// sound, permission choices and unsubmitted task title stay in this tab.
const record = createLocalRecord<ReturnType<typeof snapshot>>('pdx-demo:board:v1', isBoard);
let persistent = $signal(false);
let conflict = $signal(false);

function reloadBoard() {
  const copy = record.load();
  if (copy.ok === false) {
    message = copy.reason === 'invalid' ? 'Cannot read this device copy.' : 'Device storage unavailable.';
    return;
  }
  conflict = false;
  persistent = !!copy.value;
  if (copy.value) {
    apply(copy.value);
    history.clear();
    message = 'Loaded from this device.';
  } else {
    message = 'Changes stay in this tab.';
  }
}
onMount(reloadBoard);

function failed(reason: string) {
  conflict = reason === 'conflict';
  message = conflict ? 'Conflict. Another tab changed this board.' : 'Could not save on this device.';
}

async function setPersistence(active: boolean) {
  if (locked) return;
  busy = true;
  const previous = persistent;
  persistent = active;
  try {
    const outcome = active ? await record.save(snapshot()) : await record.remove();
    if (outcome.ok === false) {
      persistent = previous;
      failed(outcome.reason);
      return;
    }
    conflict = false;
    message = active ? 'Saved on this device.' : 'Device copy removed.';
  } finally {
    busy = false;
  }
}

async function commit(next: ReturnType<typeof snapshot>) {
  if (reject) {
    message = 'Conflict. Previous board restored.';
    return false;
  }
  if (persistent) {
    const outcome = await record.save(next);
    if (outcome.ok === false) {
      failed(outcome.reason);
      return false;
    }
  }
  message = 'Saved';
  return true;
}

async function travel(back: boolean) {
  if (locked) return;
  const previous = snapshot();
  busy = true;
  try {
    const moved = back ? history.undo() : history.redo();
    if (moved && !await commit(snapshot())) {
      if (back) history.redo();
      else history.undo();
      apply(previous);
    }
  } finally {
    busy = false;
  }
}

// Keep an unacknowledged change out of history.
async function save(previous: ReturnType<typeof snapshot>, kind: 'column' | 'task' | 'move', next = snapshot()) {
  busy = true;
  try {
    if (!await commit(next)) {
      apply(previous);
      return;
    }
    if (kind === 'column') apply(next);
    history.push({ undo: () => apply(previous), redo: () => apply(next) });
    if (enabled) void playSound();
    if (kind === 'task') { subject = ''; taskOpen = false; }
  } finally {
    busy = false;
  }
}

function full(key: string) {
  const target = columns.find(c => c.key === key);
  return target?.limit != null && count(key) >= target.limit;
}

@action addTask() when (!locked && !!subject.trim() && index >= 0) with { concurrency: 'drop' } {
  const title = subject.trim();
  if (full(chosen)) {
    message = 'Column limit reached. Choose another column.';
    return;
  }
  const previous = snapshot();
  do { taskSerial += 1; } while (tickets.some(t => t.ref === 'SUP-' + taskSerial));
  tickets = [...tickets, { ref: 'SUP-' + taskSerial, subject: title, stage: chosen, priority: 'normal' }];
  await save(previous, 'task');
}

function taskShortcut(event: KeyboardEvent) {
  if (!addTask.enabled() || addTask.pending() || !matchesPrimaryShortcut(event, 'Enter', true)) return;
  event.preventDefault();
  return addTask.execute();
}

function onColumn(event: CustomEvent<{ type: 'add' | 'rename' | 'move' | 'close'; key: string; label: string; index: number }>) {
  const { type, key, label, index: position } = event.detail;
  if (type === 'add') {
    do { serial += 1; } while (columns.some(c => c.key === 'lane-' + serial));
    edit({ type, column: { key: 'lane-' + serial, label } });
  } else if (type === 'move') edit({ type, key, index: position });
  else if (type === 'rename') edit({ type, key, label });
  else edit({ type, key });
}
function edit(change: ColumnChange) {
  if (busy) return;
  const result = changeKanbanColumns(columns, change, { allowed: allowed(), count });
  if (result.ok === false) {
    message = result.reason === 'occupied' ? 'Move the cards first.' : 'No change made.';
    return;
  }
  const previous = snapshot();
  // Publish the new lanes only after acceptance so a conflict preserves the editor draft.
  const remaining = result.columns.some(c => c.key === previous.chosen) ? previous.chosen : result.columns[0].key;
  const selected = change.type === 'add' ? change.column.key : change.type === 'close' ? remaining : change.key;
  void save(previous, 'column', { ...previous, columns: result.columns, chosen: selected });
}

let before = snapshot();
function checkMove(e) {
  const { from, to } = e.detail;
  if (locked || (from.column !== to.column && full(to.column))) {
    e.preventDefault();
    message = 'Move refused. Check the column limit and permissions.';
    return;
  }
  before = snapshot();
}
function saveMove() { void save(before, 'move'); }
```

**Shared release queue** — Move a story into Ready or change its position. The release count and Undo read the same DataSource. The simulated server refuses the first save. Retry to keep the order, then reload to check what was saved.

```html
<pdx-kanban label="Release queue" :columns="columns" :source="source" order-field="rank">
  @snippet error(problem, retry) {
    <div class="queue-actions">
      <span>{{ problem.message }}</span>
      @if (source.hasChanges()) {
        <pdx-button size="sm" @click="source.sync()">Retry save</pdx-button>
        <pdx-button size="sm" variant="outline" @click="discard">Discard changes</pdx-button>
      } @else {
        <pdx-button size="sm" @click="retry()">Reload</pdx-button>
      }
    </div>
  }
</pdx-kanban>
<div class="queue-actions">
  <span class="pdx-txt-small" role="status">{{ ready }} ready · {{ state }}</span>
  <pdx-button size="sm" variant="outline" :disabled="busy || !source.history?.canUndo()" @click="source.history?.undo()">Undo move</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="busy || !source.history?.canRedo()" @click="source.history?.redo()">Redo move</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="busy || source.hasChanges()" @click="source.refresh()">Reload queue</pdx-button>
  <pdx-button size="sm" :disabled="busy || !source.hasChanges()" @click="source.sync()">Save queue</pdx-button>
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const columns = [{ key: 'draft', label: 'Draft' }, { key: 'ready', label: 'Ready' }];
let records = [
  { id: 'notes', title: 'Release notes', status: 'draft', rank: 20 },
  { id: 'guide', title: 'Migration guide', status: 'draft', rank: 10 },
  { id: 'news', title: 'Newsletter', status: 'ready', rank: 10 },
];
let locked = true;
const source = createDataSource<typeof records[number]>({
  pageSize: 0, history: true,
  transport: {
    read: async () => ({ data: records, total: records.length }),
    update: async (story) => {
      if (locked) {
        locked = false;
        throw new Error('Publishing was busy. Your moves are still pending.');
      }
      records = records.map(row => row.id === story.id ? story : row);
      return story;
    },
  },
});
const ready = $derived(source.data().filter(row => row.status === 'ready').length);
const busy = $derived(source.isLoading() || !!source.error());
const state = $derived(source.isLoading() ? 'Working…' : source.hasChanges() ? 'Unsaved moves' : 'Saved');
function discard() {
  source.cancelChanges();
  void source.refresh();
}
onDestroy(() => source.dispose());
```

**States**

```html
<div class="demo-stack">
  <span class="pdx-txt-small pdx-ink-muted">Readonly — shown, not moved</span>
  <pdx-kanban label="Readonly board" readonly :columns="columns" :items="tasks"></pdx-kanban>
  <span class="pdx-txt-small pdx-ink-muted">Disabled</span>
  <pdx-kanban label="Disabled board" disabled :columns="columns" :items="tasks"></pdx-kanban>
</div>
```

```js
const columns = [
  { key: 'todo', label: 'To do' },
  { key: 'done', label: 'Done' },
];
const tasks = [
  { id: 's1', title: 'Plan the sprint', status: 'todo' },
  { id: 's2', title: 'Close the retro', status: 'done' },
];
```

