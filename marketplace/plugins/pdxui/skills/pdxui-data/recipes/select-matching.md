# Select matching rows across pages

Use multiple selection for a bulk action. The header selects the visible page.
The second action expands the selection to every matching ID.

```pdx
<template>
  <pdx-data-grid :source="orders" :columns="columns" selection="multiple"
    @pdx-selection-change="recordSelection" />
  <output>{{ selected.length }} selected</output>
</template>
<script>
import { createDataSource } from '@pdxui/core';

const orders = createDataSource({
  data: [{ id: 1, name: 'Tea' }, { id: 2, name: 'Coffee' }, { id: 3, name: 'Milk' }],
  pageSize: 2, selection: { mode: 'multiple' },
});
const columns = [{ field: 'name' }];
let selected = $signal<unknown[]>([]);
function recordSelection(event: CustomEvent<{ selected: unknown[] }>) {
  selected = event.detail.selected;
}
</script>
```

The event carries IDs. The source also tracks them because it opted into selection.
With a remote transport, `getAllIds()` reads matching rows using `all: true`, the current
filters and sort, then extracts IDs. Support that flag in the transport. A normal page
response would silently limit the operation. Only send the IDs to the bulk endpoint
when the user confirms the action.

[Grid API and examples](../references/pdx-data-grid.md)
