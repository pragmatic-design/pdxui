**Use it when** a dashboard or a detail page shows a trend, a comparison or a share. **Not when** it is a
tiny inline trend in a table cell or a KPI card → `pdx-sparkline`.

For raw samples, import `histogram` and `pareto` from `@pdxui/core`. Bind `histogram(rows, limits, row => row.ms)` to `type="histogram"` and `pareto(rows, row => row.kind)` to `type="pareto"`. A third argument to pareto weights the ranking. Both presets accept precomputed rows from a DataSource. Supply `series-names` to localize labels. Do the grouping before paging. The Pareto preset handles numeric ranks, the line and the 0–100% right axis. See Histogram and Pareto in the chart gallery.

For a funnel, pass stages in process order. Width follows the largest count. The percentage
in the tooltip compares the stage with the first available count. If that
count is zero, the chart shows counts alone. A missing count skips a stage.
A confirmed zero stays selectable as an empty circle. On small screens the
chart shortens long labels or values to fit. Focus the chart and use Up and
Down to read the full label and value, then Space to toggle the stage.

Bind `::selection` with `selectable="multiple"` and give every stage a
stable `key-field`. Filter a second view by the selected marks' indices in
the current data. Compute step conversion **before** filtering that view,
so hiding a row leaves the denominator intact. In **Conversion pipeline**,
2,100 trials represent 50% of 4,200 sign-ups and 21% of 10,000 visitors.

For a heatmap, set `x-field` and `y-field` to the column and row keys.
Set `value-field` explicitly when you also have a numeric ID. Coordinates
use the first appearance of each label. A finite reading of zero is a value.
Missing, blank and invalid readings leave gaps. At repeated coordinates the
last finite reading wins. The data table retains the original records.
Arrows follow rows and columns, skipping gaps. Home and End reach the first
and last populated cells. Enter or a tap reports the original record in
`pdx-point-click`. Set `selectable="single"` to pin one reading or
`selectable="multiple"` to compare cells. Click, Enter and Space toggle a
cell. Each mark uses the value field as its series and the original row
index. The outline preserves the colour scale. Use `before-selection` to
veto a change. See **Visits by day and hour** under Specialized.

**Pitfalls**
- `series-config` is a JSON **string**, not an object. A malformed string is dropped in silence and the chart
  draws as if it were not there.
- The `currency` format is USD unless you set `currency="EUR"`.
- With no `height` the canvas takes a 16:9 ratio of its width: set `height` in a short card.
- The legend is drawn only with two or more items, and never for a gauge.
- Numbers print in `locale`, else the nearest `lang` attribute, else the browser's: set one of the first two.

**Composes with** `pdx-card` / `pdx-statistic` (the KPIs above the charts, recipes: *Dashboard*) ·
`pdx-data-source` / `createDataSource` (`:source`, repainted when the source's `data()` changes).
