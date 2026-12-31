# Multiple Selection

Checkbox column with select-all header. Hold Shift for range select.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="multiDS" :columns="columns" selection="multiple" hover @pdx-selection-change="onSelect"></pdx-data-grid>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="sel-log">{{ selLog }}</div>
```

```js
import { data, columns } from './state.pdx';
import { createDataSource } from '@pdxui/core';

const multiDS = createDataSource({ data: data.slice(), pageSize: 0 });
let selLog = $signal('Select rows to see events...');

function onSelect(evt) {
  const count = evt.detail.count;
  const ids = evt.detail.selected;
  selLog = count + ' row' + (count !== 1 ? 's' : '') + ' selected: IDs [' + ids.join(', ') + ']';
}
```
