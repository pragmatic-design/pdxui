# Cell Edit

Double-click a cell to edit. Enter saves, Escape cancels. Editors auto-created from column type (text → input, number → number input, boolean → checkbox).

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="cellDS" :columns="cellColumns" :editable="true" :edit-mode="'cell'" hover striped></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Cell edit
const cellColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true },
  { field: 'email', header: 'Email', width: 220, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80, editable: true },
];

const cellDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```
