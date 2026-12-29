### `<pdx-statistic>`

A big number with label and trend.

Use `compareMetric({ value, previous, target })` from core to calculate direction, fractional change and distance to goal. A zero baseline yields a null relative change. For latency or costs pass `better: 'lower'` and disable automatic trend colors. Describe the improvement with text.

A missing reading and zero have different meanings. Keep the period visible, replace missing data with a status message and omit its trend, sparkline and progress. For a real zero keep all three. Give progress a target label in the same currency as the value and give the sparkline a localized summary. Update a single live status when the report changes.

For schema-based loading use the same visible fields for content and placeholders. Reserve the layout and place the decorative shapes under `@loading` with `@await (ready) { minMs: 150 }` so cache hits skip them. Set aria-busy on the region and keep the controls outside the placeholders.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `title` | `title` | string | `''` | Label text above the value |
| `value` | `value` | string | `'0'` | Main display value |
| `prefix` | `prefix` | string | `''` | Text/symbol before value (e.g. '$') |
| `suffix` | `suffix` | string | `''` | Text/symbol after value (e.g. '%') |
| `icon` | `icon` | string | `''` | Icon name (left of title) |
| `trend` | `trend` | string | `''` | Trend direction: 'up' \| 'down' \| 'flat' \| '' |
| `trendValue` | `trendvalue` | string | `''` | Trend text e.g. '+12.5%' |
| `trendColor` | `trendcolor` | boolean | `true` | Auto-color trend (green up, red down) |
| `loading` | `loading` | boolean | `false` | Show skeleton placeholder |
| `precision` | `precision` | number | `-1` | Decimal places for formatting (-1 = no format, unless `currency` is set) |
| `currency` | `currency` | string | `''` | An ISO 4217 code: the value is formatted as that currency, its symbol where the locale puts it. |
| `locale` | `locale` | string | `''` | The locale the value is formatted in; empty is the app's, then the page's `lang`, then the browser's. |
| `groupSeparator` | `groupseparator` | string | `''` | Deprecated: the locale's grouping is used. Set, it replaces the locale's thousands separator; it goes in the next release. |
| `compareValue` | `comparevalue` | string | `''` | Comparison/previous value (shown muted below main value) |
| `compareLabel` | `comparelabel` | string | `''` | Compare label (e.g. "vs last month") |
| `description` | `description` | string | `''` | Description text below value |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |

**States:** `:state(loading)` — `loading` is set: skeletons in place of the value, and the host `aria-busy`.

**Parts:** `[data-part="icon"]` — The icon beside the title.; `[data-part="title"]` — The label above the value.; `[data-part="value"]` — The number, between its prefix and suffix.; `[data-part="trend"]` — The trend line: its arrow and text.; `[data-part="description"]` — The description below the value.; `[data-part="compare"]` — The comparison with a previous value.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple value + title combinations.

```html
<div class="demo-row">
  <pdx-statistic title="Revenue" prefix="$" value="12345" :precision="0" group-separator=","></pdx-statistic>
  <pdx-statistic title="Active Users" value="8,234"></pdx-statistic>
  <pdx-statistic title="Orders" value="1,234"></pdx-statistic>
</div>
```

**With Trend** — Trend arrows with auto-colored direction indicators.

```html
<div class="demo-row">
  <pdx-statistic title="Revenue" prefix="$" value="48,250" trend="up" trend-value="+12.5%"></pdx-statistic>
  <pdx-statistic title="Bounce Rate" value="24.8" suffix="%" trend="down" trend-value="-3.2%"></pdx-statistic>
  <pdx-statistic title="Conversion" value="3.6" suffix="%" trend="flat" trend-value="0.0%"></pdx-statistic>
</div>
```

**With Icons** — Icons provide visual context for each metric.

```html
<div class="demo-row top">
  <pdx-statistic icon="users" title="Total Users" value="15,420" trend="up" trend-value="+5.3%"></pdx-statistic>
  <pdx-statistic icon="dollar-sign" title="Avg. Order" prefix="$" value="67.50"></pdx-statistic>
  <pdx-statistic icon="shopping-cart" title="Cart Items" value="3,891" trend="down" trend-value="-1.8%"></pdx-statistic>
</div>
```

