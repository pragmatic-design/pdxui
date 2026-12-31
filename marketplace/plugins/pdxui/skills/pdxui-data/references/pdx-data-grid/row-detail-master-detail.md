# Row Detail (Master-Detail)

`expandable` adds a chevron to each row. Click to expand and show a detail panel. Use the `detail(row)` snippet for custom content.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="detailDS" :columns="detailColumns" :expandable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { typedData } from './state.pdx';

// ─── Row detail ────────────────────────────
const detailColumns = [
  { field: 'name', header: 'Name', width: 180 },
  { field: 'role', header: 'Role', width: 120 },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 120 },
];

const detailDS = createDataSource({ data: typedData, pageSize: 0 });
```
