### `<pdx-masked-input>`

Input that enforces a fixed format.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `mask` | `mask` | string | `''` | Mask pattern: # = digit, A = letter, * = any. Or a preset: phone, phone-intl (a 1-3 digit country code, read from its prefix), phone-e164 (+ and up to 15 digits), card, date (in the locale's order: DD/MM/YYYY in it-IT, MM/DD/YYYY in en-US; its value is ISO YYYY-MM-DD), date-us (MM/DD/YYYY whatever the locale), time (HH:MM), ssn, zip, zip-ext, iban, it-cf (codice fiscale), it-vat (partita IVA), eu-vat. A complete value the format says is wrong — a date or time out of range, an IBAN, a codice fiscale or a partita IVA whose check fails — sets aria-invalid. |
| `locale` | `locale` | string | `''` | The locale the `date` preset follows; empty is the app's, then the page's `lang`, then the browser's. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `placeholderChar` | `placeholderchar` | string | `'_'` | Character shown for unfilled positions |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | string | `''` | The value. A form submits it, and an empty entry when it is empty, as a text input does (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `selectText()` | Select the whole text, so the next keystroke replaces it. Does not focus first. |
| `getFormatted()` | The value as shown, with the mask's literals: `(555) 123-4567` for `5551234567`. |
| `isValid()` | False while a complete value is one its format says is wrong: a date out of range, a failed IBAN check. |

**Events:** `pdx-blur` — The textbox lost focus.; `pdx-focus` — The textbox received focus.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**States:** `:state(invalid)` — `error` is set, or a complete preset value fails its format's check: a date or time out of range, an IBAN, codice fiscale or partita IVA whose check fails.; `:state(disabled)` — `disabled` is set.

**Parts:** `[data-part="root"]` — The frame: border, background and the states' colours.; `[data-part="input"]` — The native `<input>` that shows the masked text.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Built-in Presets** — Each preset with an example in it. The value is what a form submits: the characters without the mask, and a `date` as ISO.

```html
<div class="demo-stack">
  <pdx-form-field label="Phone Number" hint="value 5551234567">
    <pdx-masked-input mask="phone" value="5551234567"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Phone (International)" hint="value 393331234567">
    <pdx-masked-input mask="phone-intl" value="393331234567"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Phone (E.164)" hint="+ and up to 15 digits">
    <pdx-masked-input mask="phone-e164" value="393331234567"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Credit Card" hint="value 4111111111111111">
    <pdx-masked-input mask="card" value="4111111111111111"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Date (page locale)" hint="In the page's order; the value is ISO, 2026-11-05">
    <pdx-masked-input mask="date" value="2026-11-05"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Date (it-IT)" hint="DD/MM/YYYY">
    <pdx-masked-input mask="date" locale="it-IT" value="2026-11-05"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Date (US, MM/DD/YYYY)" hint="value 11052026">
    <pdx-masked-input mask="date-us" value="11052026"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Date, 30 February" hint="A complete date out of range: the field says it is invalid, the characters stay as typed">
    <pdx-masked-input mask="date" locale="it-IT" value="2026-02-30"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Time (HH:MM)" hint="value 0930">
    <pdx-masked-input mask="time" value="0930"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="SSN" hint="value 123456789">
    <pdx-masked-input mask="ssn" value="123456789"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="IBAN" hint="Grouped by four and checked">
    <pdx-masked-input mask="iban" value="IT60X0542811101000000123456"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="IBAN (wrong check digits)">
    <pdx-masked-input mask="iban" value="IT61X0542811101000000123456"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Codice fiscale">
    <pdx-masked-input mask="it-cf" value="RSSMRA85T10A562S"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Partita IVA">
    <pdx-masked-input mask="it-vat" value="12345678903"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="EU VAT number">
    <pdx-masked-input mask="eu-vat" value="DE123456789"></pdx-masked-input>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading raw-heading">The value and the display</h3>
<p class="pdx-txt-small pdx-ink-muted">What the field shows and what it holds, side by side, as you type.</p>
<div class="raw-demo">
  <pdx-form-field label="Phone">
    <pdx-masked-input mask="phone" :value="phone" @value-change="e => { phone = e.detail.value; shown = e.currentTarget.getFormatted(); }"></pdx-masked-input>
  </pdx-form-field>
  <dl class="raw-readout pdx-txt-small">
    <dt class="pdx-ink-muted">Shown</dt><dd><code>{{ shown }}</code></dd>
    <dt class="pdx-ink-muted">Value</dt><dd><code>{{ phone }}</code></dd>
  </dl>
</div>
```

```js
let phone = $signal('5551234567');
let shown = $signal('(555) 123-4567');
```

**Custom Pattern** — Use `#` for digit, `A` for letter, `*` for any character.

```html
<div class="demo-stack">
  <pdx-form-field label="License Plate (AA-###-AA)">
    <pdx-masked-input mask="AA-###-AA" ::value="plate"></pdx-masked-input>
  </pdx-form-field>
  <output>{{ plate.length === 7 ? 'Ready to register ' + plate : 'Characters remaining: ' + (7 - plate.length) }}</output>
</div>
```

```js
let plate = $signal('');
```

**Masked Input** — Auto-formats as you type. Built-in presets (phone, card, date) or custom patterns. `#` = digit, `A` = letter, `*` = any.

```html
<div class="demo-stack">
  <pdx-form-field label="Phone Number">
    <pdx-masked-input mask="phone"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Phone (International)">
    <pdx-masked-input mask="phone-intl"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Credit Card">
    <pdx-masked-input mask="card"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Date (page locale)">
    <pdx-masked-input mask="date"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Time (HH:MM)">
    <pdx-masked-input mask="time"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="SSN">
    <pdx-masked-input mask="ssn"></pdx-masked-input>
  </pdx-form-field>

  <pdx-form-field label="Custom (License Plate: AA-###-AA)">
    <pdx-masked-input mask="AA-###-AA"></pdx-masked-input>
  </pdx-form-field>
</div>
```