**Sizes** — Three size variants: sm, md (default), lg.

```html
<div class="demo-row demo-row-align">
  <div class="size-card">
    <span class="pdx-txt-small pdx-ink-muted">sm</span>
    <pdx-statistic title="Views" value="1,024" size="sm"></pdx-statistic>
  </div>
  <div class="size-card">
    <span class="pdx-txt-small pdx-ink-muted">md</span>
    <pdx-statistic title="Views" value="1,024" size="md"></pdx-statistic>
  </div>
  <div class="size-card">
    <span class="pdx-txt-small pdx-ink-muted">lg</span>
    <pdx-statistic title="Views" value="1,024" size="lg"></pdx-statistic>
  </div>
</div>
```

**Loading** — Keep the last result for short requests. After 150 ms, show a placeholder for each visible column.

```html
<div class="demo-row">
  <pdx-button size="sm" :disabled="busy" @click="refresh(0)">Cached result</pdx-button>
  <pdx-button size="sm" :disabled="busy" @click="refresh(1800)">Slow request</pdx-button>
  <pdx-button size="sm" @click="showOrders = !showOrders">{{ showOrders ? 'Hide orders' : 'Show orders' }}</pdx-button>
</div>
<div class="metrics" data-pdx-busy="own" :aria-busy="busy ? 'true' : 'false'">
  @for (visible as column; track column.title) {
    <pdx-statistic :title="column.title" :value="column.value" :loading="pending" :precision="0"></pdx-statistic>
  }
</div>
```

```js
import { onDestroy } from '@pdxui/core';

const columns = [
  { title: 'Visits', value: '8250' },
  { title: 'Orders', value: '427' },
  { title: 'Returns', value: '12' },
];
let showOrders = $signal(true);
const visible = $derived(columns.filter(column => showOrders || column.title !== 'Orders'));
let busy = $signal(false);
let pending = $signal(false);
let delay: ReturnType<typeof setTimeout>;
let response: ReturnType<typeof setTimeout>;

function refresh(ms: number) {
  if (busy) return;
  busy = true;
  delay = setTimeout(() => { pending = true; }, 150);
  // Simulated response. In an app release the busy state in the request's finally block.
  response = setTimeout(() => {
    clearTimeout(delay);
    pending = false;
    busy = false;
  }, ms);
}

onDestroy(() => {
  clearTimeout(delay);
  clearTimeout(response);
});
```

**Formatted Values** — Automatic number formatting with precision and group separator.

```html
<div class="demo-row">
  <pdx-statistic title="Balance" prefix="$" value="1234567.89" :precision="2" group-separator=","></pdx-statistic>
  <pdx-statistic title="Percentage" value="87.456" suffix="%" :precision="1"></pdx-statistic>
  <pdx-statistic title="Score" value="9876" :precision="0" group-separator="."></pdx-statistic>
</div>
```

**Dashboard Grid** — Statistics in a real dashboard context with card borders.

```html
<div class="dashboard-grid">
  <div class="dashboard-card">
    <pdx-statistic icon="dollar-sign" title="Total Revenue" prefix="$" value="284500" :precision="0" group-separator="," trend="up" trend-value="+18.2%"></pdx-statistic>
  </div>
  <div class="dashboard-card">
    <pdx-statistic icon="users" title="New Customers" value="1,429" trend="up" trend-value="+7.4%"></pdx-statistic>
  </div>
  <div class="dashboard-card">
    <pdx-statistic icon="shopping-cart" title="Orders" value="3,672" trend="down" trend-value="-2.1%"></pdx-statistic>
  </div>
  <div class="dashboard-card">
    <pdx-statistic icon="activity" title="Avg. Session" value="4.8" suffix="min" trend="flat" trend-value="+0.1%"></pdx-statistic>
  </div>
</div>
```

**With Description** — Extra context below the value.

