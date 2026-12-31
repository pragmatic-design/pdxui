# Data Grid

Choose a grid for records that share columns and need sorting, paging or editing. Use a list for free-form rows.

Start with [a complete grid and remote filter](../../recipes/remote-filter.md). Bind a DataSource to `:source` and typed columns to `:columns`.
For a bulk operation, [select matching IDs](../../recipes/select-matching.md) and send them only after confirmation.

- Give each leaf column a field, including command columns. Only groups may omit it.
- A normal server page cannot stand in for all matching records. Handle `all: true` in the transport.

[Complete API and all examples](../pdx-data-grid.md)

## Examples by task

- [Cell Edit](cell-edit.md)
- [Row Edit](row-edit.md)
- [Dialog Edit](dialog-edit.md)
- [Batch Edit](batch-edit.md)
- [Inline Filter Row](inline-filter-row.md)
- [Toolbar Filter Mode](toolbar-filter-mode.md)
- [Enum Filter (Multi-select)](enum-filter-multi-select.md)
- [Enum Filter (Server-side autocomplete)](enum-filter-server-side-autocomplete.md)
- [Set Filter (Excel-style)](set-filter-excel-style.md)
- [Relative Date Filters](relative-date-filters.md)
- [Custom Operators](custom-operators.md)
- [Group Bar (Drag & Drop)](group-bar-drag-drop.md)
- [Programmatic Grouping](programmatic-grouping.md)
- [Multiple Selection](multiple-selection.md)
- [Single Selection](single-selection.md)
- [Column Resize](column-resize.md)
- [Column Reorder](column-reorder.md)
- [Toolbar](toolbar.md)
- [Toolbar + Paginated](toolbar-paginated.md)
- [Inline Filters](inline-filters.md)
- [Enum Filter (filterOptions)](enum-filter-filteroptions.md)
- [Group Bar](group-bar.md)
- [Grouping (Declarative)](grouping-declarative.md)
- [Pagination Position](pagination-position.md)
- [Frozen Columns](frozen-columns.md)
- [Virtual Scroll](virtual-scroll.md)
- [Row Detail (Master-Detail)](row-detail-master-detail.md)
- [Command Column](command-column.md)
- [1K Rows](1k-rows.md)
- [Measure a virtual list](measure-a-virtual-list.md)
- [Basic (Static Data)](basic-static-data.md)
- [Skeleton loading for a grid and two forms](skeleton-loading-for-a-grid-and-two-forms.md)
- [Typed Columns + Sort](typed-columns-sort.md)
- [Paginated (DataSource)](paginated-datasource.md)
- [Invoice register · PDF export](invoice-register-pdf-export.md)
- [Snippets](snippets.md)
- [Compact](compact.md)
- [Pivot grid](pivot-grid.md)
- [Tree data](tree-data.md)
- [TreeList · hours by account](treelist-hours-by-account.md)
- [Pinned rows](pinned-rows.md)
- [Cards on a narrow screen](cards-on-a-narrow-screen.md)
- [Empty State](empty-state.md)
- [Keyboard](keyboard.md)
- [Column Definition](column-definition.md)
