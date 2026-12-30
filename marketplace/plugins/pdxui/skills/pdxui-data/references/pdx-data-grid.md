### `<pdx-data-grid>`

Sortable, filterable, virtual data table.

**Takes a DataSource:** bind one to `:source`.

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

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | The data source to render from. |
| `loadingMode` | `loadingmode` | 'spinner' \| 'skeleton' | `'spinner'` | Skeletons follow visible columns on first read. Refresh keeps the rows under a progress line. |
| `columns` | — | unknown[] \| null | `null` | Column definitions: field, header, width, sortable, render, etc. |
| `data` | — | T[] | `null` | The row data to display. |
| `striped` | `striped` | boolean | `false` | Alternates row background colours. |
| `hover` | `hover` | boolean | `true` | Highlights the row under the pointer. |
| `rowClickable` | `rowclickable` | boolean | `false` | The rows open something: a click on a row is handled (`pdx-row-click`), so the row takes a pointer, so a page does not write its own `.pdx-dg-row { cursor: pointer }`, reaching into this component's internal class. Enter on a row is unchanged: it edits a cell in an editable grid and does nothing otherwise, so give a keyboard reader a way in of its own (an `actions()` column). |
| `compact` | `compact` | boolean | `false` | Tighter row height for dense tables. |
| `stickyHeader` | `stickyheader` | boolean | `true` | Keeps the header visible while the body scrolls. |
| `resizeMode` | `resizemode` | 'flex' \| 'fit' | `'fit'` | Fit (default) exchanges space between neighbours. Use flex to redistribute across the other columns. |
| `selection` | `selection` | string | `'none'` | Row selection mode: 'none', 'single' or 'multiple'. |
| `rowClass` | `rowclass` | string | `''` | A class for the whole row: a string, or `(row, index) => string`. Marks a row invalid, new, stale — what `cellClass` could only do one column at a time.  Declared `String` because an ATTRIBUTE is one (`row-class="compact"`), and `PropType` is a single constructor. A function assigned as a JS property arrives untouched: `coerce` returns a non-string value as it is (`component.ts:448`). |
| `idField` | `idfield` | string | `'id'` | The row field used as a unique key. |
| `stateKey` | `statekey` | string | `''` | Persists sort/filter/column state under this key. |
| `emptyTitle` | `emptytitle` | string | `''` | The empty state's text. Unset, it is the grid string `empty.title`. |
| `emptyIcon` | `emptyicon` | string | `'inbox'` | Icon shown in the empty state. |
| `showFooter` | `showfooter` | boolean | `true` | Shows the footer (aggregates / summary row). |
| `filterable` | `filterable` | boolean | `false` | Enables per-column filtering. |
| `filterMode` | `filtermode` | string | `'none'` | How filters apply: e.g. 'menu' or 'row'. |
| `showToolbar` | `showtoolbar` | boolean | `false` | Shows the toolbar (search, column chooser, export). |
| `pdfExport` | — | GridPdfExport \| null | `null` | Add PDF to Export. The adapter receives only visible, formatted values. Return a Blob to download or handle printing yourself. |
| `search` | `search` | boolean | `false` | A search field at the toolbar's right: the term is looked for in the columns marked `searchable`. |
| `showGroupBar` | `showgroupbar` | boolean | `false` | Shows the drag-to-group bar. |
| `paginationPosition` | `paginationposition` | string | `''` | Where the pager goes: top, bottom or both. Unset, it is at the bottom of a paged grid and absent from an unpaged one — a grid given plain `data` draws every row and keeps only its row count (#1523); set, the pager shows even then, as one page. |
| `pageSizes` | — | unknown[] | `[]` | The rows-per-page choices the footer's pager offers; empty, it offers none. |
| `paginationLayout` | `paginationlayout` | string | `''` | The pager's `layout`: which of its parts it draws, in what order, split by one `\|` into a start and an end group (`"total \| prev pages next size"`). Unset, the pager draws its range, sizes and edges. |
| `expandable` | `expandable` | boolean | `false` | Allows rows to expand into a detail panel. |
| `rowReorder` | `rowreorder` | boolean | `false` |  |
| `groupBy` | — | unknown[] \| null | `null` | Fields to group rows by. |
| `virtualScroll` | `virtualscroll` | boolean | `false` | Renders only visible rows for large datasets. |
| `rowHeight` | `rowheight` | number | `0` | Row height in px for virtual scrolling (42 when unset); ignored otherwise. |
| `maxHeight` | `maxheight` | number | `0` | Caps the grid height in px; the body scrolls beyond it. 0 = no cap (a virtual grid uses 400). |
| `fillHeight` | `fillheight` | boolean | `false` | Fill the parent's height (flex) instead of growing with content. The page no longer scrolls — only the grid body scrolls (virtualized). Pair with virtual-scroll for large sets. |
| `editable` | `editable` | boolean | `false` | Edit body cells on a non-virtual grid. With virtual-scroll, open a separate form on row click. |
| `editMode` | `editmode` | string | `'cell'` | Editing granularity: 'cell' or 'row'. |
| `label` | `label` | string | `''` | The grid's accessible name (its aria-label). |
| `mobileLayout` | `mobilelayout` | string | `'table'` | The layout on a narrow screen: `table` keeps the table, which scrolls sideways; `cards` draws each row as a card while the grid is narrower than `cards-below`. A card shows its first column as its title and every other cell as «header: value». Cards have no header row: a «Sort» menu sorts them, and the header's filters are not reachable (the toolbar's are). A virtual grid draws its cards without virtualisation, since a card's height varies. |
| `cardsBelow` | `cardsbelow` | number | `600` | The grid's own width, in px, below which `mobile-layout="cards"` draws cards. |
| `copyable` | `copyable` | boolean | `true` | Ctrl+C (Cmd+C) copies the selected rows, with their header, or else the focused cell, as the cells show them: tab-separated text for a spreadsheet and an HTML table for a mail. Off, the keystroke is the browser's. |
| `cellSelection` | `cellselection` | boolean | `false` | A rectangle of cells can be selected: a drag across cells, Shift+click, Shift+Arrow, Shift+Home/End and Ctrl+A. Ctrl+C copies it as tab-separated cells, without a header. Independent of `selection`. |
| `treeChildren` | `treechildren` | string | `''` | Tree data, nested: the field holding a row's children. Setting it (or `tree-parent`) draws the rows as a tree: a sort orders siblings, a filter keeps the ancestors of a match, open. |
| `treeParent` | `treeparent` | string | `''` | Tree data, flat: the field holding the id of a row's parent; a row with no known parent is a root. |
| `treeColumn` | `treecolumn` | string | `''` | The column that draws the indent and the toggle; unset, the first column. |
| `treeHasChildren` | `treehaschildren` | string | `''` | A field true on a row whose children `loadChildren` loads when it is first opened. |
| `loadChildren` | — | ((row: T) => Promise<T[]>) \| null | `null` | Loads a row's children the first time it is opened (a row flagged by `tree-has-children`). |
| `treeExpanded` | — | unknown[] \| null | `null` | The ids open when the grid is built; with `state-key`, the ids last left open win. |
| `pinnedTop` | — | T[] \| null | `null` | Rows held above the body while it scrolls, of the same shape as the data: a "current user" row, a template row. Drawn with the body's columns and `cell` snippet, in a row group of their own; not sorted, filtered, paged or selected, and edited only with `pinned-editable`. Their id is read from `id-field` (#1707). |
| `pinnedBottom` | — | T[] \| null | `null` | Rows held below the body, above the summary row: totals the app computes, for one. As `pinnedTop`. |
| `pinnedEditable` | `pinnededitable` | boolean | `false` | On an `editable` grid, a pinned row's cells open the column's editor as a body cell's do (#1809). The row is the app's: the edit writes to the row object and emits `pdx-pinned-edit`; it does not enter the source's change set, batch mode or the undo history. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `grid` _(read-only)_ | Read-only, via a ref: `el.grid`. |
| `whenReady()` | Resolves once the grid is built and `grid`, `applyState` and the rest can be used. The build is a frame after the element connects; until then `applyState` does nothing. A caller that asks later is answered at once. |
| `openColumnMenu(anchorEl)` | Open the column menu anchored to this element. Resolves once it is open: the menu is a chunk the grid fetches on demand, and a call before that waits for it. |
| `closeColumnMenu()` | Close the column menu, if one is open. |
| `openFilterPopover(field, anchorEl)` | Open the filter popover of a column, by field, anchored to this element. An unknown field opens nothing. Resolves once it is open: the popover is a chunk the grid fetches on demand, and a call before that waits for it. |
| `closeFilterPopover()` | Close the filter popover, if one is open. |
| `openAddFilter(anchorEl)` | Open the add-a-filter popover anchored to this element. |
| `clearAllFilters()` | Drop every filter: the ones set in the popovers and the ones on the source. |
| `toggleRowDetail(id)` | Open or close the detail row under this row id. |
| `startEdit(rowId, field?)` | Begin an edit: one cell when a field is given, otherwise the whole row — in a dialog or inline, as `edit-mode` says. |
| `cancelEdit()` | Abandon the edit in progress and discard what was typed. |
| `addRow()` | Append an empty row, with a negative id until it is saved, and start editing it in dialog and row modes. |
| `deleteRow(rowId)` | Delete a row by id and emit `pdx-row-delete`. It asks nothing first, and in batch mode does not sync. |
| `clearSelection()` | Uncheck every selected row. |
| `getSelectedIds()` | The ids currently checked, as an array. |
| `setSelectedIds(ids)` | Check exactly these rows and uncheck the rest — what a partly refused bulk action leaves behind. |
| `applyState(state)` | Put an arrangement back — filter, sort, column order, widths, visibility, page size — and show it.  `grid.loadState()` is the same thing without the repaint: an application that reaches for it gets a grid whose model has moved and whose header has not. It raises no column event either, and that is deliberate: restoring a saved view is not a reader rearranging anything. |
| `commitBatch()` | Send every change a batch edit is holding, then sync the source. |
| `revertBatch()` | Throw away every change a batch edit is holding. |
| `undo()` | Take back the last edit, as Ctrl+Z does. False when there is none or the grid is not editable. The steps are the source's own History when it has one (`createDataSource({ history })`). |
| `redo()` | Apply again the last edit taken back, as Ctrl+Y does. False when there is none. |
| `expandRow(id)` | Show a tree row's children (loading them first with `loadChildren` when it is flagged). |
| `collapseRow(id)` | Hide a tree row's children. |
| `expandAll()` | Open every tree row that has children, at every level. |
| `collapseAll()` | Close every tree row. |
| `getExpandedIds()` | The ids of the tree rows that are open. |
| `getRange()` | The selected rectangle of cells (`cell-selection`): its top-left and bottom-right cells, or null. |
| `clearRange()` | Clear the selected rectangle of cells. |
| `exportPdf()` | Export the selection or all matching rows through the configured PDF adapter. |

