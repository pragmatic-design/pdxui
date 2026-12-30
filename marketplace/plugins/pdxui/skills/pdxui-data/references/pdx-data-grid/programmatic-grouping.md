# Programmatic Grouping

Use the `group-by` prop to set initial grouping. Accepts an array of `{ field, dir? }` descriptors.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="progDS" :columns="columns" :group-by="groupByCategory" :show-group-bar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, columns } from './state.pdx';

const progDS = createDataSource({ data: products.slice(), pageSize: 0 });
const groupByCategory = [{ field: 'category' }];
```
