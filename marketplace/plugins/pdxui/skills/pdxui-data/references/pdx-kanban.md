### `<pdx-kanban>`

Columns of cards, moved by pointer, keyboard or menu.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `columns` | — | { key: string; label: string; limit?: number }[] | `[]` | The columns, in order: a `key` its items' column field holds, a `label`, and an optional `limit`. |
| `columnField` | `columnfield` | string | `'status'` | The item field that names its column. |
| `keyField` | `keyfield` | string | `'id'` | The item field that identifies it. |
| `titleField` | `titlefield` | string | `'title'` | The item field a card shows, and the announcements name it by. |
| `label` | `label` | string | `''` | The board's accessible name. Empty: «Board». |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | The cards are shown and not moved. |
| `loadError` | — | Error \| null | `null` | The error of the app's last load of the cards (#1916), or null. While it is set, the error alert takes the board's place: a failed load is not an empty board. |
| `items` | — | T[] | `[]` | The cards. The component writes a new array on a move: the item a copy with its column field set. |

**Events:** `before-move` → `detail: { item: T; from: { column: string; index: number }; to: { column: string; index: number } }` — Asked before every move; `preventDefault()` refuses it and the board stays as it was.; `items-change` → `detail: { value: T[] }` — Fired when the component writes `items`. Does not bubble.; `move` → `detail: { item: T; from: { column: string; index: number }; to: { column: string; index: number } }` — A move was made: `items` holds it, and `item` is the moved copy.; `pdx-retry` — Retry was pressed in the error alert: load the cards again, and clear `load-error` when they answer.

**Renders:** roles `group`

**Slot:** `error` — Shown in place of the error alert's message and Retry while `load-error` is set: a snippet `error(err, retry)`, the error and the function that emits `pdx-retry`.; `cardContent` — What a card draws; without it, its title.

**States:** `:state(lifted)` — A card is picked up from the keyboard.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(error)` — The app's load failed (`load-error`): the error alert says so, with Retry, in the place of the board and its empty columns.

**Parts:** `[data-part="root"]` — The board, `role="group"` named by `label`.; `[data-part="column"]` — A column; `[data-column]` is its key, `[data-over]` marks one over its limit.; `[data-part="header"]` — A column's title and count.; `[data-part="count"]` — The number of cards, with the limit when the column has one.; `[data-part="list"]` — A column's list of cards, named by its title.; `[data-part="card"]` — A card, the list item the keyboard moves; `[data-key]` is its key.; `[data-part="moveButton"]` — A card's Move menu button.; `[data-part="empty"]` — What an empty column says.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, in the board's place while `load-error` is set.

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

**Custom cards** — A `cardContent` snippet draws each card; the board keeps the moving, the menu and the announcements. `key-field`, `column-field` and `title-field` name the item's fields.

```html
<pdx-kanban label="Support tickets" :columns="columns" ::items="tickets" key-field="ref" column-field="stage" title-field="subject">
  @snippet cardContent(ticket) {
    <div class="ticket">
      <span class="pdx-txt-small pdx-ink-muted">{{ ticket.ref }}</span>
      <span class="pdx-txt-body">{{ ticket.subject }}</span>
      <pdx-badge :variant="ticket.priority === 'high' ? 'danger' : 'muted'">{{ ticket.priority }}</pdx-badge>
    </div>
  }
</pdx-kanban>
```

```js
const columns = [
  { key: 'new', label: 'New' },
  { key: 'open', label: 'Open' },
  { key: 'solved', label: 'Solved' },
];
let tickets = $signal([
  { ref: 'SUP-101', subject: 'Cannot export to PDF', stage: 'new', priority: 'high' },
  { ref: 'SUP-102', subject: 'Invoice shows the wrong VAT', stage: 'open', priority: 'high' },
  { ref: 'SUP-103', subject: 'Dark mode on the login page', stage: 'open', priority: 'low' },
]);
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