**Events:** `pdx-batch-commit` → `detail: { count: number }` — Fired on `pdx-batch-commit`.; `pdx-batch-revert` → `detail: Record<string, never>` — Fired on `pdx-batch-revert`.; `pdx-cell-edit-cancel` → `detail: { rowId: unknown; field: string }` — Fired on `pdx-cell-edit-cancel`.; `pdx-cell-edit-end` → `detail: { rowId: unknown; field: string; oldValue: unknown; newValue: unknown }` — Fired on `pdx-cell-edit-end`.; `pdx-cell-edit-start` → `detail: { rowId: unknown; field: string; value: unknown }` — Fired on `pdx-cell-edit-start`.; `pdx-column-reorder` → `detail: { field: string; columnOrder: string[] }` — Fired on `pdx-column-reorder`.; `pdx-column-resize` → `detail: { field: string; width: number; columnWidths: Record<string, number> }` — Fired on `pdx-column-resize`.; `pdx-column-visibility-change` → `detail: { field: string; visible: boolean; columnVisibility: Record<string, boolean> }` — Fired when the column visibility changes.; `pdx-copy` → `detail: { rows: number; columns: number }` — Ctrl+C copied the selected rows, or the focused cell (one row, one column).; `pdx-copy-error` → `detail: { error: unknown }` — The grid could not read the selection or write it to the clipboard.; `pdx-grid-export` → `detail: { rows: number; columns: number; format: string }` — Fired on `pdx-grid-export`.; `pdx-pinned-edit` → `detail: { place: 'top' | 'bottom'; index: number; row: T; field: string; value: unknown; oldValue: unknown }` — A pinned row's cell was edited, with `pinned-editable`: the row object already holds `value`.; `pdx-range-change` → `detail: { start: { rowId: unknown; field: string }; end: { rowId: unknown; field: string } }` — The selected rectangle of cells changed, with `cell-selection`: its top-left and bottom-right cells.; `pdx-ready` — Fired on `pdx-ready`.; `pdx-row-click` → `detail: { row: T; index: number; id: unknown }` — Fired when the row is clicked.; `pdx-row-collapse` → `detail: { id: unknown }` — Fired on `pdx-row-collapse`.; `pdx-row-delete` → `detail: { rowId: unknown; row: T }` — Fired on `pdx-row-delete`.; `pdx-row-edit-cancel` → `detail: { rowId: unknown }` — Fired on `pdx-row-edit-cancel`.; `pdx-row-edit-end` → `detail: { rowId: unknown; values: Record<string, unknown> }` — Fired on `pdx-row-edit-end`.; `pdx-row-edit-start` → `detail: { rowId: unknown; row: T }` — Fired on `pdx-row-edit-start`.; `pdx-row-expand` → `detail: { id: unknown }` — Fired on `pdx-row-expand`.; `pdx-row-reorder` → `detail: { from: number; to: number; fromId: unknown; toId: unknown }` — Fired on `pdx-row-reorder`.; `pdx-selection-change` → `detail: { selected: unknown[]; count: number }` — Fired when the selection changes.

**Renders:** roles `alert` · `columnheader` · `grid` · `gridcell` · `menu` · `menuitem` · `menuitemradio` · `row` · `rowgroup` · `status` · `toolbar` · `treegrid`

**Slot:** `cell` — Draws a cell, one snippet for every column: `cell(row, column, value)`, switching on `column.field`. A column it draws nothing for (no element, no text) is drawn by the grid, so a page writes only the columns it changes.; `header` — Draws a column's header: `header(column)`; a column it draws nothing for keeps its title.; `detail` — Draws an expanded row's detail: `detail(row)`.; `editCell` — Draws the editor of the cell being edited: `editCell(row, column, value, form)`, switching on `column.field`; a column it draws nothing for gets the grid's editor. Enter, Tab and a click outside commit the value of its first control. `form` is null in a cell edit.; `filter` — Draws a column's cell in the filter row: `filter(column)`; a column it draws nothing for keeps the grid's input.; `filterPopover` — Draws a column's filter popover: `filterPopover(column, apply, clear)`. `apply()` applies the grid's filters and closes it, `clear()` drops this column's filter and closes it. A column it draws nothing for gets the grid's popover.; `toolbarStart` — Draws at the start of the toolbar, after Reload: `toolbarStart(grid)`.; `toolbarEnd` — Draws at the end of the toolbar, after the spacer: `toolbarEnd(grid)`.; `empty` — Draws the empty state in place of the grid's icon and title: `empty()`.; `error` — Draws the error state in place of its message and Retry button: `error(err, retry)`, the source's error and the function that loads it again.

**States:** `:state(striped)` — `striped`: every other row is tinted.; `:state(hover)` — `hover`: a row under the pointer is highlighted.; `:state(row-clickable)` — `row-clickable`: the rows open something, and take a pointer.; `:state(compact)` — `compact`: tighter cells.; `:state(sticky-header)` — `sticky-header`: the header stays while the body scrolls.; `:state(fill-height)` — `fill-height`: the grid fills its parent's height and only its body scrolls.; `:state(loading)` — The source is pending; the grid is `aria-busy` meanwhile.; `:state(empty)` — The source has settled with no row; the empty status says so.; `:state(error)` — The source's load failed; the error alert says so, with Retry, and neither the empty status nor the rows of an earlier load are shown.; `:state(editing)` — A cell or a row is being edited.; `:state(cards)` — `mobile-layout="cards"`, and the grid is narrower than `cards-below`: its rows are drawn as cards.

