# Command Column

`command: true` on a column disables sort/filter/resize/reorder automatically. Show up to two icon buttons with `actions()`. For longer lists use `rowMenu()` with the same callbacks. Both pagers share one source. Use the arrow keys to navigate the menu and Escape to return to the row.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<button type="button" :aria-pressed="String(extended)" @click="extended = !extended">Include salary review</button>
<p role="status">{{ detail }}</p>
<div class="demo-container">
  <pdx-data-grid :source="commandDS" :columns="commandColumns" label="Team actions" hover
    pagination-position="both" pagination-layout="total | prev pages next"></pdx-data-grid>
</div>
```

```js
import { actions, createDataSource, rowMenu } from '@pdxui/core';
import { typedData } from './state.pdx';

let detail = $signal('Choose a row action.');
let extended = $signal(true);
const commands = [
  { key: 'name', icon: 'user', label: 'Profile', run: row => { detail = row.name + ' · ' + row.role; } },
  { key: 'date', icon: 'calendar', label: 'Start date', run: row => { detail = row.name + ' · ' + row.joinedAt; } },
  { key: 'salary', icon: 'chart-bar', label: 'Review salary', run: row => { detail = row.name + ' · ' + row.salary + ' EUR'; } },
];
function commandColumn(list: typeof commands) {
  const menu = list.length > 2;
  const slots = menu ? 1 : list.length;
  const width = 40 + slots * 36;
  const cell = menu
    ? rowMenu({ label: row => 'Actions for ' + row.name, items: list.map(c => ({ key: c.key, label: c.label, onSelect: c.run })) })
    : actions(list.map(c => ({ icon: c.icon, label: row => c.label + ' for ' + row.name, onClick: c.run })));
  return { field: '_actions', header: '', width, minWidth: width, command: true, cell };
}
const commandColumns = $derived([
  { field: 'name', header: 'Name', width: 180, minWidth: 140, frozen: 'left' },
  { field: 'role', header: 'Role', minWidth: 170 },
  { field: 'joinedAt', header: 'Joined', type: 'date', minWidth: 140 },
  commandColumn(extended ? commands : commands.slice(0, 2)),
]);
const commandDS = createDataSource({ data: typedData, pageSize: 4 });
```
