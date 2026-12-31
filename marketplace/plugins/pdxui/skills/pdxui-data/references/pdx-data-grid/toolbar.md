# Toolbar

Toolbar with sort recap chips, reload button, and column chooser. Sort columns then see chips appear. Click chip to toggle direction, ✕ to remove.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarDS" :columns="toolbarColumns" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { typedData } from './state.pdx';

// ─── Toolbar ────────────────────────────────
const toolbarColumns = [
  { field: 'name', header: 'Name', width: 180 },
  { field: 'role', header: 'Role', width: 120 },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 120 },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80 },
  { field: 'joinedAt', header: 'Joined', type: 'date', width: 130 },
];

const toolbarDS = createDataSource({ data: typedData, pageSize: 0 });
```
