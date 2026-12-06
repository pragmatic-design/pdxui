### `<pdx-meter>`

A level within a known range, coloured by how it reads; parts of a whole with a legend.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | number | `0` | The level. |
| `min` | `min` | number | `0` | The bottom of the range. |
| `max` | `max` | number | `100` | The top of the range. |
| `low` | `low` | number \| null | `null` | Where the low third ends; with `high` and `optimum`, how the value reads (HTML `<meter>`). |
| `high` | `high` | number \| null | `null` | Where the high third starts. |
| `optimum` | `optimum` | number \| null | `null` | The best value: the third that holds it is good, the far one poor. |
| `label` | `label` | string | `''` | The visible name of the meter. |
| `valueText` | `valuetext` | string | `''` | The value in words for assistive technology ("1.2 GB of 5 GB"); empty, the formatted number. |
| `showValue` | `showvalue` | boolean | `false` | Show the value beside the label: `value-text`, else the formatted number. |
| `segments` | — | MeterSegment[] | `[]` | Several parts of one whole, each `{ value, label, color? }`; drawn instead of one fill, with a legend. |
| `locale` | `locale` | string | `''` | The locale the value is formatted in; empty is the app's, then the page's `lang`, then the browser's. |
| `ariaLabel` | `arialabel` | string | `''` | The accessible name when there is no `label`. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |

**Renders:** roles `meter`

**Parts:** `[data-part="root"]` — The whole meter: header, track and legend.; `[data-part="label"]` — The `label`, which names the meter.; `[data-part="value"]` — The formatted value, with `show-value`.; `[data-part="track"]` — The element with `role="meter"`.; `[data-part="fill"]` — The fill, with `data-region` success, warning, danger or default.; `[data-part="segment"]` — One part of the whole, with `segments`.; `[data-part="legend"]` — The segments' legend.

**Shapes:** `MeterSegment { value: number; label: string; color?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A level, and how it reads** — A meter is a measurement within a known range, not a task in progress: a screen reader says «meter», where `pdx-progress` says «progress bar». With `low`, `high` and `optimum` the fill tells good from poor, as the HTML `<meter>` does. Move the slider.

```html
<div class="demo-stack">
  <pdx-meter label="Disk used" :value="disk" max="512" :value-text="disk + ' GB of 512 GB'" show-value></pdx-meter>
  <pdx-meter label="Battery" :value="Number(battery)" low="20" high="60" optimum="100" show-value></pdx-meter>
  <pdx-meter label="Response time (ms)" :value="latency" max="1000" low="200" high="600" optimum="0" show-value size="lg"></pdx-meter>
  <label class="pdx-txt-small">Battery <input type="range" min="0" max="100" ::value="battery" /></label>
</div>
```

```js
let disk = $signal(318);
let battery = $signal(45);
let latency = $signal(420);
```

**Parts of one whole** — `segments` draws several parts of one total, with a legend: one meter whose value is their sum, and whose spoken value names each part.

```html
<div class="demo-stack">
  <pdx-meter label="Storage (GB)" max="512" :segments="storage" show-value></pdx-meter>
</div>
```

```js
const storage = [
  { value: 180, label: 'Apps' },
  { value: 96, label: 'Photos' },
  { value: 42, label: 'Mail' },
];
```