```html
<div class="demo-row">
  <pdx-statistic title="MRR" prefix="$" value="48250" :precision="0" group-separator="," trend="up" trend-value="+12.5%" description="Monthly Recurring Revenue"></pdx-statistic>
  <pdx-statistic title="Churn Rate" value="2.4" suffix="%" trend="down" trend-value="-0.8%" description="30-day rolling average"></pdx-statistic>
</div>
```

**With Comparison** — Adjust June revenue to compare it with May and the goal. Try a missing report and a real zero.

```html
<div class="tools">
  <pdx-button size="sm" @click="german = !german">{{ german ? 'English' : 'Deutsch' }}</pdx-button>
  <pdx-segmented label="June report" size="sm" :options="options" ::value="sample"></pdx-segmented>
</div>
@if (sample === 'reported') {
  <pdx-slider :label="german ? 'Umsatz im Juni' : 'June revenue'"
    :max="105000" :step="500" ::value="reading" :valueText="format.money" show-label></pdx-slider>
}
<div class="metric" :lang="locale">
  <p role="status" class="pdx-txt-small">{{ summary }}</p>
  @if (amount !== null) {
    <div class="metric-content">
      <pdx-statistic :title="german ? 'Umsatz' : 'Revenue'" :locale="locale"
        :value="String(amount)" currency="EUR" :precision="0" :trend="metric.trend"
        :trend-value="trend" :compare-value="String(previous)" :compare-label="german ? 'Vormonat' : 'Last month'"></pdx-statistic>
      <div class="history">
        <pdx-sparkline :data="'58000,64000,60000,71000,' + previous + ',' + amount" type="area"
          width="100%" height="40px" :label="period"></pdx-sparkline>
        <span>{{ goalLabel }}</span>
        <progress :value="Math.min(target, amount)" :max="target" :aria-label="goalLabel"></progress>
      </div>
    </div>
  }
</div>
```

```js
import { compareMetric, createFormatter } from '@pdxui/core';
const options = [
  { value: 'reported', label: 'Reported' }, { value: 'zero', label: 'Zero' }, { value: 'missing', label: 'Missing' },
];
let sample = $signal('reported');
let german = $signal(false);
let reading = $signal(82500);
const previous = 75000;
const target = 90000;
const amount = $derived(sample === 'missing' ? null : sample === 'zero' ? 0 : reading);
const metric = $derived(compareMetric({ value: amount, previous, target }));
const locale = $derived(german ? 'de-DE' : 'en-US');
function labels(name: string) {
  const local = createFormatter(name);
  return {
    money: (n: number) => local.number(n, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }),
    percent: (n: number) => local.number(n, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }),
  };
}
const format = $derived(labels(locale));
const goalLabel = $derived((german ? 'Ziel ' : 'Goal ') + format.money(target));
const trend = $derived(metric.relative === null ? '' : format.percent(metric.relative));
const period = $derived((german ? 'Sechs Monate von ' : 'Six months from ') +
  format.money(58000) + (german ? ' bis ' : ' to ') + format.money(amount ?? 0));
const goalStatus = $derived(metric.reached ? (german ? 'Ziel erreicht' : 'Goal met')
  : format.money(metric.remaining ?? 0) + (german ? ' bis zum Ziel' : ' to goal'));
const summary = $derived(amount === null
  ? (german ? 'Kein Wert für Juni' : 'No reading for June')
  : (german ? 'Juni · ' : 'June · ') + format.money(amount) + ' · ' + trend +
    (german ? ' gegenüber Mai · ' : ' vs May · ') + goalStatus);
```

**No Trend Color** — Disable automatic trend coloring with `:trend-color="false"`.

```html
<div class="demo-row">
  <pdx-statistic title="Revenue" prefix="$" value="48,250" trend="up" trend-value="+12.5%" :trend-color="false"></pdx-statistic>
  <pdx-statistic title="Churn" value="2.4" suffix="%" trend="down" trend-value="-0.8%" :trend-color="false"></pdx-statistic>
</div>
```

