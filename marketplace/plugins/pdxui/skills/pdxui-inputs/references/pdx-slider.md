### `<pdx-slider>`

Pick a number by dragging.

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
<pdx-slider value="50" step="10" marks="step" showLabel>
</pdx-slider>

<!-- Range mode -->
<pdx-slider value="20,80" range minGap="10">
</pdx-slider>
```

**Vertical, and the value beside it** — `orientation="vertical"` stands the track up: ↑ raises the value. The readout beside each slider is the page's own, bound to `value-change`, for when the value matters more than a tooltip.

```html
<pdx-slider orientation="vertical" :value="bass" label="Bass"
  @value-change="e => bass = e.detail.value"></pdx-slider>
<span>Bass {{ bass }}</span>
```

**Labelled marks** — A mark is a value, or `value:label`: the label sits under its tick, or beside it on a vertical slider. A bare value keeps a tick with no label. Change `marks`, `min` or `max` and the marks follow.

```html
<pdx-slider label="Priority" value="2" min="1" max="4"
  marks="1:Low,2:Normal,3:High,4:Urgent"></pdx-slider>
<pdx-slider orientation="vertical" label="Level"
  marks="0:Empty,50:Half,100:Full"></pdx-slider>
```

