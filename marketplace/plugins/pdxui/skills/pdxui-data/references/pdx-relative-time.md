### `<pdx-relative-time>`

Auto-updating “3 days ago”.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `datetime` | `datetime` | string | `''` | The date/time to render relative to now. |
| `locale` | `locale` | string | `''` | Locale of the wording. Empty: the page's language (`lang`), then the browser's. |
| `formatStyle` | `formatstyle` | string | `'long'` | Wording length: 'long', 'short' or 'narrow'. |
| `numeric` | `numeric` | string | `'auto'` | 'always' (1 day ago) or 'auto' (yesterday). |
| `updateInterval` | `updateinterval` | number | `60000` | How often (ms) to refresh the text. |
| `showTooltip` | `showtooltip` | boolean | `true` | Shows the absolute date on hover. |

**Parts:** `[data-part="root"]` — The `<time>`, with the machine-readable `datetime` and the full date as its title.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic (Past)** — Common past time expressions.

```html
<div class="demo-container">
  <div class="demo-stack">
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">5 min ago:</span>
      <pdx-relative-time :datetime="fiveMinAgo"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">2 hours ago:</span>
      <pdx-relative-time :datetime="twoHoursAgo"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Yesterday:</span>
      <pdx-relative-time :datetime="oneDayAgo"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">3 days ago:</span>
      <pdx-relative-time :datetime="threeDaysAgo"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Last month:</span>
      <pdx-relative-time :datetime="oneMonthAgo"></pdx-relative-time>
    </div>
  </div>
</div>
```

```js
const fiveMinAgo = new Date(Date.now() - 5 * 60000).toISOString();
const twoHoursAgo = new Date(Date.now() - 2 * 3600000).toISOString();
const oneDayAgo = new Date(Date.now() - 86400000).toISOString();
const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString();
const oneMonthAgo = new Date(Date.now() - 30 * 86400000).toISOString();
```

**Future** — Upcoming times.

```html
<div class="demo-container">
  <div class="demo-stack">
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">In 5 min:</span>
      <pdx-relative-time :datetime="inFiveMin"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">In 2 hours:</span>
      <pdx-relative-time :datetime="inTwoHours"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Tomorrow:</span>
      <pdx-relative-time :datetime="inOneDay"></pdx-relative-time>
    </div>
  </div>
</div>
```

```js
const inFiveMin = new Date(Date.now() + 5 * 60000).toISOString();
const inTwoHours = new Date(Date.now() + 2 * 3600000).toISOString();
const inOneDay = new Date(Date.now() + 86400000).toISOString();
```

**Styles** — Intl.RelativeTimeFormat style: long, short, narrow.

```html
<div class="demo-container">
  <div class="demo-stack">
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Long:</span>
      <pdx-relative-time :datetime="twoHoursAgo" format-style="long"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Short:</span>
      <pdx-relative-time :datetime="twoHoursAgo" format-style="short"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Narrow:</span>
      <pdx-relative-time :datetime="twoHoursAgo" format-style="narrow"></pdx-relative-time>
    </div>
  </div>
</div>
```

```js
const twoHoursAgo = new Date(Date.now() - 2 * 3600000).toISOString();
```

**Auto-Update** — Updates every 10 seconds. Watch the text change over time.

```html
<div class="demo-container">
  <div class="demo-row-labeled">
    <span class="pdx-txt-small pdx-ink-muted label-col">Just now:</span>
    <pdx-relative-time :datetime="justNow" :update-interval="10000"></pdx-relative-time>
  </div>
</div>
```

```js
const justNow = new Date().toISOString();
```

**Locales** — Same date rendered in different locales.

```html
<div class="demo-container">
  <div class="demo-stack">
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">English:</span>
      <pdx-relative-time :datetime="twoHoursAgo" locale="en"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Italiano:</span>
      <pdx-relative-time :datetime="twoHoursAgo" locale="it"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Deutsch:</span>
      <pdx-relative-time :datetime="twoHoursAgo" locale="de"></pdx-relative-time>
    </div>
    <div class="demo-row-labeled">
      <span class="pdx-txt-small pdx-ink-muted label-col">Japanese:</span>
      <pdx-relative-time :datetime="twoHoursAgo" locale="ja"></pdx-relative-time>
    </div>
  </div>
</div>
```

```js
const twoHoursAgo = new Date(Date.now() - 2 * 3600000).toISOString();
```

**Tooltip** — Hover over the text to see the full absolute date in a tooltip (enabled by default).

```html
<div class="demo-container">
  <div class="demo-row-labeled">
    <span class="pdx-txt-small pdx-ink-muted label-col">Hover me:</span>
    <pdx-relative-time :datetime="threeDaysAgo" show-tooltip></pdx-relative-time>
  </div>
</div>
```

```js
const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString();
```