**Parts:** `[data-part="toolbar"]` — The toolbar, with `show-toolbar`.; `[data-part="group-bar"]` — The group bar, with `show-group-bar`.; `[data-part="select-scope"]` — What the header checkbox selected, a `role="status"` above the grid, when the source holds more rows than the page: "2 selected on this page. Select all 5", then "All 5 selected. Clear selection".; `[data-part="grid"]` — The scroll area that is the `role="grid"` (a `treegrid` with tree data): header, filter row, body, summary.; `[data-part="header"]` — The header row group.; `[data-part="divider"]` — The handle between resizable neighbours in fit mode.; `[data-part="column-header"]` — A column's header cell.; `[data-part="filter-row"]` — The inline filter row, with `filter-mode="row"`.; `[data-part="body"]` — The rows' group.; `[data-part="row"]` — A data row.; `[data-part="cell"]` — A data cell.; `[data-part="summary"]` — The summary row, when a column declares an aggregate.; `[data-part="footer"]` — The footer and its pager; above the grid too with `pagination-position`.; `[data-part="empty"]` — The empty status, while the source has settled with no row.; `[data-part="error"]` — The error alert, a message and a Retry button, while the source's last load has failed.; `[data-part="loading"]` — The loading overlay, while the source is pending.; `[data-part="tree-toggle"]` — A tree row's toggle, which shows or hides its children, in the tree column.

**Shapes:** `GridContext { getPdfExport?: () => GridPdfExport | null; exports?: Set<AbortController>; previewWidths?: (widths: Map<string, number> | null) => void; grid: DataGrid<Record<string, unknown>> | null; customCell: (row: Record<string, unknown>, col: AnyColumn, value: unknown, index: number) => Node | null; customHeader: (col: AnyColumn) => Node | null; customDetail: (row: Record<string, unknown>, index: number, id: unknown) => Node | null; customEditCell: (row: Record<string, unknown>, col: AnyColumn, value: unknown) => Node | null; customFilter: (col: AnyColumn) => Node | null; customFilterPopover: (col: AnyColumn) => ((apply: () => void, clear: () => void) => Node | null) | null; customToolbar: (side: 'start' | 'end') => Node | null; customEmpty: () => Node | null; getSelectionMode: () => string; getRowClass: (row: Record<string, unknown>, index: number) => string; getIdField: () => string; selectedIds: Set<unknown>; lastClickedId: unknown; fitResize?: () => boolean; getHeaderEl?: () => HTMLElement | null; getBodyEl?: () => HTMLElement | null; emit: <K extends keyof GridEmits>(name: K, detail: GridEmits[K]) => void; hasFilterRow: () => boolean; hasToolbar: () => boolean; hasSearch: () => boolean; pageSizes: () => number[]; paginationLayout: () => string; pagerForced: () => boolean; filterMode: () => string; forceUpdate: () => void; popoverFilters: Record<string, { state: FilterConditionState; filter: FilterDescriptor | CompositeFilter }>; inlineFilterValues: Record<string, unknown>; filterTimer?: ReturnType<typeof setTimeout>; filterSearches?: (() => void)[]; inlineFilterOps: Record<string, string>; isExpandable: () => boolean; isRowReorder: () => boolean; expandedRows: Set<unknown>; collapsedGroups: Set<string>; editMode: () => string; editingCell: EditCellState | null; editingRowId: unknown | null; editForm: Form<Record<string, unknown>> | null; batchChanges: Map<unknown, Record<string, unknown>>; isPinnedEditable: () => boolean; pinnedRows: (place: 'top' | 'bottom') => Record<string, unknown>[] | null; getLabel?: () => string; nav: { key: string; index: number; col: number; pending?: boolean } | null; navFocused: boolean; afterRender?: () => void; tree: GridTree | null; isCopyable: () => boolean; isCellSelection: () => boolean; range: GridRange | null; endRange?: () => void; bodyRows: () => Record<string, unknown>[] }` · `VirtualScrollState { update: () => void; dispose: () => void }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Cell Edit** — Double-click a cell to edit. Enter saves, Escape cancels. Editors auto-created from column type (text → input, number → number input, boolean → checkbox).

```html
<div class="demo-container">
  <pdx-data-grid :source="cellDS" :columns="cellColumns" :editable="true" :edit-mode="'cell'" hover striped></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Cell edit
const cellColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true },
  { field: 'email', header: 'Email', width: 220, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80, editable: true },
];

const cellDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```

**Row Edit** — Click the pencil, Edit, in the command column. The entire row becomes editable with Save/Cancel buttons. Validation runs on Save.

```html
<div class="demo-container">
  <pdx-data-grid :source="rowDS" :columns="rowColumns" :editable="true" :edit-mode="'row'" hover></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Row edit
const rowColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true, validators: [{ type: 'required' }] },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80, editable: true },
  { field: '_actions', header: '', width: 140, command: true },
];

const rowDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```

**Dialog Edit** — Click the pencil, Edit, to open a form dialog auto-generated from editable columns. Full form validation, Save/Cancel buttons.

```html
<div class="demo-container">
  <pdx-data-grid :source="dialogDS" :columns="dialogColumns" :editable="true" :edit-mode="'dialog'" hover></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Dialog edit
const dialogColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true, validators: [{ type: 'required' }] },
  { field: 'email', header: 'Email', type: 'email', width: 220, editable: true, validators: [{ type: 'email' }] },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
  { field: '_actions', header: '', width: 140, command: true },
];

const dialogDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```

**Batch Edit** — Double-click to edit cells. Changes are buffered (yellow highlight) until Save All. Revert discards all pending changes.

```html
<div class="demo-container">
  <pdx-data-grid :source="batchDS" :columns="batchColumns" :editable="true" :edit-mode="'batch'" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { data } from './state.pdx';
import { createDataSource } from '@pdxui/core';

// Batch edit
const batchColumns = [
  { field: 'name', header: 'Name', width: 180, editable: true },
  { field: 'email', header: 'Email', width: 220, editable: true },
  { field: 'role', header: 'Role', width: 120, editable: true },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
];

const batchDS = createDataSource({ data: data.map(function(r) { return Object.assign({}, r); }), pageSize: 0 });
```

**Inline Filter Row** — `filterable` or `filter-mode="row"` adds a filter input below each header. Type to filter — operators available via the dropdown button.

```html
<div class="demo-container">
  <pdx-data-grid :source="filterDS" :columns="filterColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, filterColumns } from './state.pdx';

const filterDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Toolbar Filter Mode** — With `show-toolbar`, filters appear as chips. Click "+" to add a filter, select field, set operator and value. Chips show active filters — click to edit, "x" to remove.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarFilterDS" :columns="filterColumns" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, filterColumns } from './state.pdx';

const toolbarFilterDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Enum Filter (Multi-select)** — Columns of `type: 'enum'` with `filterOptions` render a multi-select (operator `in`) with select-all. Pick several categories at once.

```html
<div class="demo-container">
  <pdx-data-grid :source="enumDS" :columns="enumColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, categories } from './state.pdx';

const enumColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', type: 'enum', filterOptions: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const enumDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Enum Filter (Server-side autocomplete)** — With `filterSearchable` + `filterOptionsSource` the options load on demand from the server as the user types — for large or remote value sets (lookup columns).

```html
<div class="demo-container">
  <pdx-data-grid :source="serverDS" :columns="serverColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Server-side autocomplete: options loaded on demand (qui simulato con un delay).
const allTags = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports', 'Garden', 'Toys', 'Beauty', 'Automotive', 'Grocery'];

function loadCategories(query) {
  return new Promise(function(resolve) {
    setTimeout(function() {
      const q = (query || '').toLowerCase();
      resolve(allTags.filter(function(c) { return c.toLowerCase().includes(q); }).map(function(c) { return { label: c, value: c }; }));
    }, 250);
  });
}

const serverColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', type: 'enum', filterSearchable: true, filterOptionsSource: loadCategories },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
];

const serverDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Set Filter (Excel-style)** — `filterSet: true` builds the checklist from the distinct values in the data (no `filterOptions` to write), with search, select-all and `(Blanks)`. Open the Category column's filter (the funnel icon in its header).

```html
<div class="demo-container">
  <pdx-data-grid :source="setDS" :columns="setColumns" show-toolbar hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Set/Excel filter: the checklist of distinct values is derived FROM THE DATA (no options by hand).
const setColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', filterSet: true },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const setDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Relative Date Filters** — `type: 'date'` columns offer relative presets, computed from today: `Today`, `Yesterday`, `This week/month/year`, `Last 7/30 days` (besides After/Before and Between). Open the Order Date filter.

```html
<div class="demo-container">
  <pdx-data-grid :source="dateDS" :columns="dateColumns" show-toolbar hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Relative date filters: today / yesterday / this month / last 7 days …
