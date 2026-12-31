# Batch Edit

Double-click to edit cells. Changes are buffered (yellow highlight) until Save All. Revert discards all pending changes.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="batchDS" :columns="batchColumns" :editable="true" :edit-mode="'batch'" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Batch edit
const batchColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true },
  { field: 'email', header: 'Email', width: 220, editable: true },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
];

const batchDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```
