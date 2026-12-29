Use `pdx-pivot-grid` for several measures or nested row and column groups.
Use `pdx-data-grid` for the individual records. Use `pivotTable` for a single
measure with one field per axis.

- Bind `:source` to an existing DataSource or `:data` to an array. A source
  wins when both are supplied. Filter and edit on the source.
- Bind `::layout` to a signal with `rows`, `columns` and `measures`. A field
  name sums numeric observations. Use `{ aggregate: 'count' }` to count rows.
  Add `configurable` for field movement and `exportable` for CSV.
- Add `filterable` and pass `:fields` for typed editors. With a DataSource,
  seed filters on the source. For local arrays, bind `::filter`. The report
  filters records before computing its margins.
- Add `search` for both axes or specify `:search-fields="['shop', 'region']"`.
  Bind `::search-term` on an array. With a DataSource use `source.setSearch`.
  Search narrows the filtered input before grouping. Clearing it preserves
  the filter chips. Use the same search fields in views sharing a source.
- Add `column-menu` for explicit sort directions and secondary sorting.
  Open from the dots, a right-click on a heading or Alt+Down.
  Combine with `filterable` to edit the heading's dimensions. **Keep only**
  applies the typed path in one filter change. Filter the original measure
  values in the toolbar. Clearing a heading preserves other dimensions.
- Use **Filter groups by** on a measure heading for a threshold on the
  aggregated result. Bind `::having` to descriptors keyed by the column's
  `sortKey`. Save them with the layout. Matching leaf groups contribute
  all their records to the report and its CSV. The DataSource query stays
  intact. For global results apply `pivotMatrix(records, layout, having)`
  before slicing on the server.
- Select headings to sort sibling groups. Shift adds criteria. Save
  `::sort` with `::layout`. Use the emitted sort keys, which identify a
  measure and column path independently of its position.
- For side-by-side comparisons, add `column-menu freezable hideable`.
  Save `::frozen-columns` and `::hidden-columns` as arrays of sort keys
  per layout. Hidden measures still contribute to totals. In narrow
  containers the leading measures can scroll to keep other data reachable.
- Add `resizable` for paired column dividers. Bind `::column-widths` to
  a pixel map keyed by `sortKey` (also available from `view.columnKey(i)`).
  Save it per layout. Double-click or Alt+Home resets a pair.
- Enable `cell-selection` for drag and Shift ranges. Ctrl+C copies the formatted
  rectangle. Surface `pdx-copy-error` when clipboard access fails.
- Enable `cell-menu` for Shift+F10 and context-click drill or copy.
  Use `@snippet detail(records, scope)` for a live intersection. Edit by
  stable ID through the original source. Leave sync and rollback to the
  application. A first read shows a skeleton and a refresh keeps the rows.
- `pdx-drill` carries original records for the selected intersection or subtotal.
  A `loaded` scope describes a subset. Never present it as a global total.
- Use `configurable` and numeric `fields` to add or reorder measures.
  Keep `::labels` aligned with `::layout`. Store `getState()` per report
  and user. Validate the saved configuration before `applyState(saved)`.
- For repeated immutable edits, bind `:aggregate` to one stable
  `createPivotUpdater<Order>()` per report. Keep independent snapshots
  on `pivotMatrix`.
- For aggregate windows bind `:remote` to an async (request, signal)
  function. Filter authorized records before grouping. Return
  `pivotView(pivotMatrix(rows, layout, having), options).slice(range)`.
  Forward the abort signal. Handle `pdx-request-detail` for the original
  records and call `refresh()` after edits. CSV requests all expanded rows.
