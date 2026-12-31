# Column Resize

Drag a divider to give space to one column and take it from its neighbour. To resize Salary, drag the line between Role and Salary. Right-click or tap a divider for reset options, or press Shift+F10 on its header. Double-click to reset the pair. Name takes one share of the free space, Email takes two and Role fits its contents.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :ref="table" resize-mode="fit" :source="resizeDS" :columns="resizeColumns" hover striped></pdx-data-grid>
</div>
<div class="demo-row">
  <pdx-button variant="outline" @click="table?.grid?.resetWidths()">Reset column widths</pdx-button>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

let table = $signal(null);
const resizeColumns = [
  { field: 'name', header: 'Name', width: '*' },
  { field: 'email', header: 'Email', width: '2*' },
  { field: 'role', header: 'Role', width: 'content' },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR' },
];

const resizeDS = createDataSource({ data: data.slice(), pageSize: 0 });
```