const dateColumns = [
  { field: 'name', header: 'Product' },
  { field: 'date', header: 'Order Date', type: 'date' },
  { field: 'category', header: 'Category' },
];

const dateDS = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Custom Operators** — `filterOperators` on a column limits available operators. Try filtering by product prefix or by a minimum number of units.

```html
<pdx-data-grid label="Warehouse" :source="source" :columns="columns" filterable></pdx-data-grid>
```

```js
import { createDataSource } from '@pdxui/core';

const columns = [
  { field: 'name', header: 'Product', filterOperators: ['startswith', 'eq'] },
  { field: 'stock', header: 'Units', type: 'number', filterOperators: ['gte', 'eq'] },
];
const source = createDataSource({
  data: [{ id: 1, name: 'Keyboard', stock: 7 }, { id: 2, name: 'Mouse', stock: 24 }],
});
```

**Group Bar (Drag & Drop)** — Enable `show-group-bar` to show a drop zone above the grid. Drag column headers to the bar to group. Remove chips to ungroup.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupDS" :columns="columns" :show-group-bar="true" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, columns } from './state.pdx';

const groupDS = createDataSource({ data: products.slice(), pageSize: 0 });
```

**Programmatic Grouping** — Use the `group-by` prop to set initial grouping. Accepts an array of `{ field, dir? }` descriptors.

```html
<div class="demo-container">
  <pdx-data-grid :source="progDS" :columns="columns" :group-by="groupByCategory" :show-group-bar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, columns } from './state.pdx';

const progDS = createDataSource({ data: products.slice(), pageSize: 0 });
const groupByCategory = [{ field: 'category' }];
```

**Multiple Selection** — Checkbox column with select-all header. Hold Shift for range select.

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

**Single Selection** — Radio-style: only one row can be selected at a time.

```html
<div class="demo-container">
  <pdx-data-grid :source="singleDS" :columns="columns" selection="single" hover></pdx-data-grid>
</div>
```

```js
import { data, columns } from './state.pdx';
import { createDataSource } from '@pdxui/core';

const singleDS = createDataSource({ data: data.slice(), pageSize: 0 });
```

**Column Resize** — Drag a divider to give space to one column and take it from its neighbour. To resize Salary, drag the line between Role and Salary. Right-click or tap a divider for reset options, or press Shift+F10 on its header. Double-click to reset the pair. Name takes one share of the free space, Email takes two and Role fits its contents.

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

**Column Reorder** — Drag column headers to reorder. Also available from the column chooser in the toolbar. Set `reorderable: false` on a column to pin its position.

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

**Toolbar** — Toolbar with sort recap chips, reload button, and column chooser. Sort columns then see chips appear. Click chip to toggle direction, ✕ to remove.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarDS" :columns="toolbarColumns" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { typedData } from './state.pdx';

// ─── Toolbar ────────────────────────────────
const toolbarColumns = [
  { field: 'name', header: 'Name', width: 180 },
  { field: 'role', header: 'Role', width: 120 },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 120 },
  { field: 'isActive', header: 'Active', type: 'boolean', width: 80 },
  { field: 'joinedAt', header: 'Joined', type: 'date', width: 130 },
];

const toolbarDS = createDataSource({ data: typedData, pageSize: 0 });
```

**Toolbar + Paginated** — Toolbar with pagination. Filters are always via chips when toolbar is active. Click "+ Add Filter" to choose a column, set operator and value. No filter icons in headers — all filtering through toolbar.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarFilterDS" :columns="toolbarFilterColumns" :show-toolbar="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Toolbar + filter mode ──────────────────
const toolbarFilterColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const toolbarFilterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```

**Inline Filters** — `filterable` or `filter-mode="row"` — filter row under header. Type-aware: text search, number min, boolean Yes/No, date picker.

```html
<div class="demo-container">
  <pdx-data-grid :source="filterDS" :columns="filterColumns" :filterable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Inline filters ─────────────────────────
const filterColumns = [
  { field: 'name', header: 'Name' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const filterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```

**Enum Filter (filterOptions)** — Columns with `filterOptions` show a predefined dropdown.

```html
<div class="demo-container">
  <pdx-data-grid :source="enumFilterDS" :columns="enumFilterColumns" :filterable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Enum filter ────────────────────────────
const enumFilterColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', filterOptions: [
    { label: 'Electronics', value: 'Electronics' },
    { label: 'Clothing', value: 'Clothing' },
    { label: 'Books', value: 'Books' },
    { label: 'Home', value: 'Home' },
    { label: 'Sports', value: 'Sports' },
  ]},
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const enumFilterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```

**Group Bar** — Drag column headers to the group bar. Chips show active groupings with ✕ to remove.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupBarDS" :columns="groupBarColumns" :show-group-bar="true" :show-toolbar="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Group bar ──────────────────────────────
const groupBarColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const groupBarDS = createDataSource({ data: products.slice(0, 40), pageSize: 0 });
```

**Grouping (Declarative)** — Pre-configured grouping via `group-by` prop with aggregates.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupDS" :columns="groupColumns" :group-by="groupByCategory" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Grouping declarative ───────────────────
const groupColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const groupDS = createDataSource({
  data: products.slice(0, 20),
  pageSize: 0,
  group: [{ field: 'category', aggregates: [{ field: 'price', aggregate: 'sum' }, { field: 'stock', aggregate: 'average' }] }],
});

const groupByCategory = [
  { field: 'category', aggregates: [
    { field: 'price', aggregate: 'sum' },
    { field: 'stock', aggregate: 'average' },
  ]},
];
```

**Pagination Position** — `pagination-position`: `'bottom'`, `'top'`, or `'both'`. Unset, the pager is at the bottom of a paged grid and absent from an unpaged one; set, it shows even then.

```html
<div class="demo-container">
  <pdx-data-grid :source="pagPosDS" :columns="pagColumns" :pagination-position="'both'" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource, fakeTransport } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Pagination position ────────────────────
const pagColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const pagPosDS = createDataSource({
  transport: fakeTransport({ data: products, idField: 'id', latency: 200 }),
  pageSize: 10,
});
```

**Frozen Columns** — Compare monthly invoices across clients. Scroll sideways to keep the client and payment status in view. Drag a column edge to resize it independently. For a frozen column, drag the edge facing the centre. Double-click to reset.

```html
<div class="billing" :ref="frame">
  <div class="controls">
    <div class="control">
      <span>Columns</span>
      <pdx-segmented label="Columns" size="sm" ::value="count" :options="counts" />
    </div>
    <div class="control">
      <span>Frozen left</span>
      <pdx-segmented label="Frozen left" size="sm" ::value="left" :options="edges" :disabled="limit === 0" />
    </div>
    <div class="control">
      <span>Frozen right</span>
      <pdx-segmented label="Frozen right" size="sm" ::value="right" :options="edges" :disabled="limit === 0" />
    </div>
    <div class="control">
      <span>Direction</span>
      <pdx-segmented label="Direction" size="sm" ::value="direction" :options="directions" />
    </div>
  </div>
  <p class="pdx-txt-small pdx-ink-muted" role="status">
    {{ months.length }} months · {{ frozenLeft }} frozen left · {{ frozenRight }} frozen right
    @if (limit === 0) { <span> · Pinning pauses on narrow screens to leave room for the values.</span> }
    @else if (limit === 1) { <span> · At this width only one column per side can stay fixed.</span> }
  </p>
  <div :dir="direction === 'RTL' ? 'rtl' : 'ltr'">
    <pdx-data-grid label="Monthly billing" resize-mode="flex" :data="rows" :columns="columns" striped hover :show-footer="false" />
  </div>
</div>
```

```js
import { useContainerSize, onDestroy, type ColumnDef } from '@pdxui/core';

const counts = ['10', '30', '50', '100'];
const edges = ['0', '1', '2'];
const directions = ['LTR', 'RTL'];
let count = $signal('10');
let left = $signal('1');
let right = $signal('1');
let direction = $signal('LTR');

let frame = $signal<HTMLElement | null>(null);
const size = useContainerSize(() => frame, { compact: 440, wide: 640 });
onDestroy(size.dispose);
const limit = $derived(size.isCompact() ? 0 : size.isWide() ? 2 : 1);
const frozenLeft = $derived(Math.min(Number(left), limit));
const frozenRight = $derived(Math.min(Number(right), limit));

