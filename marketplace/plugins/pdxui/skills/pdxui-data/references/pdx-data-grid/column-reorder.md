# Column Reorder

Drag column headers to reorder. Also available from the column chooser in the toolbar. Set `reorderable: false` on a column to pin its position.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="reorderDS" :columns="columns" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { data, columns } from './state.pdx';
import { createDataSource } from '@pdxui/core';

const reorderDS = createDataSource({ data: data.slice(), pageSize: 0 });
```
