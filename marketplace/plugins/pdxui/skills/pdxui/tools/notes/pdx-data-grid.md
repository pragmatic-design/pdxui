**Loading a remote page**. Use `:source`, supply `:columns` and set `loading-mode="skeleton"`.
The first read draws up to six rows with the visible tracks. A refresh keeps existing rows
interactive under a progress line. The default is `spinner`. The source owns loading and retry.

**PDF export**. Import `gridPdf` from `@pdxui/pdf/export`. Set
`const pdf = gridPdf({ title: 'Invoices' })` and bind `:pdf-export="pdf"`
with `show-toolbar`, or call `await grid.exportPdf()`. A selection restricts
the matching rows across pages. Remote transports must implement `all: true`.
Only visible data columns and their text formatters reach the adapter. For a
download, pass a second argument `(report, signal) => Promise<Blob>` that
returns a PDF from your server. Without it the user chooses the destination
in the browser print dialog. Keep `@pdxui/pdf/chromium` on the server.
Neither path needs the viewer or `pdfjs-dist`.

**Column layout and remote filters.** Use `ColumnDef` from `@pdxui/core` as the contract.
For the full set of options, follow the imported type to its declaration in the installed
package (`@pdxui/core/dist/data/data-grid-types.d.ts`). Import from the package root.
Only a group can omit `field`. Use a stable field for a command column. Numeric widths
are pixels, `content` fits values, and `*` and `2*` share remaining space in a 1:2 ratio.

```ts
import type { ColumnDef } from '@pdxui/core';

const columns = [
  { field: 'id', width: 'content', frozen: 'left' },
  { header: 'Customer', children: [
    { field: 'name', width: '2*' },
    { field: 'city', width: '*', filterMultiple: true,
      filterOptionsSource: async (query, request) => {
        const response = await fetch('/cities?q=' + encodeURIComponent(query), {
          signal: request?.signal,
        });
        if (!response.ok) throw new Error('Could not load cities');
        return response.json() as Promise<{ label: string; value: string }[]>;
      } },
  ] },
  { field: 'actions', command: true, width: 'content' },
] satisfies ColumnDef[];
```

⚠️ **`cell:` takes a `CellSpec`, the object a builder returns, never a function.**
`cell: (row) => '…'` is ignored: the grid looks for the spec's `kind`, finds none, and shows the raw
value (the column's default rendering). The console says so, once per column. A boolean column
written that way shows `false` where "Sì" was wanted. The builders, all exported from `@pdxui/core`,
build the DOM with `textContent`, never `innerHTML`:

| builder | renders |
|---|---|
| `badge({ tones?, tone? })` | the value as a badge, coloured per value (`{ Open: 'info' }`). It colours; it does **not** relabel |
| `status({ tones?, tone? })` | the value with a coloured dot, for a value that IS the row's state |
| `link({ href, text?, target? })` | an anchor; `href(value, row)`, sanitised so a `javascript:` value never runs |
| `currency({ currency?, locale? })` | the amount via `Intl.NumberFormat` |
| `dateCell({ options?, locale? })` | the date via `Intl.DateTimeFormat` |
| `booleanIcon({ trueLabel?, falseLabel? })` | a check or cross glyph, with the locale's yes / no for assistive tech, or your two labels |
| `actions([{ label?, icon?, tone?, onClick(row) }])` | buttons; a click does not reach `pdx-row-click` |
| `rowMenu({ items, label?, icon? })` | ONE trigger that opens the row's menu — what `actions()` is past two entries |

**A row's own actions: two buttons, or a menu.** `actions()` draws one button per entry, which is
right for one or two and wrong for four — at 390px a row of four icon buttons is the whole width of
the phone. Past two, `rowMenu({ items })` draws a single trigger that opens the grid's menu (arrows,
type-ahead, Escape back to the trigger), and its items say two things a row of buttons cannot:

```js
rowMenu({
    label: (row) => `Actions for ${row.reference}`,   // the trigger's name, per row
    items: [
        { key: 'duplicate', icon: 'copy', label: 'Duplicate', onSelect: (row) => duplicate(row) },
        // A REAL link: middle-clickable, copyable, announced as a link. `window.open` in a handler
        // is none of those. The URL is sanitised, like every other href the grid builds.
        { key: 'open', icon: 'external-link', label: 'Open in a new tab',
          href: (row) => `/tickets/${row.id}`, target: '_blank' },
        // Refused, not withheld: it stays on screen, `aria-disabled`, with its reason reachable.
        // An action that merely vanishes is indistinguishable from one nobody wrote.
        { key: 'export', icon: 'download', label: 'Export this one',
          disabled: (row) => row.status === 'closed', disabledReason: 'A closed record is archived.',
          onSelect: (row) => exportOne(row) },
    ],
})
```

