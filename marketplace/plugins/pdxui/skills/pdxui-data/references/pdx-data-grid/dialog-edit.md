# Dialog Edit

Click the pencil, Edit, to open a form dialog auto-generated from editable columns. Full form validation, Save/Cancel buttons.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="dialogDS" :columns="dialogColumns" :editable="true" :edit-mode="'dialog'" hover></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Dialog edit
const dialogColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true, validators: [{ type: 'required' }] },
  { field: 'email', header: 'Email', type: 'email', width: 220, editable: true, validators: [{ type: 'email' }] },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: '_actions', header: '', width: 140, command: true },
];

const dialogDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```