const clients = ['Aster', 'Cobalt', 'Mosaic', 'Juniper', 'Orbit', 'Linden'];
const calendar = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const months = $derived(Array.from({ length: Number(count) - 4 }, (_, i) => ({
  field: 'month' + i,
  header: calendar[i % 12] + ' ' + (2020 + Math.floor(i / 12)),
})));

const rows = $derived(clients.map((client, index) => {
  const values = months.map((month, i) => 120 + ((index + 3) * (i + 7) * 47) % 850);
  return {
    id: index + 1, client, plan: index % 2 ? 'Studio' : 'Team',
    ...Object.fromEntries(months.map((month, i) => [month.field, values[i]])),
    total: values.reduce((sum, value) => sum + value, 0), paid: index % 3 !== 1,
  };
}));

function billingColumns(): ColumnDef[] {
  const money = { type: 'currency', currency: 'EUR' } as const;
  const fields: ColumnDef[] = [
    { field: 'client', header: 'Client', width: 'content' },
    { field: 'plan', header: 'Plan', width: 'content' },
    ...months.map(month => ({ ...month, ...money })),
    { field: 'total', header: 'Total', ...money },
    { field: 'paid', header: 'Paid', type: 'boolean' },
  ];
  return fields.map((column, i) => {
    const position = direction === 'RTL' ? fields.length - 1 - i : i;
    if (position < frozenLeft) return { ...column, frozen: 'left' };
    if (position >= fields.length - frozenRight) return { ...column, frozen: 'right' };
    return column;
  });
}
const columns = $derived(billingColumns());
```

**Virtual Scroll** — `virtual-scroll` renders only visible rows + overscan. Scales to 10K+ rows. Set `max-height` for the scroll container and `row-height` for fixed row size.

```html
<div class="demo-container">
  <pdx-data-grid :source="virtualDS" :columns="virtualColumns" :virtual-scroll="true" :max-height="400" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { categories } from './state.pdx';

var bigData = [];
for (var j = 0; j < 1000; j++) {
  bigData.push({ id: j + 1, name: 'Product ' + (j + 1), category: categories[j % 5], price: Math.round(Math.random() * 500 + 10), stock: Math.floor(Math.random() * 200) });
}

// ─── Virtual scroll ────────────────────────
const virtualColumns = [
  { field: 'id', header: 'ID', type: 'number', width: 60 },
  { field: 'name', header: 'Name', width: 180 },
  { field: 'category', header: 'Category', width: 120 },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR', width: 120 },
  { field: 'stock', header: 'Stock', type: 'number', width: 100 },
];

const virtualDS = createDataSource({ data: bigData, pageSize: 0 });
```

**Row Detail (Master-Detail)** — `expandable` adds a chevron to each row. Click to expand and show a detail panel. Use the `detail(row)` snippet for custom content.

```html
<div class="demo-container">
  <pdx-data-grid :source="detailDS" :columns="detailColumns" :expandable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { typedData } from './state.pdx';

// ─── Row detail ────────────────────────────
const detailColumns = [
  { field: 'name', header: 'Name', width: 180 },
  { field: 'role', header: 'Role', width: 120 },
  { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 120 },
];

const detailDS = createDataSource({ data: typedData, pageSize: 0 });
```

**Command Column** — `command: true` on a column disables sort/filter/resize/reorder automatically. Show up to two icon buttons with `actions()`. For longer lists use `rowMenu()` with the same callbacks. Both pagers share one source. Use the arrow keys to navigate the menu and Escape to return to the row.

```html
<button type="button" :aria-pressed="String(extended)" @click="extended = !extended">Include salary review</button>
<p role="status">{{ detail }}</p>
<div class="demo-container">
  <pdx-data-grid :source="commandDS" :columns="commandColumns" label="Team actions" hover
    pagination-position="both" pagination-layout="total | prev pages next"></pdx-data-grid>
</div>
```

```js
import { actions, createDataSource, rowMenu } from '@pdxui/core';
import { typedData } from './state.pdx';

let detail = $signal('Choose a row action.');
let extended = $signal(true);
const commands = [
  { key: 'name', icon: 'user', label: 'Profile', run: row => { detail = row.name + ' · ' + row.role; } },
  { key: 'date', icon: 'calendar', label: 'Start date', run: row => { detail = row.name + ' · ' + row.joinedAt; } },
  { key: 'salary', icon: 'chart-bar', label: 'Review salary', run: row => { detail = row.name + ' · ' + row.salary + ' EUR'; } },
];
function commandColumn(list: typeof commands) {
  const menu = list.length > 2;
  const slots = menu ? 1 : list.length;
  const width = 40 + slots * 36;
  const cell = menu
    ? rowMenu({ label: row => 'Actions for ' + row.name, items: list.map(c => ({ key: c.key, label: c.label, onSelect: c.run })) })
    : actions(list.map(c => ({ icon: c.icon, label: row => c.label + ' for ' + row.name, onClick: c.run })));
  return { field: '_actions', header: '', width, minWidth: width, command: true, cell };
}
const commandColumns = $derived([
  { field: 'name', header: 'Name', width: 180, minWidth: 140, frozen: 'left' },
  { field: 'role', header: 'Role', minWidth: 170 },
  { field: 'joinedAt', header: 'Joined', type: 'date', minWidth: 140 },
  commandColumn(extended ? commands : commands.slice(0, 2)),
]);
const commandDS = createDataSource({ data: typedData, pageSize: 4 });
```

**1K Rows**

```html
<div class="demo-container">
  <pdx-data-grid :source="virtualDS" :columns="columns" :virtual-scroll="true" :max-height="500" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const columns = [
  { field: 'id', header: 'ID', type: 'number' },
  { field: 'name', header: 'Name' },
  { field: 'email', header: 'Email' },
  { field: 'score', header: 'Score', type: 'number' },
  { field: 'active', header: 'Active', type: 'boolean' },
];

const virtualDS = createDataSource({
  data: Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    name: 'User ' + (i + 1),
    email: 'user' + (i + 1) + '@example.com',
    score: i * 37 % 1000,
    active: i % 3 !== 0,
  })),
  pageSize: 0,
});
onDestroy(() => virtualDS.dispose());
```

**Measure a virtual list** — Choose a dataset. Compare the number of records in memory with the rows mounted in the grid, then jump to the end. The time covers local data generation and source creation, before rendering.

```html
<div class="demo-row">
  <pdx-button size="sm" @click="load(10000)">Load 10,000</pdx-button>
  <pdx-button size="sm" variant="outline" @click="load(100000)">Load 100,000</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!count" @click="jump()">Last row</pdx-button>
  <pdx-button size="sm" variant="ghost" :disabled="!count" @click="load(0)">Clear data</pdx-button>
</div>
<div class="metrics">
  <span>Records <strong>{{ count }}</strong></span>
  <span>Mounted <strong data-mounted>{{ mounted }}</strong></span>
  <span>Setup <strong>{{ elapsed }} ms</strong></span>
</div>
<div class="viewport" :ref="viewport">
  @if (source) {
    <pdx-data-grid :columns="columns" :source="source" virtual-scroll :max-height="320" :row-height="48" striped />
  } @else {
    <p>Load a dataset to inspect its rows.</p>
  }
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const columns = [
  { field: 'id', header: 'ID', type: 'number', width: 110 },
  { field: 'label', header: 'Shipment' },
];
let viewport = $signal<HTMLElement | null>(null);
let source = $signal(null);
let count = $signal(0);
let mounted = $signal(0);
let elapsed = $signal(0);

function load(size) {
  const prior = source;
  const start = performance.now();
  source = size ? createDataSource({
    data: Array.from({ length: size }, (_, i) => ({ id: i + 1, label: 'Parcel ' + (i + 1) })),
    pageSize: 0,
  }) : null;
  elapsed = size ? Math.round((performance.now() - start) * 10) / 10 : 0;
  count = size;
  if (!size) mounted = 0;
  prior?.dispose();
}
function jump() {
  const body = viewport?.querySelector('[data-part="body"]');
  if (body) body.scrollTop = body.scrollHeight;
}
$effect(() => {
  const box = viewport;
  if (!source) return;
  if (!box || typeof MutationObserver === 'undefined') return;
  const measure = () => { mounted = box.querySelectorAll('[data-part="row"]').length; };
  const observer = new MutationObserver(measure);
  observer.observe(box, { childList: true, subtree: true });
  measure();
  return () => observer.disconnect();
});
onDestroy(() => source?.dispose());
```

**Basic (Static Data)** — Simple grid from a static array. Columns auto-detected from data keys.

```html
<div class="demo-container">
  <pdx-data-grid :data="basicData" label="Team members" striped hover></pdx-data-grid>
