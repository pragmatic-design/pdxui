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
<pdx-masked-input mask="phone" value="5551234567"></pdx-masked-input>
<pdx-masked-input mask="card"></pdx-masked-input>
<!-- In the page's order (or locale="it-IT"); the value is ISO -->
<pdx-masked-input mask="date" value="2026-11-05"></pdx-masked-input>
<pdx-masked-input mask="date-us"></pdx-masked-input>
<pdx-masked-input mask="iban"></pdx-masked-input>
<pdx-masked-input mask="it-cf"></pdx-masked-input>
<pdx-masked-input mask="it-vat"></pdx-masked-input>
<pdx-masked-input mask="eu-vat"></pdx-masked-input>

<!-- The display: el.getFormatted() -->
```

**Custom Pattern** — Use `#` for digit, `A` for letter, `*` for any character.

```html
<pdx-masked-input mask="AA-###-AA"></pdx-masked-input>
```

**Masked Input** — Auto-formats as you type. Built-in presets (phone, card, date) or custom patterns. `#` = digit, `A` = letter, `*` = any.

```html
<!-- Built-in presets -->
<pdx-masked-input mask="phone"></pdx-masked-input>
<pdx-masked-input mask="card"></pdx-masked-input>
<pdx-masked-input mask="date"></pdx-masked-input>

<!-- Custom pattern: # digit, A letter, * any -->
<pdx-masked-input mask="AA-###-AA"></pdx-masked-input>
```

