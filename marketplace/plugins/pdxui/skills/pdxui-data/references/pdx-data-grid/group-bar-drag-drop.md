# Group Bar (Drag & Drop)

Enable `show-group-bar` to show a drop zone above the grid. Drag column headers to the bar to group. Remove chips to ungroup.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupDS" :columns="columns" :show-group-bar="true" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, columns } from './state.pdx';

const groupDS = createDataSource({ data: products.slice(), pageSize: 0 });
```
