# Snippets

A custom cell with `@snippet cell(row, column, value)`, one for every column: it switches on `column.field`, and the columns it draws nothing for are the grid's. A custom header with `@snippet header(column)`, the empty state with `@snippet empty()`.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="slotData" :columns="slotColumns" label="Users" hover>
    @snippet cell(row, column, value) {
      @if (column.field === 'name') {
        <div class="user-cell">
          <pdx-avatar size="xs" :name="row.name"></pdx-avatar>
          <strong>{{ value }}</strong>
        </div>
      }
    }
  </pdx-data-grid>
</div>
```

```js
import { status } from '@pdxui/core';

// ─── Slot/cell demo — custom cell rendering ───────────
// The name column renders through the `cell` snippet in the template; the status column through a
// typed cell renderer — not a `format` function returning markup, which the grid shows as text.
const slotColumns = [
  { field: 'name', header: 'User', width: 220 },
  { field: 'email', header: 'Email', width: 200 },
  { field: 'role', header: 'Role', width: 120 },
  { field: 'status', header: 'Status', width: 110, cell: status({ tones: { Active: 'success', Away: 'warning', Offline: 'muted' } }) },
];

const slotData = [
  { id: 1, name: 'Alice Johnson', email: 'alice@acme.com', role: 'Engineer', status: 'Active' },
  { id: 2, name: 'Bob Smith', email: 'bob@acme.com', role: 'Designer', status: 'Away' },
  { id: 3, name: 'Carol White', email: 'carol@acme.com', role: 'PM', status: 'Active' },
  { id: 4, name: 'David Brown', email: 'david@acme.com', role: 'Engineer', status: 'Offline' },
];
```
