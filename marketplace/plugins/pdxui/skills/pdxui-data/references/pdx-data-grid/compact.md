# Compact

Reduced padding for denser data views. Use the `compact` prop.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="basicData" :columns="compactColumns" label="Team members, compact" compact hover></pdx-data-grid>
</div>
```

```js
import { basicData } from './state.pdx';

// ─── Compact columns ────────────────────────
const compactColumns = [
  { field: 'id', header: 'ID', width: 50, type: 'number' },
  { field: 'name', header: 'Name', width: 160 },
  { field: 'email', header: 'Email', width: 200 },
  { field: 'role', header: 'Role', width: 100 },
];
```