**To relabel a value, use `format`.** A function that returns a **plain string** is supported:
`format: (v) => (v ? 'Sì' : 'No')`. What `format` returns is always text: markup in it is shown
literally (and, in development, warns once per column), so markup belongs in a builder. The grid applies `cell` first, then
`format`, then the default for the column's `type`.

```html
<template>
  <pdx-data-grid :data="shipments" :columns="columns"></pdx-data-grid>
</template>

<script>
import { badge, booleanIcon, currency } from '@pdxui/core';

let shipments = $signal([
    { id: 1, customer: 'Rossi', state: 'Open', urgent: true, paid: false, amount: 120 },
]);
const columns = [
    { field: 'customer', header: 'Customer' },
    { field: 'state', header: 'State', cell: badge({ tones: { Open: 'info', Closed: 'success' } }) },
    { field: 'amount', header: 'Amount', cell: currency({ currency: 'EUR' }) },
    { field: 'urgent', header: 'Urgent', cell: booleanIcon({ trueLabel: 'Sì', falseLabel: 'No' }) },
    { field: 'paid', header: 'Paid', format: (v) => (v ? 'Sì' : 'No') },
];
</script>
```

⚠️ **A FLEX column needs a `minWidth`** (≥120 if it is filterable), or the column can collapse to
nothing on a narrow viewport.

**Undo and redo.** On an `editable` grid, Ctrl+Z takes back the last edit and Ctrl+Y (or
Ctrl+Shift+Z) applies it again, from a focused cell; inside a cell editor they are the editor's own.
`undo()` / `redo()` do the same, and `show-toolbar` adds the two buttons. The steps are the source's
`history` when it has one (`createDataSource({ …, history: true })`), so a form on the same source
shares the stack; otherwise the grid keeps its own. Outside batch mode a step is saved as an edit is;
`commitBatch()` and `revertBatch()` clear the stack.

**Pivot grid.** For complete local data, import `pivotTable` from `@pdxui/core`. Pass row and column selectors plus an optional value selector (sum by default, otherwise a count without a value selector). Bind the result’s `rows` and `columns`, pin `[{ id: 'All stores', ...report.totals }]` with a distinct ID, and use `report.records(rowKey, columnKey)` for cell details. On a paged remote source, request global totals from the server.

**TreeList · large editable trees.** Use `virtual-scroll` with uniform rows. Keep the selected ID. For a local tree, find the live row in `source.localRows?.()` after loading and edit with `source.patch` outside the virtual window. `source.data()` only covers the current page. Pass a history to the source for undo and redo. Include parent IDs in exports. See TreeList · hours by account.

**Rows with children: tree data.** `tree-children="children"` (nested rows) or `tree-parent="parentId"`
(flat rows) draws a treegrid with a toggle in the first column (`tree-column` to choose). A sort orders
siblings, a filter keeps the ancestors of a match open. `tree-has-children` + `loadChildren(row)` load
children on first open; `tree-expanded` and `state-key` keep what is open. Not with `group-by`.
Use `createDataSource({ data, pageSize: 0 })` for local trees. For an export of
all levels including edits, read `source.localRows?.()` after loading. A paged
or remote source must return the ancestors of matches on the same page.

**Rows that stay in view: pinned rows.** `:pinned-top="[...]"` and `:pinned-bottom="[...]"` hold rows
of the app's own (a "yours" row, totals the page computes) above and below the body while it scrolls,
with the same columns and `cell` snippet. They are not the source's: no sort, filter, paging,
selection or edit reaches them, and their id comes from `id-field`. Recompute the totals and assign a
new array: the sections are drawn again, the body is not. Not for the grid's own aggregates: a
column's `aggregate` draws the summary row. A pinned row the reader fills in (a template row, "your
settings") takes `pinned-editable` on an `editable` grid: its cells open the column's editor, and the
commit writes to the row object and emits `pdx-pinned-edit` `{ place, index, row, field, value,
oldValue }` — never `pdx-cell-edit-end`, the change set, batch mode or undo. Save it from that event.
