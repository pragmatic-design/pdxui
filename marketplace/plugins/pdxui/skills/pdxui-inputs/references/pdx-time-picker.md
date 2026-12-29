### `<pdx-time-picker>`

Set hours and minutes.

**It is a field** the height of the text inputs at each `size`, so it lines up with them in a form row:
the segments, then a clock button that opens a popup with an arrow above and below each segment
(Alt+Down does the same from a segment, Escape closes it). `inline` draws the arrows beside the segments
instead, always shown, in a taller box — how `pdx-date-picker` shows its time in the calendar panel.

**The value** is `HH:mm` (`HH:mm:ss` with `show-seconds`) on the 24-hour clock, whatever the display
format. It is on the element after every change — `el.value` equals `value-change`'s `detail.value` — so a
form can bind it like any other input.

**`''` means empty**, as in the native `<input type="time">`: every segment shows `--`, a screen reader
hears the `time-picker.empty` string instead of a number, and `el.value` is `''`. The first arrow press,
typed digit or wheel step on a segment starts from `min` (if set) or 00:00. `el.clear()` returns to
empty and emits `value-change {value: ''}`. There is no `placeholder` prop: `--` is the empty display.

Typing fills a segment: two digits (or one that cannot start a larger number, like `3` for the hour)
move to the next segment.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `format` | `format` | string | `'auto'` | Time format, e.g. '12h' or '24h'. |
| `showSeconds` | `showseconds` | boolean | `false` | Includes a seconds field. |
| `step` | `step` | number | `1` | Increment step. |
| `min` | `min` | string | `''` | Minimum allowed value. |
| `max` | `max` | string | `''` | Maximum allowed value. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `locale` | `locale` | string | `''` | Locale for the 12h/24h default. Empty: the page's language (`lang`), then the browser's. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `inline` | `inline` | boolean | `false` | The arrows above and below the segments, always shown, in a box taller than a text input — as pdx-date-picker draws its time. Without it, a field with the arrows in a popup (#1517). |
| `dial` | — | typeof analogDial \| null | `null` | Pass the analogDial helper to select hours and minutes on a clock face. Ignored when inline. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the fields' size. |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `show()` | Open the field's popup; inline or disabled, there is none to open. |
| `close()` | Close the field's popup. |
| `toggle()` | Open the field's popup when closed, close it when open. |

**Events:** `open-change` → `detail: { value: boolean }` — The field's popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-blur` — Fired when a segment loses the focus.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `dialog` · `group` · `spinbutton`

**States:** `:state(open)` — The field's popup is open.; `:state(disabled)` — `disabled` is set.

**Parts:** `[data-part="root"]` — The frame, a `role="group"` that holds the segments.; `[data-part="segment"]` — A segment, a `role="spinbutton"`: the hour, the minute, the second or AM/PM.; `[data-part="arrow"]` — An arrow above or below a segment, or its readout in the popup, which steps it.; `[data-part="separator"]` — The `:` between two segments.; `[data-part="toggle"]` — The field's clock button, which opens the popup.; `[data-part="popup"]` — The field's popup: an arrow above and below each segment's readout.

**Tokens:** `--pdx-time-picker-segment-bg-focus`; `--pdx-time-picker-segment-color-focus`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Bound to a signal: the arrows, the wheel and typed digits all write its model, which emits `value-change` with the new value. An empty picker shows `--`, the way the native time input does — not midnight.

```html
<div class="demo-row">
  <pdx-time-picker :value="meeting" format="24h" aria-label="Meeting time" @value-change="e => meeting = e.detail.value"></pdx-time-picker>
  <span class="pdx-txt-small pdx-ink-muted">value: <code class="live-value">{{ meeting || '(empty)' }}</code></span>
</div>
<div class="demo-row">
  <pdx-time-picker format="24h" aria-label="Unset time"></pdx-time-picker>
  <span class="pdx-txt-small pdx-ink-muted">No value yet</span>
</div>
```

```js
let meeting = $signal('09:30');
```

**Analog time picker** — Open the clock, then tap or drag to an hour and a minute. Tap Back, press Backspace or choose a field above the dial to revise the time. Apply saves the appointment. Escape discards the draft.

```html
<div class="demo-grid">
  <pdx-form-field label="24-hour clock" hint="Outer ring 1–12 · Inner ring 13–23 and midnight">
    <pdx-time-picker ::value="time" format="24h" :dial="analogDial" :step="5" aria-label="Appointment"></pdx-time-picker>
  </pdx-form-field>
  <pdx-form-field label="12-hour clock" hint="The same appointment with AM and PM">
    <pdx-time-picker ::value="time" format="12h" :dial="analogDial" :step="5" aria-label="Appointment with period"></pdx-time-picker>
  </pdx-form-field>
</div>
<div class="demo-row">
  <output>{{ time || 'No appointment' }}</output>
  @if (time) {
    <pdx-button variant="ghost" @click="time = ''">Clear appointment</pdx-button>
  }
</div>
```

```js
import { analogDial } from '@pdxui/ui/time-picker/dial';

let time = $signal('14:45');
```

**12-hour and 24-hour clock** — `format="auto"` (the default) follows the locale — the page's `lang`, then the browser's. `12h` adds an AM/PM segment; the value stays on the 24-hour clock.

```html
<div class="demo-grid">
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">24h</span>
    <pdx-time-picker value="14:45" format="24h" aria-label="24-hour"></pdx-time-picker>
  </div>
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">12h</span>
    <pdx-time-picker value="14:45" format="12h" aria-label="12-hour"></pdx-time-picker>
  </div>
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">auto, locale en-US</span>
    <pdx-time-picker value="14:45" locale="en-US" aria-label="Auto, en-US"></pdx-time-picker>
  </div>
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">auto, locale it-IT</span>
    <pdx-time-picker value="14:45" locale="it-IT" aria-label="Auto, it-IT"></pdx-time-picker>
  </div>
</div>
```

**Seconds and step** — `showSeconds` adds a seconds segment. `step` is how far one arrow press moves the minutes (and seconds): `15` gives quarter hours.

```html
<div class="demo-grid">
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">show-seconds</span>
    <pdx-time-picker value="08:15:30" format="24h" show-seconds aria-label="With seconds"></pdx-time-picker>
  </div>
  <div class="demo-stack">
    <span class="pdx-txt-small pdx-weight-semibold">step 15 — press ↑ on the minutes</span>
    <pdx-time-picker :value="quarter" format="24h" step="15" aria-label="Quarter hours" @value-change="e => quarter = e.detail.value"></pdx-time-picker>
    <span class="pdx-txt-small pdx-ink-muted">value: <code>{{ quarter }}</code></span>
  </div>
</div>
```

```js
let quarter = $signal('10:00');
```

**Min and max** — Office hours, 09:00 to 18:00: arrows, the wheel and typed digits are all pulled back inside the range. An empty picker starts from `min` on the first arrow press.

```html
<div class="demo-row">
  <pdx-time-picker :value="office" format="24h" min="09:00" max="18:00" step="30" aria-label="Office hours" @value-change="e => office = e.detail.value"></pdx-time-picker>
  <span class="pdx-txt-small pdx-ink-muted">value: <code>{{ office || '(empty)' }}</code> · range 09:00–18:00</span>
</div>
```

```js
let office = $signal('');
```

**Sizes** — At each size the field is the height of a text input of that size, so the two share a row.

```html
<div class="demo-stack">
  <div class="demo-row">
    <pdx-input size="sm" placeholder="Where" aria-label="Where, small"></pdx-input>
    <pdx-time-picker value="10:00" format="24h" size="sm" aria-label="Small"></pdx-time-picker>
  </div>
  <div class="demo-row">
    <pdx-input placeholder="Where" aria-label="Where"></pdx-input>
    <pdx-time-picker value="10:00" format="24h" aria-label="Default"></pdx-time-picker>
  </div>
  <div class="demo-row">
    <pdx-input size="lg" placeholder="Where" aria-label="Where, large"></pdx-input>
    <pdx-time-picker value="10:00" format="24h" size="lg" aria-label="Large"></pdx-time-picker>
  </div>
</div>
```

**Inline** — `inline` draws the arrows above and below each segment, always shown, in a box taller than a text input: for a panel with room for it. `pdx-date-picker` shows its time this way inside the calendar.

```html
<div class="demo-row">
  <pdx-time-picker inline value="09:30" format="24h" aria-label="Inline, 24-hour"></pdx-time-picker>
  <pdx-time-picker inline value="14:45" format="12h" aria-label="Inline, 12-hour"></pdx-time-picker>
</div>
```

**Disabled**

```html
<div class="demo-row">
  <pdx-time-picker value="12:30" format="24h" disabled aria-label="Disabled"></pdx-time-picker>
</div>
```

**Composition — booking a slot** — Inside form fields, with a label and a hint. The end cannot come before the start: its `min` follows the start's value.

```html
<div class="comp-card">
  <div class="form-grid-2">
    <pdx-form-field label="Start" hint="Opening hours 08:00–20:00">
      <pdx-time-picker :value="start" format="24h" min="08:00" max="20:00" step="15" aria-label="Start" @value-change="e => start = e.detail.value"></pdx-time-picker>
    </pdx-form-field>
    <pdx-form-field label="End" hint="After the start">
      <pdx-time-picker :value="end" format="24h" :min="start" max="20:00" step="15" aria-label="End" @value-change="e => end = e.detail.value"></pdx-time-picker>
    </pdx-form-field>
  </div>
  <p class="pdx-txt-small summary">Booked <strong>{{ start }}</strong> – <strong>{{ end }}</strong> · {{ duration() }}</p>
</div>
```

```js
let start = $signal('10:00');
let end = $signal('11:30');

function minutes(v) {
  const [h, m] = (v || '0:0').split(':').map(Number);
  return h * 60 + m;
}

function duration() {
  const d = minutes(end) - minutes(start);
  if (d <= 0) return 'end before start';
  return Math.floor(d / 60) + ' h ' + String(d % 60).padStart(2, '0') + ' min';
}
```

