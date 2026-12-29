### `<pdx-form-field>`

Label, control, hint and error in one.

**Fields space themselves.** Each `pdx-form-field` leaves `--pdx-form-field-gap` (space-md, scaled by
density) below itself, the last one in its container none, so a card body, a grid cell or a plain
`div` needs no wrapper. Inside `pdx-form`, `pdx-stack gap`, `pdx-row`, `pdx-grid`, `pdx-cluster`,
`pdx-form-section` and `pdx-field-group` the parent's gap is used instead, not added. In a flex or
grid container of your own that has a `gap`, drop the gap or set `margin-block-end: 0` on the fields:
otherwise the two add up. Tune the rhythm with the token, not with spacers.

**`error` alone shows nothing until the field is touched.** The message appears when the field is
touched, when `show-error` is set, or when its form validates `onChange`, so a field does not shout
while the user is still typing. An error decided by code, not by typing (a server rejection, a check
on save), goes with `show-error`:

```pdx
<template>
  <pdx-form-field label="PIN" :error="pinError" show-error><pdx-input type="password" /></pdx-form-field>
</template>
<script>
let pinError = $signal(''); // set when the server refuses the PIN: pinError = 'Wrong PIN'
</script>
```

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `field` | — | Record<string, unknown> \| null | `null` | The form field this field shows (#128): `:field="f.email"`. Its error, warning, touched state and required-ness, with no `name` and no surrounding `<pdx-form>`. |
| `name` | `name` | string | `''` | Field name — if set and inside <pdx-form>, auto-wires error/touched from form context. |
| `label` | `label` | string | `''` | Visible label text. |
| `hint` | `hint` | string | `''` | Helper text shown under the control. |
| `description` | `description` | string | `''` | Secondary descriptive text. |
| `error` | `error` | string | `''` | The error message. Shown only when the field is touched, when `show-error` is set, or when its form validates onChange: an error decided by code (a server rejection, a check on save) goes with `show-error`. |
| `warning` | `warning` | string | `''` | Non-blocking warning message (yellow, below error). |
| `success` | `success` | string | `''` | Applies the success state styling. |
| `required` | `required` | boolean | `false` | Marks the field required: `aria-required` on its control and the required marker on its label. Not needed for a field the form requires — one whose validators include `required()` is marked the same way without it. |
| `optional` | `optional` | boolean | `false` | Shows an 'optional' marker. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `touched` | `touched` | boolean | `false` | Whether the field has been interacted with (gates validation display). |
| `showError` | `showerror` | boolean | `false` | Force error display even if not touched |
| `horizontal` | `horizontal` | boolean | `false` | Horizontal layout: label left, input right |
| `a11yLabel` | `a11ylabel` | string | `''` | The control's name when the field shows no `label`: set as its aria-label. A visible label wins, and a control that names itself keeps its own name. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl. |

**States:** `:state(required)` — `required`: required by its prop or by its form; the label carries the marker (`--pdx-field-required-marker`).; `:state(optional)` — `optional`: the label says the field is optional.; `:state(disabled)` — `disabled`: the field and its control are disabled.; `:state(invalid)` — `invalid`: its error is shown; the control is aria-invalid and described by it.; `:state(warning)` — `warning`: its warning is shown, and no error.; `:state(success)` — `success`: its success message is shown, and no error or warning.; `:state(horizontal)` — `horizontal`: the label sits beside the control.

**Parts:** `[data-part="root"]` — The field's wrapper.; `[data-part="label"]` — The `<label>`, with `label`.; `[data-part="optional"]` — «(optional)» after the label's text, with `optional`: the library string `field.optional`.; `[data-part="description"]` — The description under the label, with `description`.; `[data-part="control"]` — The box that holds the slotted control.; `[data-part="error"]` — The error message, while it is shown.; `[data-part="warning"]` — The warning message, while it is shown.; `[data-part="success"]` — The success message, while it is shown.; `[data-part="hint"]` — The hint, while no message takes its place.

**Tokens:** `--pdx-form-field-gap` (default `var(--pdx-space-md)`). Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic FormField** — Wraps label + input + hint. Auto-generates IDs and aria-describedby.

```html
<div class="demo-stack">
  <pdx-form-field label="Username" required hint="Must be unique">
    <pdx-input placeholder="Enter username..."></pdx-input>
  </pdx-form-field>

  <pdx-form-field label="Email" hint="We'll never share your email">
    <pdx-input type="email" placeholder="you@example.com"></pdx-input>
  </pdx-form-field>

  <pdx-form-field label="Bio" optional description="Tell others about yourself">
    <pdx-textarea placeholder="Write something..." minRows="2" maxRows="5"></pdx-textarea>
  </pdx-form-field>
</div>
```

**Floating labels · Material** — Focus the city field, type and leave it. The label stays above a filled input. Only this example uses Material.

```html
<div pdx-theme="material" class="demo-grid">
  <pdx-form-field class="pdx-floating-label" label="City">
    <pdx-input placeholder=" "></pdx-input>
  </pdx-form-field>
  <pdx-form-field class="pdx-floating-label" label="Country">
    <pdx-input value="Italy" placeholder=" "></pdx-input>
  </pdx-form-field>
</div>
```

```js
import '@pdxui/design/themes/material';
```

**Error Display (touched-gated)** — Error shows only when `touched=true` (user has interacted). This prevents showing errors on pristine fields. Use `showError` to force display (e.g. on submit).

```html
<div class="demo-stack">
  <pdx-form-field label="Not touched yet" error="This field is required">
    <pdx-input placeholder="Error hidden — not touched yet"></pdx-input>
  </pdx-form-field>

  <pdx-form-field label="Touched field" error="Email is invalid" touched>
    <pdx-input placeholder="Error visible — field was touched" value="bad@"></pdx-input>
  </pdx-form-field>

  <pdx-form-field label="Force error" error="Required field" showError>
    <pdx-input placeholder="Error forced via showError (e.g. on submit)"></pdx-input>
  </pdx-form-field>
</div>
```

**Success State**

```html
<div class="demo-stack">
  <pdx-form-field label="Username" success="Username is available" touched>
    <pdx-input value="john_doe"></pdx-input>
  </pdx-form-field>
</div>
```

**Works With All Inputs** — FormField wraps any input component — the slot-based design is agnostic.

```html
<div class="demo-stack">
  <pdx-form-field label="Password" required hint="Min 8 characters">
    <pdx-input type="password" placeholder="Enter password..."></pdx-input>
  </pdx-form-field>

  <pdx-form-field label="Comments" optional hint="Visible to the whole team">
    <pdx-textarea placeholder="Leave a comment..." showCount maxlength="500" minRows="2" maxRows="6"></pdx-textarea>
  </pdx-form-field>

  <pdx-form-field label="Website" hint="Include https://">
    <pdx-input-group>
      <span class="pdx-input-addon">https://</span>
      <pdx-input placeholder="example.com"></pdx-input>
    </pdx-input-group>
  </pdx-form-field>

  <pdx-form-field label="Notifications">
    <pdx-switch label="Enable email alerts"></pdx-switch>
  </pdx-form-field>

  <pdx-form-field label="Role" required>
    <pdx-radio-group value="editor">
      <pdx-radio label="Viewer" value="viewer"></pdx-radio>
      <pdx-radio label="Editor" value="editor"></pdx-radio>
      <pdx-radio label="Admin" value="admin"></pdx-radio>
    </pdx-radio-group>
  </pdx-form-field>

  <pdx-form-field label="Skills" hint="Select all that apply">
    <pdx-checkbox-group orientation="horizontal" value="js">
      <pdx-checkbox label="JavaScript" value="js"></pdx-checkbox>
      <pdx-checkbox label="TypeScript" value="ts"></pdx-checkbox>
      <pdx-checkbox label="CSS" value="css"></pdx-checkbox>
      <pdx-checkbox label="Rust" value="rust"></pdx-checkbox>
    </pdx-checkbox-group>
  </pdx-form-field>
</div>
```

**Horizontal Layout** — Label on the left, input on the right. Good for settings pages.

```html
<div class="demo-stack">
  <pdx-form-field label="Full Name" required horizontal>
    <pdx-input placeholder="John Doe"></pdx-input>
  </pdx-form-field>
  <pdx-form-field label="Email" required horizontal hint="Primary email">
    <pdx-input type="email" placeholder="john@example.com"></pdx-input>
  </pdx-form-field>
  <pdx-form-field label="Theme" horizontal>
    <pdx-radio-group orientation="horizontal" value="system">
      <pdx-radio label="Light" value="light"></pdx-radio>
      <pdx-radio label="Dark" value="dark"></pdx-radio>
      <pdx-radio label="System" value="system"></pdx-radio>
    </pdx-radio-group>
  </pdx-form-field>
</div>
```

**Disabled**

```html
<div class="demo-stack">
  <pdx-form-field label="Locked Field" disabled hint="Contact admin to change">
    <pdx-input value="Cannot edit" disabled></pdx-input>
  </pdx-form-field>
</div>
```

**Size Propagation** — Set `size` on FormField — propagates to label and input children.

```html
<div class="demo-stack">
  <pdx-form-field label="Small field" required size="sm">
    <pdx-input placeholder="Small"></pdx-input>
  </pdx-form-field>
  <pdx-form-field label="Default field" required>
    <pdx-input placeholder="Default"></pdx-input>
  </pdx-form-field>
  <pdx-form-field label="Large field" required size="lg">
    <pdx-input placeholder="Large"></pdx-input>
  </pdx-form-field>
</div>
```

**Composition: Registration Form** — Try an incomplete form and correct the highlighted fields. The preview stays on this page. Use sample values only.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Create Account</h3>
  <pdx-form :form="account" @pdx-submit="preview" @input="result = ''">
    <div class="comp-form">
      <pdx-form-field label="First Name" :field="account.first" required size="sm">
        <pdx-input name="first" ::value="account.first" placeholder="Jane" />
      </pdx-form-field>
      <pdx-form-field label="Last Name" :field="account.last" required size="sm">
        <pdx-input name="last" ::value="account.last" placeholder="Doe" />
      </pdx-form-field>
      <pdx-form-field label="Email" :field="account.email" required size="sm" class="full-width">
        <pdx-input name="email" type="email" ::value="account.email" />
      </pdx-form-field>
      <pdx-form-field label="Password" :field="account.password" required size="sm" hint="At least 8 characters" class="full-width">
        <pdx-password-input name="password" ::value="account.password" />
      </pdx-form-field>
      <pdx-form-field label="Terms" :field="account.agree" required size="sm" class="full-width">
        <pdx-checkbox name="agree" ::checked="account.agree" label="I agree to the Terms of Service and Privacy Policy" />
      </pdx-form-field>
    </div>
    <div class="demo-row">
      <button type="button" class="pdx-ghost" @click="clearPreview">Cancel</button>
      <button type="submit" class="pdx-primary">Create Account</button>
    </div>
  </pdx-form>
  <output>{{ result }}</output>
</div>
```

```js
import { createForm, email, minLength, required } from '@pdxui/core';

const account = createForm({
  initialValues: { first: '', last: '', email: '', password: '', agree: false },
  validators: {
    first: [required()],
    last: [required()],
    email: [required(), email()],
    password: [required(), minLength(8)],
    agree: [accepted => accepted ? undefined : 'Accept the terms to continue.'],
  },
});
let result = $signal('');

function preview() {
  result = 'Account preview for ' + account.first.value() + ' ' + account.last.value();
}

function clearPreview() {
  account.reset();
  result = '';
}
```

**Validation with @form** — Enter a name shorter than three characters, then move to Email. The field reads its error from the form. Errors replace the hints so Reset stays in place. Reset clears both values and validation.

```html
<pdx-form :form="contact">
  <pdx-form-field label="Contact name" hint="At least 3 characters" :field="contact.name" required>
    <pdx-input name="name" ::value="contact.name" />
  </pdx-form-field>
  <pdx-form-field label="Contact email" hint="Use your work address" :field="contact.email" required>
    <pdx-input name="email" type="email" ::value="contact.email" />
  </pdx-form-field>
  <button type="reset" class="pdx-outline">Reset</button>
</pdx-form>
```

```js
@form contact: {
  name: string { required, minLength: 3 },
  email: string { required, email }
}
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

**OTP Input** — N-cell code entry. Auto-advance on type, paste spreads across cells, backspace navigates back. Fires `pdx-complete` when all cells filled.

```html
<div class="demo-stack">
  <pdx-form-field label="6-digit code" hint="Check your email for the code">
    <pdx-otp-input length="6"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="4-digit code">
    <pdx-otp-input length="4"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="With separator (3-3)">
    <pdx-otp-input length="6" separator="3"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="Error state" error="Invalid code. Try again." showError>
    <pdx-otp-input length="6" error></pdx-otp-input>
  </pdx-form-field>
</div>
```

**PIN Input** — Masked code entry — `mask` shows dots instead of digits. The group is named «PIN» and the browser offers no one-time code.

```html
<div class="demo-stack">
  <pdx-form-field label="4-digit PIN">
    <pdx-otp-input mask length="4"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="6-digit PIN">
    <pdx-otp-input mask length="6"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="Error" error="Wrong PIN" showError>
    <pdx-otp-input mask length="4" error></pdx-otp-input>
  </pdx-form-field>
</div>
```

**Basic**

```html
<div class="demo-stack">
  <pdx-form-field label="6-digit code" hint="Check your email for the code">
    <pdx-otp-input length="6"></pdx-otp-input>
  </pdx-form-field>

  <pdx-form-field label="4-digit code">
    <pdx-otp-input length="4"></pdx-otp-input>
  </pdx-form-field>
</div>
```

**Cell shapes** — Change the corners with `--pdx-otp-radius`. Paste a four-digit code into any row.

```html
<div class="demo-grid">
  <pdx-form-field label="Circle">
    <pdx-otp-input length="4" style="--pdx-otp-radius:50%"></pdx-otp-input>
  </pdx-form-field>
  <pdx-form-field label="Soft">
    <pdx-otp-input length="4" style="--pdx-otp-radius:var(--pdx-radius-lg)"></pdx-otp-input>
  </pdx-form-field>
  <pdx-form-field label="Square">
    <pdx-otp-input length="4" style="--pdx-otp-radius:0"></pdx-otp-input>
  </pdx-form-field>
</div>
```

**With Separator**

```html
<div class="demo-stack">
  <pdx-form-field label="Separator every 3 digits">
    <pdx-otp-input length="6" separator="3"></pdx-otp-input>
  </pdx-form-field>
</div>
```

**States** — A wrong code keeps its digits, so the reader sees what was entered; disabled takes the cells out of the tab order while a code is checked.

```html
<div class="demo-stack">
  <pdx-form-field label="Wrong code entered" error="Invalid code. Try again." show-error>
    <pdx-otp-input length="6" value="482915" error></pdx-otp-input>
  </pdx-form-field>
  <pdx-form-field label="Disabled, while the code is checked">
    <pdx-otp-input length="6" value="731" disabled></pdx-otp-input>
  </pdx-form-field>
</div>
```

**Masked PIN** — `mask` shows dots instead of digits, for a PIN. The group is named «PIN» unless `label` says otherwise, and the browser offers no one-time code.

```html
<div class="demo-stack">
  <pdx-form-field label="4-digit PIN">
    <pdx-otp-input mask length="4"></pdx-otp-input>
  </pdx-form-field>
</div>
```

**Sizes**

```html
<div class="demo-stack">
  <pdx-form-field label="Small (size=&quot;sm&quot;)"><pdx-otp-input length="4" size="sm"></pdx-otp-input></pdx-form-field>
  <pdx-form-field label="Default"><pdx-otp-input length="4"></pdx-otp-input></pdx-form-field>
  <pdx-form-field label="Large (size=&quot;lg&quot;)"><pdx-otp-input length="4" size="lg"></pdx-otp-input></pdx-form-field>
</div>
```

**Password Input** — Toggle visibility button. Optional strength meter.

```html
<div class="demo-stack">
  <pdx-form-field label="Password" required hint="Min 8 characters">
    <pdx-password-input placeholder="Enter password..."></pdx-password-input>
  </pdx-form-field>

  <pdx-form-field label="With Strength Meter" required>
    <pdx-password-input placeholder="Type to see strength..." showStrength></pdx-password-input>
  </pdx-form-field>

  <pdx-form-field label="Error State" error="Password is too short" touched>
    <pdx-password-input placeholder="Min 8 chars" error></pdx-password-input>
  </pdx-form-field>

  <pdx-form-field label="Disabled" disabled>
    <pdx-password-input value="hidden" disabled></pdx-password-input>
  </pdx-form-field>
</div>
```

**Search Input** — Search icon prefix, auto-clearable, debounced `pdx-search` event. Press Escape to clear. Enter for immediate search.

```html
<div class="demo-stack">
  <pdx-form-field label="Basic Search">
    <pdx-search-input placeholder="Search users..."></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="With Keyboard Shortcut">
    <pdx-search-input placeholder="Search commands..." shortcut="Ctrl+K"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Loading State">
    <pdx-search-input placeholder="Searching..." loading value="react"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Custom Debounce (500ms)">
    <pdx-search-input placeholder="Type slowly..." debounce="500"></pdx-search-input>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Sizes</h3>
<div class="demo-stack">
  <pdx-search-input size="sm" placeholder="Small search..."></pdx-search-input>
  <pdx-search-input placeholder="Default search..."></pdx-search-input>
  <pdx-search-input size="lg" placeholder="Large search..."></pdx-search-input>
</div>
```

**Basic** — Toggle visibility button. Optional strength meter.

```html
<div class="demo-stack">
  <pdx-form-field label="Password" required hint="Min 8 characters">
    <pdx-password-input placeholder="Enter password..."></pdx-password-input>
  </pdx-form-field>

  <pdx-form-field label="With Strength Meter" required>
    <pdx-password-input placeholder="Type to see strength..." showStrength></pdx-password-input>
  </pdx-form-field>
</div>
```

**Strength levels** — `show-strength` scores what is typed: a point for 8 characters, one for 12, one for upper and lower case, one for a digit, one for a symbol, from weak to strong. Each field below holds a password at one level.

```html
<div class="form-grid-2">
  <pdx-form-field label="Weak"><pdx-password-input value="abc" show-strength></pdx-password-input></pdx-form-field>
  <pdx-form-field label="Fair"><pdx-password-input value="password1" show-strength></pdx-password-input></pdx-form-field>
  <pdx-form-field label="Good"><pdx-password-input value="Password12" show-strength></pdx-password-input></pdx-form-field>
  <pdx-form-field label="Strong"><pdx-password-input value="Correct-Horse-9" show-strength></pdx-password-input></pdx-form-field>
</div>
```

**States**

```html
<div class="demo-stack">
  <pdx-form-field label="Error State" error="Password is too short" touched>
    <pdx-password-input placeholder="Min 8 chars" error></pdx-password-input>
  </pdx-form-field>

  <pdx-form-field label="Disabled" disabled>
    <pdx-password-input value="hidden" disabled></pdx-password-input>
  </pdx-form-field>
</div>
```

**Search a directory**

```html
<pdx-form-field label="Find a colleague">
  <pdx-search-input ::value="query" placeholder="Search by name"></pdx-search-input>
</pdx-form-field>
<output>{{ matches.length ? matches.length + ' of ' + people.length : 'No matches' }}</output>
<ul>
  @for (matches as person; track person) {
    <li>{{ person }}</li>
  }
</ul>
```

```js
const people = ['Mira Lee', 'Daniel Rios', 'Avery Evans'];
let query = $signal('');
const matches = $derived(people.filter(name => name.toLowerCase().includes(query.trim().toLowerCase())));
```

**States**

```html
<div class="demo-stack">
  <pdx-form-field label="Loading State">
    <pdx-search-input placeholder="Searching..." loading value="react"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Custom Debounce (500ms)">
    <pdx-search-input placeholder="Type slowly..." debounce="500"></pdx-search-input>
  </pdx-form-field>
</div>
```

**Skeleton loading for a grid and two forms** — One DataSource feeds all three views. Set `loading-mode="skeleton"` on each. The demo holds the response so you can inspect the layout. Show the data, edit a city and refresh to see how the form protects your draft.

```html
<div class="board">
  @defer (viewport) {
    <div class="tools">
      <output><span :class="orders.isLoading() ? 'pending' : ''"></span>{{ orders.isLoading() ? (revision ? 'Refreshing orders' : 'Loading orders') : orders.error() ? 'Request failed' : 'Orders loaded' }}</output>
      @if (orders.isLoading()) {
        <pdx-button size="sm" @click="respond()">Show data</pdx-button>
        <pdx-button size="sm" variant="outline" @click="fail()">Simulate error</pdx-button>
      } @else {
        <pdx-button size="sm" @click="orders.refresh()">{{ orders.error() ? 'Retry request' : 'Refresh data' }}</pdx-button>
        <pdx-button size="sm" variant="outline" @click="restart()">Restart demo</pdx-button>
      }
    </div>
    @for ([orders] as dataset; track dataset) {
      <h3>Data Grid</h3>
      <pdx-data-grid :source="dataset" :columns="columns" label="Dispatch orders"
        loading-mode="skeleton" mobile-layout="cards" :show-footer="false"></pdx-data-grid>
      <div class="editors">
        <div>
          <h3>Form</h3>
          <pdx-form :form="draft" :source="dataset" record-id="1" loading-mode="skeleton">
            <pdx-form-field label="Order 1 destination" :field="draft.city">
              <pdx-input ::value="draft.city"></pdx-input>
            </pdx-form-field>
          </pdx-form>
        </div>
        <div>
          <h3>Auto Form</h3>
          <pdx-auto-form :schema="destinationSchema" :source="dataset" record-id="2" loading-mode="skeleton"
            :show-actions="false"></pdx-auto-form>
        </div>
      </div>
    }
  } @placeholder {
    <div class="initial" aria-hidden="true"><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @loading {
    <div class="initial" role="status">Preparing the views<span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @error (error, retry) {
    <p role="alert">Could not load the demo. <button type="button" class="pdx-outline" @click="retry">Retry</button></p>
  }
</div>
```

```js
import { createDataSource, createForm, onDestroy, type DataResponse } from '@pdxui/core';

type Order = { id: number; city: string; dock: string };
const columns = [
  { field: 'id', header: 'Order', width: 110, frozen: 'left' },
  { field: 'city', header: 'Destination' },
  { field: 'dock', header: 'Dock', width: 105 },
];
const destinationSchema = $derived({ fields: [{ name: 'city', label: 'Order 2 destination', type: 'text' }] });
const draft = createForm({ initialValues: { city: '' } });
let revision = $signal(0);
let reply: (result: DataResponse<Order>) => void;
let reject: (error: Error) => void;

// Only the demo transport waits for a button. An app supplies its usual read function.
function source() {
  return createDataSource<Order>({
    pageSize: 2,
    transport: { read: () => new Promise<DataResponse<Order>>((resolve, refuse) => {
      reply = resolve;
      reject = refuse;
    }) },
  });
}
let orders = $signal(source());
function restart() {
  const prior = orders;
  revision = 0;
  draft.reset({ city: '' });
  orders = source();
  prior.dispose();
}
function respond() {
  revision++;
  reply({ data: [
    { id: 1, city: revision % 2 ? 'Lyon' : 'Nice', dock: 'A4' },
    { id: 2, city: revision % 2 ? 'Milan' : 'Turin', dock: 'B8' },
  ], total: 2 });
}
function fail() { reject(new Error('Dispatch is offline')); }
onDestroy(() => { orders.dispose(); draft.dispose(); });
```

