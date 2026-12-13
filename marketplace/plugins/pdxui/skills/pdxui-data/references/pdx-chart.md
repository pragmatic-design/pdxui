### `<pdx-chart>`

Charts from your data.

**Takes a DataSource:** bind one to `:source`.

**Use it when** a dashboard or a detail page shows a trend, a comparison or a share. **Not when** it is a
tiny inline trend in a table cell or a KPI card → `pdx-sparkline`.

**Pitfalls**
- `series-config` is a JSON **string**, not an object. A malformed string is dropped in silence and the chart
  draws as if it were not there.
- The `currency` format is USD unless you set `currency="EUR"`.
- With no `height` the canvas takes a 16:9 ratio of its width: set `height` in a short card.
- The legend is drawn only with two or more items, and never for a gauge.
- Numbers print in `locale`, else the nearest `lang` attribute, else the browser's: set one of the first two.

**Composes with** `pdx-card` / `pdx-statistic` (the KPIs above the charts, recipes: *Dashboard*) ·
`pdx-data-source` / `createDataSource` (`:source`, repainted when the source's `data()` changes).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `type` | `type` | string | `'line'` | Chart type: line, bar, area, pie, doughnut, scatter, gauge, radar, candlestick, heatmap, funnel, sankey, bullet |
| `data` | — | unknown[] | `[]` | Data array (array of objects) |
| `xField` | `xfield` | string | `''` | X-axis field name (auto-detected if omitted) |
| `yField` | `yfield` | string | `''` | Y-axis field name(s) — string or comma-separated |
| `seriesNames` | `seriesnames` | string | `''` | Series display names (comma-separated) |
| `title` | `title` | string | `''` | Chart title |
| `smooth` | `smooth` | boolean | `false` | Smooth line interpolation |
| `stacked` | `stacked` | boolean | `false` | Stack series |
| `tooltip` | `tooltip` | boolean | `true` | Show tooltip on hover |
| `legend` | `legend` | boolean | `true` | Show legend |
| `legendPosition` | `legendposition` | string | `'top'` | Legend position: top, bottom, left, right |
| `height` | `height` | string | `''` | Chart height (CSS value) |
| `xAxisName` | `xaxisname` | string | `''` | X-axis label |
| `yAxisName` | `yaxisname` | string | `''` | Y-axis label |
| `yAxisRightName` | `yaxisrightname` | string | `''` | Right Y-axis label (dual axis) |
| `xFormat` | `xformat` | string | `''` | X-axis format: currency, percent, compact, or template '{value}%' |
| `yFormat` | `yformat` | string | `''` | Left Y-axis format |
| `yRightFormat` | `yrightformat` | string | `''` | Right Y-axis format |
| `locale` | `locale` | string | `''` | Locale the chart prints numbers in (BCP 47). Empty: the nearest `lang`, then the browser. |
| `currency` | `currency` | string | `''` | Currency of the `currency` format (ISO 4217, e.g. "EUR"). Empty: "USD". |
| `zoom` | `zoom` | string | `''` | Enable zoom: 'inside' (mouse wheel + drag pan) |
| `seriesConfig` | `seriesconfig` | string | `''` | Advanced: per-series config JSON string |
| `min` | `min` | number | `0` | Gauge: minimum value |
| `max` | `max` | number | `100` | Gauge: maximum value |
| `value` | `value` | number | `0` | Gauge: current value (alternative to data) |
| `format` | `format` | string | `''` | Gauge: value format (e.g. "{value}%") |
| `sourceField` | `sourcefield` | string | `''` | Sankey: the field a link's source node is read from. Empty: `source`. |
| `targetField` | `targetfield` | string | `''` | Sankey: the field a link's target node is read from; bullet: the field a bullet's target is. Empty: `target`. |
| `valueField` | `valuefield` | string | `''` | Sankey: the field a link's value is read from; treemap: a leaf's value. Empty: `value`. |
| `childrenField` | `childrenfield` | string | `''` | Treemap: the field a node's children are read from. Empty: `children`. |
| `depth` | `depth` | number | `2` | Treemap: how many levels are drawn, nested, from the one shown down. |
| `rangesField` | `rangesfield` | string | `''` | Bullet: the field a bullet's ranges are read from, an array of thresholds (e.g. [50, 75, 100]). Empty: `ranges`. |
| `orientation` | `orientation` | 'horizontal' \| 'vertical' | `'horizontal'` | Bullet: horizontal bars, or vertical columns. |
| `independentScales` | `independentscales` | boolean | `false` | Bullet: each bullet on its own maximum, rather than one scale for all. |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource binding (duck-typed) |
| `selectable` | `selectable` | 'none' \| 'single' \| 'multiple' | `'none'` | Whether a click — or Space on the point the keyboard is on — selects a mark: `single` replaces the selection, `multiple` adds to it, and a selected mark is deselected. Bars, slices, funnel stages, sankey nodes, bullets and the points of a line, an area or a scatter. |
| `selection` | — | { series: string; index: number }[] | `[]` | The selected marks, by series and record index. The others are drawn at 40 %; in `multiple` the selected are outlined. |

**Events:** `pdx-drill` → `detail: { path: string[] }` — A treemap zoomed into a node (a click or Enter on it), or back out (its path): the names from the top level to the one shown, [] for the top.; `pdx-point-click` → `detail: { series: string; index: number; value: unknown; datum: unknown }` — A mark was clicked, or Enter was pressed on the point the keyboard is on: its series, its record's index, its value and the record.; `selection-change` → `detail: { value: { series: string; index: number }[] }` — Fired when the component writes `selection`. Does not bubble.

**Renders:** roles `figure` · `group`

**Slot:** `error` — Shown in place of the error alert's message and Retry when the source's load failed: a snippet `error(err, retry)`, the error and the function that loads it again.

**States:** `:state(error)` — Its source's load failed: the error alert says so, with Retry, in the place of the legend and the plot.

**Parts:** `[data-part="title"]` — The title, above the legend and the plot, from `title` (a gauge's is drawn in it).; `[data-part="breadcrumb"]` — A treemap's drill-down path, above the plot, while it is below the top level.; `[data-part="crumb"]` — A level of that path: a button back to it, or the level shown (`aria-current`).; `[data-part="body"]` — The legend and the plot, in a row or a column by `legend-position`.; `[data-part="legend"]` — The legend, a group of buttons, while there is more than one series or slice.; `[data-part="legend-item"]` — A legend button: pressed while its series is shown.; `[data-part="swatch"]` — A legend button's colour.; `[data-part="canvas"]` — The box the chart is drawn in.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, in the plot's place while the source's last load has failed.

**Tokens:** `--pdx-chart-crumb-separator`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Dual Y-Axis (Mixed Chart)** — Bar for revenue (left, currency) + Line for growth (right, %). Each series has its own scale.

```html
<div class="demo-area">
  <pdx-chart type="bar" :data="dualAxisData" :x-field="'month'" :series-config="dualSeriesConfig" title="Revenue vs Growth" :y-axis-name="'Revenue'" :y-axis-right-name="'Growth'" :y-format="'currency'" :y-right-format="'percent'" height="340px"></pdx-chart>
</div>
```

```js
const dualAxisData = [
  { month: 'Jan', revenue: 42000, growth: 5 },
  { month: 'Feb', revenue: 51000, growth: 8 },
  { month: 'Mar', revenue: 48000, growth: 12 },
  { month: 'Apr', revenue: 62000, growth: 18 },
  { month: 'May', revenue: 59000, growth: 15 },
  { month: 'Jun', revenue: 71000, growth: 22 },
  { month: 'Jul', revenue: 68000, growth: 20 },
  { month: 'Aug', revenue: 74000, growth: 25 },
];

const dualSeriesConfig = JSON.stringify([
  { field: 'revenue', name: 'Revenue', type: 'bar' },
  { field: 'growth', name: 'Growth %', type: 'line', yAxisIndex: 1, smooth: true },
]);
```

**Zoom & Pan** — Mouse wheel to zoom, drag to pan. Set `zoom="inside"`.

```html
<div class="demo-area">
  <pdx-chart type="line" :data="zoomData" :x-field="'day'" :y-field="'value'" :legend="false" zoom="inside" smooth height="300px" title="90-day trend (scroll to zoom, drag to pan)"></pdx-chart>
</div>
```

```js
const zoomData = Array.from({ length: 90 }, (_, i) => ({
  day: 'Day ' + (i + 1),
  value: Math.round(50 + 30 * Math.sin(i / 8) + Math.random() * 15),
}));
```

**Legend Positions** — Legend can be placed top (default), bottom, left, or right.

```html
<div class="demo-row">
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">bottom</span>
    <div class="demo-area">
      <pdx-chart type="line" :data="lineData" :x-field="'month'" :y-field="'revenue,profit'" :series-names="'Revenue,Profit'" :legend-position="'bottom'" height="240px"></pdx-chart>
    </div>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">right</span>
    <div class="demo-area">
      <pdx-chart type="line" :data="lineData" :x-field="'month'" :y-field="'revenue,profit'" :series-names="'Revenue,Profit'" :legend-position="'right'" height="240px"></pdx-chart>
    </div>
  </div>
</div>
```

```js
import { lineData } from './state.pdx';
```

**Axis Formatting** — Built-in formatters: `currency`, `percent`, `compact`, or template `{value}%`.

```html
<div class="demo-row">
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">y-format="currency"</span>
    <div class="demo-area">
      <pdx-chart type="bar" :data="lineData" :x-field="'month'" :y-field="'revenue'" :legend="false" :y-format="'currency'" height="200px"></pdx-chart>
    </div>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">y-format="compact"</span>
    <div class="demo-area">
      <pdx-chart type="line" :data="lineData" :x-field="'month'" :y-field="'revenue'" :legend="false" :y-format="'compact'" smooth height="200px"></pdx-chart>
    </div>
  </div>
</div>
```

```js
import { lineData } from './state.pdx';
```

**Dynamic Data** — Click "Randomize" to see animated data transitions.

```html
<div class="demo-area">
  <pdx-chart type="bar" :data="dynamicData" :x-field="'category'" :y-field="'value'" :legend="false" height="280px"></pdx-chart>
</div>
<div class="controls">
  <button class="pdx-primary" @click="randomize">Randomize Data</button>
</div>
```

```js
let dynamicData = $signal([
  { category: 'A', value: 42 },
  { category: 'B', value: 68 },
  { category: 'C', value: 35 },
  { category: 'D', value: 91 },
  { category: 'E', value: 55 },
  { category: 'F', value: 73 },
]);

function randomize() {
  dynamicData = dynamicData.map(d => ({ ...d, value: Math.floor(Math.random() * 100) + 10 }));
}
```

**Theme & Dark Mode** — Charts automatically re-render when theme or color scheme changes. Try switching in the settings panel.

```html
<div class="demo-area">
  <pdx-chart type="area" :data="lineData" :x-field="'month'" :y-field="'revenue,profit'" :series-names="'Revenue,Profit'" smooth height="280px" title="Adapts to theme automatically"></pdx-chart>
</div>
```

```js
import { lineData } from './state.pdx';
```

**Gauge** — KPI gauge with animated arc, tick marks, and value label.

```html
<div class="demo-row">
  <div class="demo-labeled">
    <div class="demo-area">
      <pdx-chart type="gauge" title="CPU Usage" :value="72" :max="100" format="{value}%" height="240px" :legend="false"></pdx-chart>
    </div>
  </div>
  <div class="demo-labeled">
    <div class="demo-area">
      <pdx-chart type="gauge" title="Revenue" :value="24500" :max="50000" format="{value}" height="240px" :legend="false"></pdx-chart>
    </div>
  </div>
  <div class="demo-labeled">
    <div class="demo-area">
      <pdx-chart type="gauge" title="Score" :value="8.5" :min="0" :max="10" height="240px" :legend="false"></pdx-chart>
    </div>
  </div>
</div>
```

**Radar Chart** — Multi-dimensional comparison. Values auto-normalized. Click legend to toggle.

```html
<div class="demo-area">
  <pdx-chart type="radar" :data="radarData" :x-field="'skill'" :y-field="'alice,bob'" :series-names="'Alice,Bob'" height="360px"></pdx-chart>
</div>
```

```js
const radarData = [
  { skill: 'Speed', alice: 85, bob: 70 },
  { skill: 'Strength', alice: 60, bob: 90 },
  { skill: 'Defense', alice: 75, bob: 65 },
  { skill: 'Magic', alice: 95, bob: 40 },
  { skill: 'Stamina', alice: 70, bob: 80 },
  { skill: 'Luck', alice: 55, bob: 75 },
];
```

**Candlestick (OHLC)** — Financial chart. Green = bullish (close > open), red/yellow = bearish.

```html
<div class="demo-area">
  <pdx-chart type="candlestick" :data="candleData" :x-field="'date'" height="320px" :legend="false"></pdx-chart>
</div>
```

```js
const candleData = [
  { date: 'Mon', open: 120, high: 135, low: 118, close: 130 },
  { date: 'Tue', open: 130, high: 140, low: 125, close: 128 },
  { date: 'Wed', open: 128, high: 145, low: 126, close: 142 },
  { date: 'Thu', open: 142, high: 150, low: 138, close: 145 },
  { date: 'Fri', open: 145, high: 148, low: 130, close: 132 },
  { date: 'Sat', open: 132, high: 138, low: 128, close: 136 },
  { date: 'Sun', open: 136, high: 155, low: 134, close: 152 },
];
```

**Heatmap** — Grid-based intensity. Values mapped to color gradient (light → primary).

```html
<div class="demo-area">
  <pdx-chart type="heatmap" :data="heatmapData" :x-field="'hour'" :y-field="'day'" height="280px" :legend="false"></pdx-chart>
</div>
```

```js
const heatmapData = buildHeatmap();

function buildHeatmap() {
  const dList = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hList = ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm'];
  const out = [];
  for (let di = 0; di < dList.length; di++) {
    for (let hi = 0; hi < hList.length; hi++) {
      out.push({ hour: hList[hi], day: dList[di], visits: Math.floor(Math.random() * 100) });
    }
  }
  return out;
}
```

**Funnel** — Conversion pipeline. Shows values and percentages relative to first stage.

```html
<div class="demo-area">
  <pdx-chart type="funnel" :data="funnelData" :x-field="'stage'" :y-field="'users'" :legend="false" height="300px"></pdx-chart>
</div>
```

```js
const funnelData = [
  { stage: 'Visitors', users: 10000 },
  { stage: 'Sign-ups', users: 4200 },
  { stage: 'Trials', users: 2100 },
  { stage: 'Paid', users: 890 },
  { stage: 'Enterprise', users: 320 },
];
```

**Sankey** — Flows between stages. Each row is a link: `source`, `target`, `value` (or the fields `source-field`, `target-field`, `value-field` name). Hover a node or a link to see its flow; click a node to select it.

```html
<div class="demo-area">
  <pdx-chart type="sankey" :data="budget" title="Monthly budget" selectable="single" height="320px"></pdx-chart>
</div>
```

```js
const budget = [
  { source: 'Salary', target: 'Budget', value: 4200 },
  { source: 'Freelance', target: 'Budget', value: 900 },
  { source: 'Budget', target: 'Housing', value: 1600 },
  { source: 'Budget', target: 'Living', value: 1500 },
  { source: 'Budget', target: 'Savings', value: 2000 },
  { source: 'Living', target: 'Groceries', value: 800 },
  { source: 'Living', target: 'Transport', value: 400 },
  { source: 'Living', target: 'Leisure', value: 300 },
  { source: 'Savings', target: 'Pension', value: 900 },
  { source: 'Savings', target: 'Emergency fund', value: 1100 },
];
```

**Bullet** — A measure against its target over qualitative ranges: the compact form of a KPI. Each row is one bullet — `x-field` its label, `y-field` its measure, `target-field` its target line and `ranges-field` its bands. Bullets share one scale; these measures are in different units, so `independent-scales` gives each its own maximum. Hover a bullet for the band its measure is in.

```html
<div class="demo-area">
  <pdx-chart type="bullet" :data="kpis" x-field="kpi" y-field="actual" ranges-field="bands" independent-scales title="Quarter, against plan" height="220px"></pdx-chart>
</div>

<p class="pdx-txt-small pdx-ink-muted"><code>orientation="vertical"</code> draws columns.</p>
<div class="demo-area">
  <pdx-chart type="bullet" :data="kpis" x-field="kpi" y-field="actual" ranges-field="bands" orientation="vertical" independent-scales height="280px"></pdx-chart>
</div>
```

```js
const kpis = [
  { kpi: 'Revenue (k€)', actual: 270, target: 250, bands: [150, 225, 300] },
  { kpi: 'Margin (%)', actual: 22, target: 26, bands: [20, 25, 30] },
  { kpi: 'New customers', actual: 1550, target: 2100, bands: [1400, 2000, 2500] },
  { kpi: 'Satisfaction', actual: 4.1, target: 4.5, bands: [3.5, 4.25, 5] },
];
```

**Treemap** — Part-to-whole over a hierarchy. Rows nest by `children` (or the `children-field`); a leaf's value is its `value`, a parent's the sum of its children. `depth` levels are drawn nested. Click a region — or focus the chart, an arrow, Enter — to zoom into it; the path above the plot goes back.

```html
<div class="demo-area">
  <pdx-chart type="treemap" :data="sales" title="Sales by region (k€)" height="340px" @pdx-drill="e => path = e.detail.path"></pdx-chart>
  <p class="pdx-txt-small pdx-ink-muted">Shown: <strong>{{ path.length ? path.join(' › ') : 'all regions' }}</strong></p>
</div>
```

```js
let path = $signal<string[]>([]);
const sales = [
  { name: 'Europe', children: [
    { name: 'Italy', children: [{ name: 'Milan', value: 120 }, { name: 'Rome', value: 95 }, { name: 'Turin', value: 40 }] },
    { name: 'Germany', children: [{ name: 'Berlin', value: 110 }, { name: 'Munich', value: 90 }] },
    { name: 'France', children: [{ name: 'Paris', value: 130 }, { name: 'Lyon', value: 35 }] },
    { name: 'Spain', value: 70 },
  ] },
  { name: 'Americas', children: [
    { name: 'United States', children: [{ name: 'New York', value: 160 }, { name: 'Chicago', value: 75 }, { name: 'Austin', value: 50 }] },
    { name: 'Brazil', value: 60 },
    { name: 'Canada', value: 55 },
  ] },
  { name: 'Asia', children: [
    { name: 'Japan', value: 140 },
    { name: 'India', value: 85 },
    { name: 'Singapore', value: 45 },
  ] },
];
```

**Sparkline** — Inline mini chart for tables, cards, KPIs. Standalone `<pdx-sparkline>` component.

```html
<div class="demo-area">
  <div class="spark-grid">
    <div class="spark-item">
      <span class="pdx-txt-small">Revenue trend</span>
      <pdx-sparkline data="42,51,48,62,59,71,68,74,65,78,82,91" type="area" width="160px" height="36px"></pdx-sparkline>
    </div>
    <div class="spark-item">
      <span class="pdx-txt-small">Orders</span>
      <pdx-sparkline data="12,18,15,24,21,32,29,35,28,38,41,48" type="line" width="160px" height="36px"></pdx-sparkline>
    </div>
    <div class="spark-item">
      <span class="pdx-txt-small">Daily visits</span>
      <pdx-sparkline data="80,65,90,70,85,60,95,75,88" type="bar" width="160px" height="36px"></pdx-sparkline>
    </div>
  </div>
</div>
```

**Line Chart** — Basic line chart with tooltip and legend. Hover for crosshair + values.

```html
<div class="demo-area">
  <pdx-chart type="line" :data="lineData" :x-field="'month'" :y-field="'revenue,profit'" :series-names="'Revenue,Profit'" title="Monthly Performance" height="320px"></pdx-chart>
</div>
```

```js
import { lineData } from './state.pdx';
```

**Area Chart (Smooth)** — Smooth area fill with gradient. Set `smooth` prop.

```html
<div class="demo-area">
  <pdx-chart type="area" :data="lineData" :x-field="'month'" :y-field="'revenue'" :series-names="'Revenue'" smooth :legend="false" height="280px"></pdx-chart>
</div>
```

```js
import { lineData } from './state.pdx';
```

**Bar Chart** — Grouped bars with multiple series. Click legend to toggle visibility.

```html
<div class="demo-area">
  <pdx-chart type="bar" :data="barData" :x-field="'quarter'" :y-field="'desktop,mobile,tablet'" :series-names="'Desktop,Mobile,Tablet'" title="Traffic by Device" height="320px"></pdx-chart>
</div>
```

```js
import { barData } from './state.pdx';
```

**Stacked Bar** — Set `stacked` prop to stack series.

```html
<div class="demo-area">
  <pdx-chart type="bar" :data="barData" :x-field="'quarter'" :y-field="'desktop,mobile,tablet'" :series-names="'Desktop,Mobile,Tablet'" stacked height="300px"></pdx-chart>
</div>
```

```js
import { barData } from './state.pdx';
```

**Pie & Doughnut**

```html
<div class="demo-row">
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">type="pie"</span>
    <div class="demo-area">
      <pdx-chart type="pie" :data="pieData" :x-field="'browser'" :y-field="'share'" height="280px" :legend="false"></pdx-chart>
    </div>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-caption pdx-ink-muted">type="doughnut"</span>
    <div class="demo-area">
      <pdx-chart type="doughnut" :data="pieData" :x-field="'browser'" :y-field="'share'" height="280px" :legend="false"></pdx-chart>
    </div>
  </div>
</div>
```

```js
const pieData = [
  { browser: 'Chrome', share: 64 },
  { browser: 'Safari', share: 19 },
  { browser: 'Firefox', share: 4 },
  { browser: 'Edge', share: 5 },
  { browser: 'Other', share: 8 },
];
```

**Series Colours** — Series take the chart palette, `--pdx-chart-1` … `--pdx-chart-8`: colours that mean nothing but "another series", 3:1 or more on the card in both schemes and apart for the common colour-vision deficiencies. A series that does mean something asks for a semantic colour by name.

```html
<div class="palette-pair">
  <div class="demo-area" pdx-scheme="light">
    <pdx-chart type="bar" :data="regionData" :x-field="'quarter'" :y-field="'north,south,east,west,centre,islands,abroad,online'" :series-names="'North,South,East,West,Centre,Islands,Abroad,Online'" title="Light" height="260px"></pdx-chart>
  </div>
  <div class="demo-area" pdx-scheme="dark">
    <pdx-chart type="bar" :data="regionData" :x-field="'quarter'" :y-field="'north,south,east,west,centre,islands,abroad,online'" :series-names="'North,South,East,West,Centre,Islands,Abroad,Online'" title="Dark" height="260px"></pdx-chart>
  </div>
</div>

<h3 class="pdx-txt-subheading">A colour chosen for its meaning</h3>
<div class="demo-area">
  <pdx-chart type="bar" :data="jobData" :x-field="'day'" :series-config="statusSeries" :stacked="true" title="Jobs by status" height="260px"></pdx-chart>
</div>
```

```js
const regionData = [
  { quarter: 'Q1', north: 42, south: 35, east: 28, west: 31, centre: 24, islands: 12, abroad: 18, online: 39 },
  { quarter: 'Q2', north: 48, south: 38, east: 31, west: 29, centre: 27, islands: 14, abroad: 21, online: 44 },
  { quarter: 'Q3', north: 45, south: 41, east: 34, west: 33, centre: 25, islands: 17, abroad: 19, online: 51 },
];

const jobData = [
  { day: 'Mon', done: 120, failed: 4 },
  { day: 'Tue', done: 134, failed: 9 },
  { day: 'Wed', done: 128, failed: 2 },
  { day: 'Thu', done: 141, failed: 6 },
  { day: 'Fri', done: 117, failed: 11 },
];

const statusSeries = JSON.stringify([
  { field: 'done', name: 'Done', type: 'bar', color: 'success' },
  { field: 'failed', name: 'Failed', type: 'bar', color: 'danger' },
]);
```

**Selection** — Click a bar — or reach one with the arrow keys and press Space — to select it; click it again to deselect. With `selectable="multiple"` several stay selected, outlined, and the others fade. The `selection` model filters the orders below; `pdx-point-click` reports every click (and Enter) with the bar's series, index, value and record.

```html
<div class="demo-area">
  <pdx-chart type="bar" :data="regions" x-field="region" y-field="orders" series-names="Orders" title="Orders by region" height="260px" selectable="multiple" ::selection="picked" @pdx-point-click="e => lastClick = e.detail.datum.region + ': ' + e.detail.value"></pdx-chart>
  <p class="pdx-txt-small pdx-ink-muted">Last click: {{ lastClick || 'none yet' }}</p>
  <ul class="order-list">
    @for (shown as order; track order.id) {
      <li><span>#{{ order.id }}</span><span>{{ order.customer }}</span><span class="pdx-ink-muted">{{ order.region }}</span></li>
    }
  </ul>
</div>
```

```js
const regions = [
  { region: 'North', orders: 3 },
  { region: 'South', orders: 2 },
  { region: 'East', orders: 4 },
  { region: 'West', orders: 1 },
];
const orders = [
  { id: 1041, customer: 'Rossi & Figli', region: 'North' },
  { id: 1042, customer: 'Bianchi Srl', region: 'East' },
  { id: 1043, customer: 'Verdi SpA', region: 'South' },
  { id: 1044, customer: 'Neri Logistica', region: 'East' },
  { id: 1045, customer: 'Gallo Foods', region: 'North' },
  { id: 1046, customer: 'Conti Studio', region: 'West' },
  { id: 1047, customer: 'Marino Tech', region: 'East' },
  { id: 1048, customer: 'Greco Design', region: 'South' },
  { id: 1049, customer: 'Bruno Auto', region: 'North' },
  { id: 1050, customer: 'Romano Casa', region: 'East' },
];
let picked = $signal([]);
let lastClick = $signal('');
// The selected bars' regions; none selected shows every order.
const shown = $derived(picked.length ? orders.filter(o => picked.some(p => regions[p.index].region === o.region)) : orders);
```

