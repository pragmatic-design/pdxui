### `<pdx-slider>`

Pick a number by dragging.

Use `valueText` to format the visible thumb label and the accessible value together. The callback receives a number for each thumb. Bind the model to numbers and keep currency signs and units in the formatter. Replace the callback when its locale changes.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `min` | `min` | number | `0` | Minimum allowed value. |
| `max` | `max` | number | `100` | Maximum allowed value. |
| `step` | `step` | number | `1` | Increment step. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `label` | `label` | string | `''` | What the slider sets ("Volume"): the thumb's name, and in range mode "{label}, minimum" / "{label}, maximum". Not needed after a pdx-label, which names it. |
| `marks` | `marks` | string | `''` | The marks: "step" for one at every step, or comma-separated entries, each a value or `value:label` ("0:Low,50,100:High"); a label is drawn under its tick. |
| `showLabel` | `showlabel` | boolean | `false` | Show value label on thumb while dragging |
| `valueText` | — | ((value: number) => string) \| null | `null` | Format each thumb's label and accessible value, keeping the numeric model unchanged. |
| `labelAlways` | `labelalways` | boolean | `false` | Always show label (not just on drag) |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `range` | `range` | boolean | `false` | Two thumbs: `value` is `[low, high]`; the `value` attribute may give it as `"low,high"`. |
| `minGap` | `mingap` | number | `0` | Minimum gap between thumbs in range mode |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the track's and thumb's size. |
| `color` | `color` | 'primary' \| 'success' \| 'warning' | `'primary'` | primary (the default), success or warning: the fill's and thumb's colour. |
| `orientation` | `orientation` | 'horizontal' \| 'vertical' | `'horizontal'` | horizontal (the default) or vertical. |
| `value` | `value` | number \| number[] | `0` | The value, or `[low, high]` with `range`. A form submits it; a range as two entries, the low then the high (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |

**Events:** `pdx-change-end` → `detail: { value: number | number[] }` — A drag ended: the value it left, `[low, high]` in range mode.; `value-change` → `detail: { value: number | number[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `slider`

**States:** `:state(disabled)` — `disabled` is set.; `:state(invalid)` — `error` is set; every thumb is aria-invalid.; `:state(dragging)` — A pointer is dragging a thumb.

**Parts:** `[data-part="root"]` — The frame the pointer acts on.; `[data-part="track"]` — The rail.; `[data-part="fill"]` — The coloured portion: from the minimum to the value, or between the thumbs.; `[data-part="thumb"]` — A thumb, `role="slider"`: one, or two in range mode; aria-invalid with `error`.; `[data-part="mark"]` — One of `marks`: its tick.; `[data-part="mark-label"]` — A mark's label, under its tick (beside it when vertical).

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Slider** — Two thumbs for min/max selection. Thumbs can't cross.

```html
<div class="demo-stack">
  <pdx-form-field label="Basic (0-100, step 1)">
    <pdx-slider value="42"></pdx-slider>
  </pdx-form-field>

  <pdx-form-field label="With step=10 and marks" hint="Marks at every step">
    <pdx-slider value="50" step="10" marks="step" showLabel></pdx-slider>
  </pdx-form-field>

  <pdx-form-field label="Custom marks">
    <pdx-slider value="25" marks="0,25,50,75,100" showLabel></pdx-slider>
  </pdx-form-field>

  <pdx-form-field label="Decimal (0-1, step 0.1)">
    <pdx-slider value="0.5" min="0" max="1" step="0.1" showLabel></pdx-slider>
  </pdx-form-field>

  <pdx-form-field label="Disabled">
    <pdx-slider value="60" disabled></pdx-slider>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Range Mode</h3>
<p class="pdx-txt-small pdx-ink-muted">
  Two thumbs for min/max selection. Thumbs can't cross.
</p>
<div class="demo-stack">
  <pdx-form-field label="Price range">
    <pdx-slider value="20,80" range showLabel></pdx-slider>
  </pdx-form-field>

  <pdx-form-field label="With minimum gap (10)">
    <pdx-slider value="30,70" range minGap="10" marks="0,25,50,75,100" showLabel></pdx-slider>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Sizes & Colors</h3>
<div class="demo-stack">
  <pdx-form-field label="Small">
    <pdx-slider value="30" size="sm"></pdx-slider>
  </pdx-form-field>
  <pdx-form-field label="Large">
    <pdx-slider value="70" size="lg"></pdx-slider>
  </pdx-form-field>
  <pdx-form-field label="Success color">
    <pdx-slider value="80" color="success"></pdx-slider>
  </pdx-form-field>
  <pdx-form-field label="Warning color">
    <pdx-slider value="40" color="warning"></pdx-slider>
  </pdx-form-field>
  <pdx-form-field label="Error state">
    <pdx-slider value="15" error></pdx-slider>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Always-visible labels</h3>
<div class="demo-stack">
  <pdx-slider value="42" labelAlways marks="0,50,100" label="Volume"></pdx-slider>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Keyboard</h3>
<div class="shortcut-list">
  <div><kbd>←</kbd> / <kbd>→</kbd> / <kbd>↑</kbd> / <kbd>↓</kbd> Step by <code>step</code></div>
  <div><kbd>Page Up</kbd> / <kbd>Page Down</kbd> Step ×10</div>
  <div><kbd>Home</kbd> / <kbd>End</kbd> Jump to min/max</div>
</div>
```

**Vertical, and the value beside it** — `orientation="vertical"` stands the track up: ↑ raises the value. The readout beside each slider is the page's own, bound to `value-change`, for when the value matters more than a tooltip.

```html
<div class="mixer">
  <div class="channel">
    <pdx-slider orientation="vertical" :value="bass" label="Bass" marks="0,50,100" @value-change="e => bass = e.detail.value"></pdx-slider>
    <span class="pdx-txt-small">Bass <strong>{{ bass }}</strong></span>
  </div>
  <div class="channel">
    <pdx-slider orientation="vertical" :value="treble" label="Treble" marks="0,50,100" @value-change="e => treble = e.detail.value"></pdx-slider>
    <span class="pdx-txt-small">Treble <strong>{{ treble }}</strong></span>
  </div>
</div>

<div class="inline-value">
  <pdx-slider :value="volume" label="Volume" @value-change="e => volume = e.detail.value"></pdx-slider>
  <output class="pdx-txt-small readout" aria-live="off">{{ volume }}%</output>
</div>
```

```js
let bass = $signal(60);
let treble = $signal(35);
let volume = $signal(42);
```

**Labelled marks** — A mark is a value, or `value:label`: the label sits under its tick, or beside it on a vertical slider. A bare value keeps a tick with no label. Change `marks`, `min` or `max` and the marks follow.

```html
<div class="demo-stack marks-demo">
  <pdx-slider label="Priority" value="2" min="1" max="4" marks="1:Low,2:Normal,3:High,4:Urgent"></pdx-slider>
  <pdx-segmented label="Scale" size="sm" ::value="scale" :options="scales"></pdx-segmented>
  <pdx-slider label="Temperature" :value="temp" step="5" :max="maxTemp"
    marks="0:0 °C,25:25 °C,50,75:75 °C,100:100 °C" @value-change="e => temp = e.detail.value"></pdx-slider>
</div>

<div class="vertical-marks">
  <pdx-slider orientation="vertical" label="Level" value="50" marks="0:Empty,50:Half,100:Full"></pdx-slider>
</div>
```

```js
let temp = $signal(25);
let scale = $signal<'100' | '150'>('100');
const scales = [{ value: '100', label: '0–100 °C' }, { value: '150', label: '0–150 °C' }];
const maxTemp = $derived(Number(scale));
```

