# TreeList · hours by account

Search for Account 0001 to see its parent, even in a closed group. Select an account or its group. Scroll to another group or close the branch, then adjust the hours on the selected account. Undo and redo keep the same record even when its row is outside the window. Export includes unsaved changes, account IDs and parent IDs for the whole ledger.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
@if (ledger) {
  <div class="tools">
    <pdx-button size="sm" :disabled="!current" @click="add()">Add 1 hour</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!history.canUndo()" @click="history.undo()">Undo</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!history.canRedo()" @click="history.redo()">Redo</pdx-button>
    <pdx-button size="sm" variant="outline" @click="download()">Export all</pdx-button>
  </div>
  <p class="pdx-txt-small" role="status">{{ summary }}</p>
  <pdx-data-grid label="Accounts" :source="ledger" :columns="columns" selection="single" show-toolbar search
    tree-parent="parent" :tree-expanded="groups" virtual-scroll :max-height="320" :row-height="44"
    @pdx-selection-change="accountId = $event.detail.selected[0]"></pdx-data-grid>
} @else {
  <pdx-button @click="openLedger()">Open 10,000 accounts</pdx-button>
}
```

```js
import { createDataSource, createHistory, onDestroy, saveBlob, toCsv, type DataSource } from '@pdxui/core';

type Account = { id: number; parent: number | null; name: string; hours: number };
const columns = [
  { field: 'name', header: 'Account', sortable: true, searchable: true, minWidth: 180 },
  { field: 'hours', header: 'Hours', type: 'number', sortable: true },
];
const groups = Array.from({ length: 100 }, (_, i) => i * 100);
const history = createHistory({ limit: 50 });
let ledger = $signal<DataSource<Account> | null>(null);
let accountId = $signal<number | undefined>(undefined);
const current = $derived(ledger?.localRows?.()?.find(row => row.id === accountId));
const summary = $derived(current
  ? current.name + ' · ' + current.hours + (current.hours === 1 ? ' hour' : ' hours')
  : 'Select an account to adjust its hours.');

function openLedger() {
  const data = Array.from({ length: 10000 }, (_, id) => ({
    id, parent: id % 100 ? id - id % 100 : null,
    name: (id % 100 ? 'Account ' : 'Group ') + String(id).padStart(4, '0'),
    hours: id % 8,
  }));
  ledger = createDataSource({ data, pageSize: 0, history });
}
function add() {
  if (current) ledger?.patch(current.id, { hours: current.hours + 1 });
}
function download() {
  if (!ledger) return;
  const csv = toCsv(ledger.localRows?.() ?? ledger.data(), [
    { field: 'id', header: 'ID' }, { field: 'parent', header: 'Parent' }, ...columns,
  ]);
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'accounts.csv');
}
onDestroy(() => ledger?.dispose());
```
