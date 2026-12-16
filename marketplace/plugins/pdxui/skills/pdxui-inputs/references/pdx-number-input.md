### `<pdx-number-input>`

Numeric field with steppers and formatting.

**Empty is a value.** Like the native `<input type="number">`, the field can hold no number:

- `value` `null`, `undefined`, `''` or `NaN` shows an empty field with its `placeholder`, and `el.value`
  reads `null`. With no `value` at all it starts empty, even with a `min`: a number nobody entered is
  not shown as data.
- Clearing the text makes it empty and announces `value-change {value: null}`; leaving the field
  (blur or Enter) keeps it empty: it does not snap back to 0 or to `min`.
- `value-change` is live, on every keystroke and step. The commit is the native `change` on the host:
  the browser's after typing, the component's own after a stepper, an arrow key or the wheel. `@change`
  and `::value.lazy` hear it.
- `min` and `max` bound numbers only; empty stays empty. A stepper press or ArrowUp/ArrowDown on an
  empty field steps from 0, and the result is clamped into `min`/`max` (with `min="5"` the first step
  lands on 5; with `min="-10"`, ArrowUp gives 1).
- The form value is `null` when empty, so a `required` rule reports it missing; `0` is a number and
  passes.

Test for empty with `el.value === null`, never with a falsy check: `0` is a value.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `min` | `min` | number | `-Infinity` | Minimum allowed value. |
| `max` | `max` | number | `Infinity` | Maximum allowed value. |
| `step` | `step` | number | `1` | Increment step. |
| `precision` | `precision` | number | `-1` | Decimal places to round/format to (-1 = derive from step). |
| `trimZeros` | `trimzeros` | boolean | `false` | Show only the decimals the value has, up to `precision`: 29.5 at `precision="3"` is "29.5", not "29.500". The value is still rounded to `precision`, and what the field emits does not change. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `controls` | `controls` | 'both' \| 'right' \| 'none' | `'none'` | The stepper buttons: `none`, the default, draws a plain field that formats a number (#1617); `both` puts − on the left and + on the right; `right` stacks them on the right. Without them the arrow keys still step, by the digit before the caret (see `stepMode`). The value sits at the field's end, in tabular figures; with `both` it is centred between the two buttons. |
| `stepMode` | `stepmode` | 'auto' \| 'fixed' \| 'caret' | `'auto'` | What the arrow keys and the wheel step. `fixed`: one `step`. `caret`: the digit before the caret — `12\|3` ↑ is 133, `1.2\|5` ↑ is 1.35 — and the caret stays on that digit. `auto`, the default: `caret` with `controls="none"`, `fixed` with steppers shown. |
| `allowWheel` | `allowwheel` | boolean | `false` | Allow the mouse wheel to change the value when focused. |
| `allowNegative` | `allownegative` | boolean | `false` | Allow negative values (adds a sign toggle). |
| `locale` | `locale` | string | `''` | Locale for formatting and for reading a typed value. Empty: the page's language (`lang`), then the browser's. |
| `currency` | `currency` | string | `''` | ISO currency code for currency formatting (e.g. EUR). |
| `format` | `format` | string | `''` | A number format's name, registered once in `initI18n({ numberFormats })` or `defineFormats()`: its options give the style, the currency and the decimals. `currency` and `precision`, when set, win over the format's. An unknown name is a dev warning (`PDX_UNKNOWN_FORMAT`). |
| `colorBySign` | `colorbysign` | boolean | `false` | Color the number green (positive) / red (negative) |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | number \| null | `null` | The number, or `null` when the field is empty. A form submits it clamped, and resets it (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `selectText()` | Select the whole text, so the next keystroke replaces it. Does not focus first. |

**Events:** `pdx-blur` — The textbox lost focus.; `pdx-focus` — The textbox received focus.; `value-change` → `detail: { value: number | null }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `spinbutton`

**States:** `:state(invalid)` — `error` is set.; `:state(disabled)` — `disabled` is set.; `:state(loading)` — `loading` is set.; `:state(negative)` — With `color-by-sign`, the number is below zero.; `:state(positive)` — With `color-by-sign`, the number is above zero.

**Parts:** `[data-part="root"]` — The group: the field and its stepper buttons.; `[data-part="field"]` — The frame around the text: border, background and the states' colours.; `[data-part="input"]` — The native `<input>` that shows the formatted number.; `[data-part="decrement"]` — The button that steps down.; `[data-part="increment"]` — The button that steps up.; `[data-part="sign"]` — The sign button, with `allow-negative`.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Arrow Up/Down add or remove one `step`; Shift multiplies by 10. Home/End go to min/max when they are set.

```html
<div class="demo-stack">
  <pdx-form-field label="Basic (step=1, 0-100)">
    <pdx-number-input value="42" min="0" max="100"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Decimal (step=0.01)" hint="Arrow Up/Down step 0.01">
    <pdx-number-input value="1234.56" step="0.01" precision="2"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="With Scroll Wheel" hint="Focus and scroll mouse wheel">
    <pdx-number-input value="50" min="0" max="1000" allowWheel></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="trim-zeros (precision=3)" hint="29.5 shows as 29.5, not 29.500 — still rounded to 3 decimals">
    <pdx-number-input value="29.5" step="0.001" precision="3" trim-zeros></pdx-number-input>
  </pdx-form-field>
</div>
```

**Control Styles** — The default is a plain field that formats the number: no buttons, the arrow keys step the digit before the cursor. `controls="both"` or `controls="right"` add the − and + steppers, and the arrows then step by `step`.

```html
<div class="demo-stack">
  <pdx-form-field label="No steppers (default)" hint="Arrow keys step the digit before the cursor">
    <pdx-number-input value="1234"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Both sides">
    <pdx-number-input value="42" min="0" max="100" controls="both"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Stacked right">
    <pdx-number-input value="25" min="0" max="100" controls="right"></pdx-number-input>
  </pdx-form-field>
</div>
```

**Sizes and states** — Five sizes, the height of a text input of each. `disabled` takes it out of the form; `readonly` shows the value and keeps it in the form; `error` marks it. With the steppers shown, at `max` the increase is off, at `min` the decrease: they say where the range ends.

```html
<div class="demo-stack sizes">
  <pdx-number-input size="xs" :value="1" aria-label="Extra small"></pdx-number-input>
  <pdx-number-input size="sm" :value="2" aria-label="Small"></pdx-number-input>
  <pdx-number-input :value="3" aria-label="Default"></pdx-number-input>
  <pdx-number-input size="lg" :value="4" aria-label="Large"></pdx-number-input>
  <pdx-number-input size="xl" :value="5" aria-label="Extra large"></pdx-number-input>
</div>

<div class="form-grid-2">
  <pdx-form-field label="Disabled"><pdx-number-input :value="12" disabled></pdx-number-input></pdx-form-field>
  <pdx-form-field label="Readonly"><pdx-number-input :value="12" readonly></pdx-number-input></pdx-form-field>
  <pdx-form-field label="Quantity" error="Order at least 1" show-error><pdx-number-input :value="0" :min="1" error></pdx-number-input></pdx-form-field>
  <pdx-form-field label="Seats, at its max" hint="0 to 10"><pdx-number-input :value="10" :min="0" :max="10" controls="both"></pdx-number-input></pdx-form-field>
  <pdx-form-field label="Seats, at its min" hint="0 to 10"><pdx-number-input :value="0" :min="0" :max="10" controls="both"></pdx-number-input></pdx-form-field>
</div>
```

**Step on the digit before the cursor** — `step-mode="caret"`: Arrow Up/Down (and the wheel) change the digit before the cursor — `12|3` ↑ is 133, `1.2|5` ↑ is 1.35 — and the cursor stays on that digit, also when the number gains one (99 → 109). `auto`, the default, is this without steppers and one `step` with them; `fixed` is always one `step`.

```html
<div class="demo-stack">
  <pdx-form-field label="Caret mode, with steppers" hint="Put the cursor after a digit and press Arrow Up">
    <pdx-number-input value="1234.56" step="0.01" precision="2" step-mode="caret"></pdx-number-input>
  </pdx-form-field>
</div>
```

**Sign Toggle** — Green (+) / red (-) toggle button. Press +/- keys or click. `colorBySign` colors the number.

```html
<div class="demo-stack">
  <pdx-form-field label="Amount" hint="Click +/- button or press key">
    <pdx-number-input value="100" allowNegative precision="2"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="Colored by sign">
    <pdx-number-input value="-75.50" allowNegative colorBySign precision="2"></pdx-number-input>
  </pdx-form-field>
</div>
```

**Locale Formatting** — The value is shown and read back in the field's locale: its `locale`, else the app's, else the page's `lang`. An amount takes its currency from `currency`, or from a format the app named once with `defineFormats` (or `initI18n`) and gives by name with `format`; `currency` and `precision` win over the format's.

```html
<div class="demo-stack">
  <pdx-form-field label="Named format: money (euros)" hint="format=&quot;money&quot;, in German">
    <pdx-number-input value="1234.50" locale="de-DE" format="money"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="The same format, whole euros" hint="format=&quot;money&quot; precision=&quot;0&quot;">
    <pdx-number-input value="1234" locale="de-DE" format="money" precision="0"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="US Dollar" hint="currency=&quot;USD&quot;, in American English">
    <pdx-number-input value="1234.50" locale="en-US" currency="USD"></pdx-number-input>
  </pdx-form-field>
</div>
```

```js
import { defineFormats } from '@pdxui/core';

defineFormats({ numberFormats: { money: { style: 'currency', currency: 'EUR' } } });
```

**Number Input** — Figma-style: Place cursor on a digit → Arrow Up/Down increments that digit position. Shift×10 multiplier, Ctrl for min/max. Scroll wheel support.

```html
<div class="demo-stack">
  <pdx-form-field label="Basic (step=1, 0-100)">
    <pdx-number-input value="42" min="0" max="100"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Decimal (step=0.01)" hint="Try placing cursor on different digits">
    <pdx-number-input value="1234.56" step="0.01" precision="2"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="With Scroll Wheel" hint="Focus and scroll mouse wheel">
    <pdx-number-input value="50" min="0" max="1000" allowWheel></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Free Mode (no steppers)" hint="Arrow keys step by cursor position — place cursor on different digits and try ↑↓">
    <pdx-number-input value="1234" controls="none"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Free Mode + Sign + Color" hint="Cursor-position step + sign toggle + colored number">
    <pdx-number-input value="500" controls="none" allowNegative colorBySign precision="2"></pdx-number-input>
  </pdx-form-field>

  <pdx-form-field label="Stacked Controls (right)" hint="Both buttons on the right side">
    <pdx-number-input value="25" min="0" max="100" controls="right"></pdx-number-input>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Sign Toggle (allowNegative)</h3>
<p class="pdx-txt-small pdx-ink-muted">
```

```js
Green (+) / red (−) toggle button. Press +/- keys or click. Visually distinct from stepper.
</p>
<div class="demo-stack">
  <pdx-form-field label="Amount" hint="Click the +/− button or press +/- key">
    <pdx-number-input value="100" allowNegative precision="2"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="Negative value">
    <pdx-number-input value="-50.00" allowNegative precision="2"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="With colored number" hint="Number turns green/red based on sign">
    <pdx-number-input value="250.00" allowNegative colorBySign precision="2"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="Colored negative">
    <pdx-number-input value="-75.50" allowNegative colorBySign precision="2"></pdx-number-input>
  </pdx-form-field>
</div>
```

```html
<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Locale Formatting</h3>
<div class="demo-stack">
  <pdx-form-field label="US Dollar">
    <pdx-number-input value="1234.50" locale="en-US" currency="USD" precision="2"></pdx-number-input>
  </pdx-form-field>
  <pdx-form-field label="Euro (German)">
    <pdx-number-input value="1234.50" locale="de-DE" currency="EUR" precision="2"></pdx-number-input>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Keyboard — Two Modes</h3>
<div class="shortcut-list">
  <div><strong>With steppers</strong> (controls="both"/"right"): <kbd>↑</kbd>/<kbd>↓</kbd> = fixed step, <kbd>Shift</kbd> = ×10</div>
  <div><strong>Free mode</strong> (controls="none"): <kbd>↑</kbd>/<kbd>↓</kbd> = cursor-position step (Figma-style), <kbd>Shift</kbd> = ×10</div>
  <div><kbd>+</kbd> / <kbd>-</kbd> Toggle sign (when allowNegative)</div>
  <div><kbd>Scroll wheel</kbd> Step (when allowWheel + focused)</div>
  <div>Invalid chars blocked — only digits, one decimal separator</div>
</div>
```