</div>
```

```js
import { basicData } from './state.pdx';
```

**Skeleton loading for a grid and two forms** — One DataSource feeds all three views. Set `loading-mode="skeleton"` on each. The demo holds the response so you can inspect the layout. Show the data, edit a city and refresh to see how the form protects your draft.

```html
<div class="board">
  @defer (viewport) {
    <div class="tools">
      <output><span :class="orders.isLoading() ? 'pending' : ''"></span>{{ orders.isLoading() ? (revision ? 'Refreshing orders' : 'Loading orders') : orders.error() ? 'Request failed' : 'Orders loaded' }}</output>
      @if (orders.isLoading()) {
        <pdx-button size="sm" @click="respond()">Show data</pdx-button>
        <pdx-button size="sm" variant="outline" @click="fail()">Simulate error</pdx-button>
      } @else {
        <pdx-button size="sm" @click="orders.refresh()">{{ orders.error() ? 'Retry request' : 'Refresh data' }}</pdx-button>
        <pdx-button size="sm" variant="outline" @click="restart()">Restart demo</pdx-button>
      }
    </div>
    @for ([orders] as dataset; track dataset) {
      <h3>Data Grid</h3>
      <pdx-data-grid :source="dataset" :columns="columns" label="Dispatch orders"
        loading-mode="skeleton" mobile-layout="cards" :show-footer="false"></pdx-data-grid>
      <div class="editors">
        <div>
          <h3>Form</h3>
          <pdx-form :form="draft" :source="dataset" record-id="1" loading-mode="skeleton">
            <pdx-form-field label="Order 1 destination" :field="draft.city">
              <pdx-input ::value="draft.city"></pdx-input>
            </pdx-form-field>
          </pdx-form>
        </div>
        <div>
          <h3>Auto Form</h3>
          <pdx-auto-form :schema="destinationSchema" :source="dataset" record-id="2" loading-mode="skeleton"
            :show-actions="false"></pdx-auto-form>
        </div>
      </div>
    }
  } @placeholder {
    <div class="initial" aria-hidden="true"><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @loading {
    <div class="initial" role="status">Preparing the views<span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @error (error, retry) {
    <p role="alert">Could not load the demo. <button type="button" class="pdx-outline" @click="retry">Retry</button></p>
  }
</div>
```

```js
import { createDataSource, createForm, onDestroy, type DataResponse } from '@pdxui/core';

type Order = { id: number; city: string; dock: string };
const columns = [
  { field: 'id', header: 'Order', width: 110, frozen: 'left' },
  { field: 'city', header: 'Destination' },
  { field: 'dock', header: 'Dock', width: 105 },
];
const destinationSchema = $derived({ fields: [{ name: 'city', label: 'Order 2 destination', type: 'text' }] });
const draft = createForm({ initialValues: { city: '' } });
let revision = $signal(0);
let reply: (result: DataResponse<Order>) => void;
let reject: (error: Error) => void;

// Only the demo transport waits for a button. An app supplies its usual read function.
function source() {
  return createDataSource<Order>({
    pageSize: 2,
    transport: { read: () => new Promise<DataResponse<Order>>((resolve, refuse) => {
      reply = resolve;
      reject = refuse;
    }) },
  });
}
let orders = $signal(source());
function restart() {
  const prior = orders;
  revision = 0;
  draft.reset({ city: '' });
  orders = source();
  prior.dispose();
}
function respond() {
  revision++;
  reply({ data: [
    { id: 1, city: revision % 2 ? 'Lyon' : 'Nice', dock: 'A4' },
    { id: 2, city: revision % 2 ? 'Milan' : 'Turin', dock: 'B8' },
  ], total: 2 });
}
function fail() { reject(new Error('Dispatch is offline')); }
onDestroy(() => { orders.dispose(); draft.dispose(); });
```

**Typed Columns + Sort** — Explicit column definitions with types. Click a header — or press Enter on it — to sort. Hold Shift for multi-sort. Types control alignment and formatting (number=right, boolean=center, date=locale).

```html
<div class="demo-container">
  <pdx-data-grid :source="typedDS" :columns="typedColumns" label="Employees" striped hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';

import { typedColumns } from './state.pdx';

const typedData = [
  { id: 1, name: 'Alice Johnson', email: 'alice@acme.com', role: 'Engineer', salary: 95000, isActive: true, joinedAt: '2022-03-15' },
  { id: 2, name: 'Bob Smith', email: 'bob@acme.com', role: 'Designer', salary: 82000, isActive: true, joinedAt: '2021-07-01' },
  { id: 3, name: 'Carol White', email: 'carol@acme.com', role: 'PM', salary: 105000, isActive: false, joinedAt: '2020-01-10' },
  { id: 4, name: 'David Brown', email: 'david@acme.com', role: 'Engineer', salary: 98000, isActive: true, joinedAt: '2023-06-20' },
  { id: 5, name: 'Eve Davis', email: 'eve@acme.com', role: 'DevOps', salary: 91000, isActive: true, joinedAt: '2022-11-05' },
  { id: 6, name: 'Frank Miller', email: 'frank@acme.com', role: 'QA', salary: 78000, isActive: false, joinedAt: '2019-09-12' },
  { id: 7, name: 'Grace Lee', email: 'grace@acme.com', role: 'Engineer', salary: 102000, isActive: true, joinedAt: '2021-02-28' },
  { id: 8, name: 'Henry Wilson', email: 'henry@acme.com', role: 'Designer', salary: 85000, isActive: true, joinedAt: '2023-01-15' },
];

const typedDS = createDataSource({ data: typedData, pageSize: 0 });
```

**Paginated (DataSource)** — Server-simulated pagination with 100 rows, page size 10. Footer shows "1–10 of 100" format with numbered page navigation. The grid tells a screen reader it has 101 rows (the header included), and each row where it sits among them. Tick the header checkbox: it selects the page, and the grid says so, "10 selected on this page. Select all 100". That action selects every row the source holds under its filter, through the source's `getAllIds()`, and then offers to clear the selection.

```html
<div class="demo-container">
  <pdx-data-grid :source="pagedDS" :columns="pagedColumns" label="Products" selection="multiple" striped hover></pdx-data-grid>
</div>
```

```js
import { createDataSource, fakeTransport } from '@pdxui/core';

const products = [];
const categories = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports'];
for (let i = 1; i <= 100; i++) {
  products.push({
    id: i,
    name: 'Product ' + i,
    category: categories[(i - 1) % categories.length],
    price: Math.round(Math.random() * 500 + 10),
    stock: Math.floor(Math.random() * 200),
    inStock: Math.random() > 0.2,
  });
}

// ─── Paginated ───────────────────────────────
// Auto-sized by type — no explicit widths needed
const pagedColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const pagedDS = createDataSource({
  transport: fakeTransport({ data: products, idField: 'id', latency: 200 }),
  pageSize: 10,
});
```

**Invoice register · PDF export** — Select invoices across pages or leave the selection empty for all matching records. Hide a column or sort by balance, then choose Export → PDF. Review a copy before opening the print dialog. Choose Save as PDF there to keep a searchable file.

```html
<pdx-data-grid :source="invoices" :columns="columns" :pdf-export="preview" show-toolbar
  label="Invoice register" selection="multiple" striped></pdx-data-grid>
@if (report) {
  <div class="tools">
    <strong role="status">{{ report.rows.length }} {{ report.rows.length === 1 ? 'invoice' : 'invoices' }} in preview</strong>
    <pdx-button size="sm" variant="outline" @click="flip()">{{ report.dir === 'rtl' ? 'Left to right' : 'Right to left' }}</pdx-button>
    <pdx-button size="sm" variant="outline" @click="closePreview()">Close preview</pdx-button>
    <pdx-button size="sm" @click="printReport()">Print or save PDF</pdx-button>
  </div>
  <iframe title="Invoice register preview" sandbox="" :srcdoc="html"></iframe>
  <p class="pdx-txt-small pdx-ink-muted">
    The preview shows continuous content. The print dialog shows page breaks, repeated headers and page numbers.
    Export again to refresh the selection.
  </p>
}
@if (error) { <p role="alert">{{ error }}</p> }
```

```js
import { createDataSource } from '@pdxui/core';
import { gridPdf, pdfHtml, printPdf, type PdfReport } from '@pdxui/pdf/export';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const columns = [
  { field: 'code', header: 'Invoice', sortable: true },
  { field: 'customer', header: 'Customer', sortable: true },
  { field: 'status', header: 'Status', sortable: true },
  { field: 'balance', header: 'Balance', sortable: true, type: 'number', format: (n: number) => money.format(n) },
];
const invoices = createDataSource({
  pageSize: 5,
  data: Array.from({ length: 200 }, (_, i) => ({
    id: i + 1, code: 'INV-' + (1001 + i), customer: ['Juniper', 'Northwind', 'Oak Studio', 'Marina'][i % 4],
    status: i % 3 === 1 ? 'Paid' : 'Open', balance: i % 3 === 1 ? 0 : 125 + i * 7.5,
  })),
});
let report = $signal<PdfReport | null>(null);
let error = $signal('');
const html = $derived(report ? pdfHtml(report) : '');
const preview = gridPdf({ title: 'Invoice register', footer: 'Accounts receivable · USD' }, copy => {
  error = '';
  report = { ...copy, subtitle: copy.rows.length + (copy.rows.length === 1 ? ' record' : ' records'), align: copy.columns.map(c => c === 'Balance' ? 'end' : 'start') };
});
function flip() {
  if (report) report = { ...report, dir: report.dir === 'rtl' ? 'ltr' : 'rtl' };
}
function closePreview() {
  report = null;
  error = '';
}
async function printReport() {
  if (!report) return;
  try { await printPdf(report); }
  catch { error = 'Printing is unavailable. Check your browser settings and try again.'; }
}
```

**Snippets** — A custom cell with `@snippet cell(row, column, value)`, one for every column: it switches on `column.field`, and the columns it draws nothing for are the grid's. A custom header with `@snippet header(column)`, the empty state with `@snippet empty()`.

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

**Compact** — Reduced padding for denser data views. Use the `compact` prop.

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

**Pivot grid** — Which stores sold the most this quarter? Summarize a year of sample orders by store and quarter. Sort a heading, then choose a number to see its orders. The CSV includes all stores in their original order and the full-year totals.

```html
@if (orders.length) {
  <div class="tools">
    <pdx-segmented label="Measure" size="sm" :options="measures" :value="measure"
      @value-change="change($event.detail.value)"></pdx-segmented>
    <pdx-button variant="outline" size="sm" @click="download()">Export CSV</pdx-button>
  </div>
  <pdx-data-grid label="Quarterly orders" :columns="report.columns" :data="report.rows"
    :pinned-bottom="footer" virtual-scroll :max-height="320" :row-height="44">
    @snippet cell(row, column, value) {
      @if (row.id !== 'All stores' && column.field.startsWith('c') && value != null) {
        <button type="button" class="amount" :aria-label="row.id + ' ' + column.header + ' ' + value"
          @click="inspect(row.id, column.header)">{{ value }}</button>
      }
    }
  </pdx-data-grid>
  <p role="status" class="pdx-txt-small">{{ selection || 'Choose a quarter in a store row to inspect orders.' }}</p>
  @if (details.length) {
    <pdx-data-grid label="Matching orders" :columns="detailColumns" :data="details"></pdx-data-grid>
  }
} @else {
  <pdx-button @click="load()">Analyze 10,000 orders</pdx-button>
}
```

```js
import { pivotTable, saveBlob, toCsv } from '@pdxui/core';

type Order = { id: string; store: string; quarter: string; amount: number };
const measures = [{ value: 'sum', label: 'Sales (USD)' }, { value: 'count', label: 'Count' }];
const detailColumns = [
  { field: 'id', header: 'Order' },
  { field: 'amount', header: 'Sales (USD)', type: 'number' },
];
let orders = $signal<Order[]>([]);
let measure = $signal<'sum' | 'count'>('sum');
let details = $signal<readonly Order[]>([]);
let selection = $signal('');

function load() {
  orders = Array.from({ length: 10000 }, (_, i) => ({
    id: 'SO-' + String(i + 1).padStart(5, '0'),
    store: 'Store ' + String(1 + Math.floor(i / 20)).padStart(3, '0'),
    quarter: 'Q' + (i % 4 + 1),
    amount: 25 + i * 31 % 450,
  }));
}
const report = $derived(pivotTable(orders, {
  row: order => order.store, column: order => order.quarter,
  value: order => order.amount, aggregate: measure, header: 'Store',
}));
const footer = $derived([{ id: 'All stores', ...report.totals }]);
function change(value: 'sum' | 'count') {
  measure = value;
  details = [];
  selection = '';
}
function inspect(store: string, quarter?: string) {
  if (quarter == null) return;
  details = report.records(store, quarter);
  selection = store + ' · ' + quarter + ' · ' + details.length + ' orders';
}
function download() {
  const csv = toCsv([...report.rows, ...footer], report.columns);
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'stores-' + measure + '.csv');
}
```

**Tree data** — Rows with children: `tree-children` names the field that holds them (or `tree-parent`, for flat rows that name their parent). The toggle opens a row, Right and Left open and close it from the keyboard, a sort orders siblings, and a search keeps the ancestors of a match open. `Archive` loads its children the first time it opens.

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

**TreeList · hours by account** — Search for Account 0001 to see its parent, even in a closed group. Select an account or its group. Scroll to another group or close the branch, then adjust the hours on the selected account. Undo and redo keep the same record even when its row is outside the window. Export includes unsaved changes, account IDs and parent IDs for the whole ledger.

```html
@if (ledger) {
  <div class="tools">
    <pdx-button size="sm" :disabled="!current" @click="add()">Add 1 hour</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!history.canUndo()" @click="history.undo()">Undo</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!history.canRedo()" @click="history.redo()">Redo</pdx-button>
    <pdx-button size="sm" variant="outline" @click="download()">Export all</pdx-button>
  </div>
  <p class="pdx-txt-small" role="status">{{ summary }}</p>
  <pdx-data-grid label="Accounts" :source="ledger" :columns="columns" selection="single" show-toolbar search
    tree-parent="parent" :tree-expanded="groups" virtual-scroll :max-height="320" :row-height="44"
    @pdx-selection-change="accountId = $event.detail.selected[0]"></pdx-data-grid>
} @else {
  <pdx-button @click="openLedger()">Open 10,000 accounts</pdx-button>
}
```

```js
import { createDataSource, createHistory, onDestroy, saveBlob, toCsv, type DataSource } from '@pdxui/core';

type Account = { id: number; parent: number | null; name: string; hours: number };
const columns = [
  { field: 'name', header: 'Account', sortable: true, searchable: true, minWidth: 180 },
  { field: 'hours', header: 'Hours', type: 'number', sortable: true },
];
const groups = Array.from({ length: 100 }, (_, i) => i * 100);
const history = createHistory({ limit: 50 });
let ledger = $signal<DataSource<Account> | null>(null);
let accountId = $signal<number | undefined>(undefined);
const current = $derived(ledger?.localRows?.()?.find(row => row.id === accountId));
const summary = $derived(current
  ? current.name + ' · ' + current.hours + (current.hours === 1 ? ' hour' : ' hours')
  : 'Select an account to adjust its hours.');

function openLedger() {
  const data = Array.from({ length: 10000 }, (_, id) => ({
    id, parent: id % 100 ? id - id % 100 : null,
    name: (id % 100 ? 'Account ' : 'Group ') + String(id).padStart(4, '0'),
    hours: id % 8,
  }));
  ledger = createDataSource({ data, pageSize: 0, history });
}
function add() {
  if (current) ledger?.patch(current.id, { hours: current.hours + 1 });
}
function download() {
  if (!ledger) return;
  const csv = toCsv(ledger.localRows?.() ?? ledger.data(), [
    { field: 'id', header: 'ID' }, { field: 'parent', header: 'Parent' }, ...columns,
  ]);
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'accounts.csv');
}
onDestroy(() => ledger?.dispose());
```

**Pinned rows** — `pinned-top` and `pinned-bottom` hold rows of the app's own above and below the body while it scrolls: here the warehouse the reader manages, and the totals the page computes. They share the columns and the `cell` snippet, are not sorted, filtered or selected, and the arrows walk from them into the body. Sort a column or scroll: they stay.

```html
<div class="demo-container">
  <pdx-data-grid :data="stock" :columns="stockColumns" :pinned-top="mine" :pinned-bottom="totals"
    :max-height="280" label="Stock by warehouse" selection="multiple"></pdx-data-grid>
