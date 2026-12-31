# Tree data

Rows with children: `tree-children` names the field that holds them (or `tree-parent`, for flat rows that name their parent). The toggle opens a row, Right and Left open and close it from the keyboard, a sort orders siblings, and a search keeps the ancestors of a match open. `Archive` loads its children the first time it opens.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="folders" :columns="treeColumns" :load-children="loadChildren"
    tree-children="children" tree-has-children="lazy" :tree-expanded="[1]"
    label="Project files" show-toolbar search></pdx-data-grid>
</div>
```

```js
// ─── A folder tree ──────────────────────────
const treeColumns = [
  { field: 'name', header: 'Name', sortable: true, searchable: true },
  { field: 'kind', header: 'Kind', width: 120 },
  { field: 'size', header: 'Size (KB)', type: 'number', width: 120, sortable: true },
];

const folders = [
  { id: 1, name: 'src', kind: 'Folder', size: 64, children: [
    { id: 2, name: 'main.ts', kind: 'TypeScript', size: 4 },
    { id: 3, name: 'components', kind: 'Folder', size: 48, children: [
      { id: 4, name: 'invoice-list.pdx', kind: 'Component', size: 18 },
      { id: 5, name: 'invoice-form.pdx', kind: 'Component', size: 22 },
      { id: 6, name: 'totals.pdx', kind: 'Component', size: 8 },
    ] },
    { id: 7, name: 'api.ts', kind: 'TypeScript', size: 12 },
  ] },
  { id: 8, name: 'Archive', kind: 'Folder', size: 120, lazy: true },
  { id: 9, name: 'README.md', kind: 'Markdown', size: 2 },
];

/** Stands for a request to the server: the archive's children, after a short wait. */
function loadChildren(row) {
  return new Promise((resolve) => setTimeout(() => resolve([
    { id: 100 + row.id, name: '2025-report.pdf', kind: 'PDF', size: 80 },
    { id: 200 + row.id, name: '2024-report.pdf', kind: 'PDF', size: 40 },
  ]), 400));
}
```
