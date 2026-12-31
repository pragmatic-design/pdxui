# Typed Columns + Sort

Explicit column definitions with types. Click a header — or press Enter on it — to sort. Hold Shift for multi-sort. Types control alignment and formatting (number=right, boolean=center, date=locale).

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="typedDS" :columns="typedColumns" label="Employees" striped hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';

import { typedColumns } from './state.pdx';

const typedData = [
  { id: 1, name: 'Alice Johnson', email: 'alice@acme.com', role: 'Engineer', salary: 95000, isActive: true, joinedAt: '2022-03-15' },
  { id: 2, name: 'Bob Smith', email: 'bob@acme.com', role: 'Designer', salary: 82000, isActive: true, joinedAt: '2021-07-01' },
  { id: 3, name: 'Carol White', email: 'carol@acme.com', role: 'PM', salary: 105000, isActive: false, joinedAt: '2020-01-10' },
  { id: 4, name: 'David Brown', email: 'david@acme.com', role: 'Engineer', salary: 98000, isActive: true, joinedAt: '2023-06-20' },
  { id: 5, name: 'Eve Davis', email: 'eve@acme.com', role: 'DevOps', salary: 91000, isActive: true, joinedAt: '2022-11-05' },
  { id: 6, name: 'Frank Miller', email: 'frank@acme.com', role: 'QA', salary: 78000, isActive: false, joinedAt: '2019-09-12' },
  { id: 7, name: 'Grace Lee', email: 'grace@acme.com', role: 'Engineer', salary: 102000, isActive: true, joinedAt: '2021-02-28' },
  { id: 8, name: 'Henry Wilson', email: 'henry@acme.com', role: 'Designer', salary: 85000, isActive: true, joinedAt: '2023-01-15' },
];

const typedDS = createDataSource({ data: typedData, pageSize: 0 });
```
