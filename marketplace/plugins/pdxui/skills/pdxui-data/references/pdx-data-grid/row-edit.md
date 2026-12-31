# Row Edit

Click the pencil, Edit, in the command column. The entire row becomes editable with Save/Cancel buttons. Validation runs on Save.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="rowDS" :columns="rowColumns" :editable="true" :edit-mode="'row'" hover></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Row edit
const rowColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true, validators: [{ type: 'required' }] },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80, editable: true },
  { field: '_actions', header: '', width: 140, command: true },
];

const rowDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```
