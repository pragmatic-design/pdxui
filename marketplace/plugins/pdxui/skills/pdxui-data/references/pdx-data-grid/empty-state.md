# Empty State

When there is no data, a customizable empty state appears. It is a status, so a filter that leaves nothing is announced; the pager reads "0 of 0" and offers no page.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="emptyData" :columns="typedColumns" label="Archived employees" empty-title="No records found" empty-icon="search"></pdx-data-grid>
</div>
```

```js
import { typedColumns } from './state.pdx';

const emptyData = [];
```