</div>
<p class="pdx-txt-small pdx-ink-muted">
  <code>pinned-editable</code> on an <code>editable</code> grid lets a pinned row be edited: here a
  template row for a new warehouse. Double-click a cell, or press <kbd>F2</kbd>; <kbd>Enter</kbd>
  writes the value to the row and the grid emits <code>pdx-pinned-edit</code>. The data source never
  sees it, so it is not a pending change and not a step to undo.
</p>
<div class="demo-container">
  <pdx-data-grid :data="stock" :columns="stockColumns" :pinned-top="draft" editable pinned-editable
    :max-height="240" label="Stock, with a row to fill in" @pdx-pinned-edit="onDraftEdit"></pdx-data-grid>
  <p class="pdx-txt-small pdx-ink-muted" data-test="pinned-edit-log">{{ lastEdit }}</p>
</div>
```

```js
// ─── Stock per warehouse, with the reader's own and the totals pinned ───
const stockColumns = [
  { field: 'warehouse', header: 'Warehouse', sortable: true },
  { field: 'city', header: 'City', sortable: true },
  { field: 'units', header: 'Units', type: 'number', sortable: true, width: 120 },
  { field: 'value', header: 'Value (€)', type: 'number', sortable: true, width: 140 },
];

const CITIES = ['Torino', 'Milano', 'Genova', 'Bologna', 'Verona', 'Padova'];
const stock = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  warehouse: `WH-${String(i + 1).padStart(2, '0')}`,
  city: CITIES[i % CITIES.length],
  units: 120 + ((i * 37) % 400),
  value: 2400 + ((i * 911) % 9000),
}));

