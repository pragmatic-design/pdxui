# Load filter choices as the user types

Use `filterOptionsSource` for a large or changing vocabulary. Here the rows are local
and only the choices come from the server. A small fixed vocabulary can use `filterOptions`.

```pdx
<template>
  <pdx-data-grid :source="orders" :columns="columns" filterable />
</template>
<script>
import { createDataSource, type ColumnDef } from '@pdxui/core';

const orders = createDataSource({ data: [{ id: 1, city: 'Rome' }] });
const columns = [{
  field: 'city', type: 'enum', filterSearchable: true, filterMultiple: true,
  filterOptionsSource: async (query, request) => {
    const response = await fetch('/cities?q=' + encodeURIComponent(query), {
      signal: request?.signal,
    });
    if (!response.ok) throw new Error('Could not load cities');
    return response.json() as Promise<{ label: string; value: string }[]>;
  },
}] satisfies ColumnDef[];
</script>
```

Return an array like `[{"label":"Rome","value":"Rome"}]`. Match the type of the stored field,
even if the label is localized. Forward the abort signal so superseded requests stop.
For paged results, read `request?.offset` and call `request?.more?.()` if another page exists.

[Grid API and examples](../references/pdx-data-grid.md)
