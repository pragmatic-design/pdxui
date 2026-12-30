# Custom Operators

`filterOperators` on a column limits available operators. Try filtering by product prefix or by a minimum number of units.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<pdx-data-grid label="Warehouse" :source="source" :columns="columns" filterable></pdx-data-grid>
```

```js
import { createDataSource } from '@pdxui/core';

const columns = [
  { field: 'name', header: 'Product', filterOperators: ['startswith', 'eq'] },
  { field: 'stock', header: 'Units', type: 'number', filterOperators: ['gte', 'eq'] },
];
const source = createDataSource({
  data: [{ id: 1, name: 'Keyboard', stock: 7 }, { id: 2, name: 'Mouse', stock: 24 }],
});
```