const mine = [{ id: 'mine', warehouse: 'WH-07 (yours)', city: 'Genova', units: stock[6].units, value: stock[6].value }];
const totals = [{
  id: 'total',
  warehouse: 'Total',
  city: `${stock.length} warehouses`,
  units: stock.reduce((n, r) => n + r.units, 0),
  value: stock.reduce((n, r) => n + r.value, 0),
}];

// ─── A template row the reader fills in (`pinned-editable`) ───
const draft = [{ id: 'draft', warehouse: 'New warehouse', city: '', units: 0, value: 0 }];
let lastEdit = $signal('No pinned edit yet.');
function onDraftEdit(e: CustomEvent<{ field: string; value: unknown; oldValue: unknown }>) {
  const { field, value, oldValue } = e.detail;
  lastEdit = `pdx-pinned-edit: ${field} ${JSON.stringify(oldValue)} → ${JSON.stringify(value)}`;
}
```

**Cards on a narrow screen** — `mobile-layout="cards"` turns each row into a card when the grid itself is narrower than `cards-below` (600px by default): the first column is the card's title, every other field a line with its column's name. The header goes, and a Sort button in the toolbar takes its place. It is the same grid, so selection, keyboard and events are the table's. With `virtual-scroll`, cards render every row: a card's height is not fixed.

```html
<div class="demo-pair">
  <div class="demo-container demo-narrow">
    <pdx-data-grid :data="rows" :columns="cardColumns" label="Catalogue on a phone" mobile-layout="cards" selection="multiple"></pdx-data-grid>
  </div>
  <div class="demo-container demo-wide">
    <pdx-data-grid :data="rows" :columns="cardColumns" label="Catalogue on a desktop" mobile-layout="cards" selection="multiple"></pdx-data-grid>
  </div>
</div>
```

```js
const rows = [
  { id: 1, name: 'Desk lamp', category: 'Home', price: 49, stock: 120, inStock: true },
  { id: 2, name: 'Trail shoes', category: 'Sports', price: 135, stock: 0, inStock: false },
  { id: 3, name: 'Noise-cancelling headphones', category: 'Electronics', price: 299, stock: 34, inStock: true },
  { id: 4, name: 'Field notebook', category: 'Books', price: 12, stock: 410, inStock: true },
];

// ─── Card columns ────────────────────────
const cardColumns = [
  { field: 'name', header: 'Name', sortable: true },
  { field: 'category', header: 'Category', width: 150 },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR', width: 130, sortable: true },
  { field: 'stock', header: 'Stock', type: 'number', width: 120, sortable: true },
  { field: 'inStock', header: 'Available', type: 'boolean', width: 100 },
];
```

**Empty State** — When there is no data, a customizable empty state appears. It is a status, so a filter that leaves nothing is announced; the pager reads "0 of 0" and offers no page.

```html
<div class="demo-container">
  <pdx-data-grid :data="emptyData" :columns="typedColumns" label="Archived employees" empty-title="No records found" empty-icon="search"></pdx-data-grid>
</div>
```

```js
import { typedColumns } from './state.pdx';

const emptyData = [];
```

**Keyboard** — Every grid is one tab stop: Tab enters on the cell it left, header included. A cell with one control — a sort button, a row checkbox, a group or detail toggle — hands the stop to that control.

```html
<div class="options-table">
  <table>
    <thead><tr><th>Key</th><th>Action</th></tr></thead>
    <tbody>
      <tr><td><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></td><td>Move one cell</td></tr>
      <tr><td><kbd>Home</kbd> / <kbd>End</kbd></td><td>First / last cell of the row</td></tr>
      <tr><td><kbd>Ctrl</kbd>+<kbd>Home</kbd> / <kbd>Ctrl</kbd>+<kbd>End</kbd></td><td>First / last cell of the grid</td></tr>
      <tr><td><kbd>PageUp</kbd> / <kbd>PageDown</kbd></td><td>Ten rows up / down</td></tr>
      <tr><td><kbd>Enter</kbd> / <kbd>Space</kbd></td><td>On a header: sort. On a checkbox or toggle: operate it</td></tr>
      <tr><td><kbd>Enter</kbd> / <kbd>F2</kbd></td><td>Edit the cell (editable grids)</td></tr>
    </tbody>
  </table>
</div>
```

**Column Definition**

```html
<div class="options-table">
  <table>
    <thead><tr><th>Property</th><th>Type</th><th>Default</th><th>Description</th></tr></thead>
    <tbody>
      <tr><td><code>field</code></td><td>string</td><td>—</td><td>Data field path (supports 'address.city')</td></tr>
      <tr><td><code>header</code></td><td>string</td><td>auto</td><td>Display name (auto-humanized from field)</td></tr>
      <tr><td><code>type</code></td><td>ColumnType</td><td>'text'</td><td>'text'|'number'|'date'|'boolean'|'currency'|'email'|'enum'</td></tr>
      <tr><td><code>width</code></td><td>number</td><td>150</td><td>Column width in px</td></tr>
      <tr><td><code>minWidth</code></td><td>number</td><td>50</td><td>Minimum width in px</td></tr>
      <tr><td><code>sortable</code></td><td>boolean</td><td>true</td><td>Allow sorting</td></tr>
      <tr><td><code>align</code></td><td>string</td><td>auto</td><td>'left'|'center'|'right' (auto by type)</td></tr>
      <tr><td><code>format</code></td><td>string | fn</td><td>—</td><td>Value formatter function</td></tr>
      <tr><td><code>hidden</code></td><td>boolean</td><td>false</td><td>Hidden but available in column chooser</td></tr>
      <tr><td><code>frozen</code></td><td>string</td><td>—</td><td>'left' or 'right' for sticky columns</td></tr>
      <tr><td><code>compute</code></td><td>fn</td><td>—</td><td>Client-side computed column: (row) => value</td></tr>
      <tr><td><code>filterable</code></td><td>boolean</td><td>true</td><td>Allow filtering on this column</td></tr>
      <tr><td><code>filterOperators</code></td><td>string[]</td><td>auto</td><td>Limit operators: ['contains', 'eq', 'neq', ...]</td></tr>
      <tr><td><code>filterOptions</code></td><td>{ label, value }[]</td><td>—</td><td>Predefined values for enum filter (checkbox list)</td></tr>
      <tr><td><code>resizable</code></td><td>boolean</td><td>true</td><td>Allow column resize by dragging</td></tr>
      <tr><td><code>reorderable</code></td><td>boolean</td><td>true</td><td>Allow column reorder by drag/drop</td></tr>
    </tbody>
  </table>
</div>
```
