### `<pdx-password-input>`

Password field with reveal and strength.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `required` | `required` | boolean | `false` | Marks the field as required. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `autocomplete` | `autocomplete` | string | `'current-password'` | Which password the field holds, for the browser: `current-password` (the default), the one a sign-in asks for, or `new-password` where the user chooses one, so the browser offers to generate it instead of filling in the saved one. |
| `showStrength` | `showstrength` | boolean | `false` | Show strength meter below input |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `selectText()` | Select the whole text, so the next keystroke replaces it. Does not focus first. |

**Events:** `pdx-blur` — The textbox lost focus.; `pdx-focus` — The textbox received focus.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**States:** `:state(invalid)` — `error` is set.; `:state(disabled)` — `disabled` is set.; `:state(loading)` — `loading` is set.

**Parts:** `[data-part="root"]` — The frame: border, background and the states' colours.; `[data-part="input"]` — The native `<input>`, the textbox a form submits.; `[data-part="toggle"]` — The button that reveals or hides the password.; `[data-part="strength"]` — The strength meter under the frame, with `show-strength` and something typed.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**3. Tab / Wizard Form** — Multi-step form with per-section validation. Must complete each step before advancing.

```html
<div class="demo-block">
  <div class="wizard-tabs">
    <button :class="tabClass0()" @click="goToStep(0)">1. Account</button>
    <button :class="tabClass1()" @click="goToStep(1)">2. Profile</button>
    <button :class="tabClass2()" @click="goToStep(2)">3. Confirm</button>
  </div>

  <pdx-form :form="wizardForm">
    <div :style="step0Style()">
      <pdx-form-field :field="wizardForm.username" label="Username" required>
        <pdx-input name="username" ::value="wizardForm.username" placeholder="Choose username"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="wizardForm.password" label="Password" required>
        <pdx-password-input name="password" ::value="wizardForm.password" placeholder="Min 6 characters"></pdx-password-input>
      </pdx-form-field>
    </div>

    <div :style="step1Style()">
      <pdx-form-field :field="wizardForm.fullName" label="Full Name" required>
        <pdx-input name="fullName" ::value="wizardForm.fullName" placeholder="John Doe"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="wizardForm.avatar" label="Avatar URL">
        <pdx-input name="avatar" ::value="wizardForm.avatar" type="url" placeholder="https://..."></pdx-input>
      </pdx-form-field>
    </div>

    <div :style="step2Style()">
      <div class="confirm-summary">
        <h4 class="pdx-txt-small pdx-weight-semibold">Review your details:</h4>
        <pre class="pdx-txt-mono form-values" :textContent="wizardSummary()"></pre>
      </div>
    </div>
  </pdx-form>

  <div class="wizard-nav">
    <button class="pdx-ghost" size="sm" :disabled="isFirstStep()" @click="prevStep">← Previous</button>
    <span class="pdx-txt-small pdx-ink-muted" :textContent="stepLabel()"></span>
    <button size="sm" :class="nextBtnClass()" @click="nextStep" :textContent="nextBtnText()"></button>
  </div>
</div>
```

```js
import { createForm, formField, required, minLength } from '@pdxui/core';

// ─── 3. Wizard Form ───
let wizardStep = $signal(0);

const wizardForm = createForm({ initialValues: { username: '', password: '', fullName: '', avatar: '' }, validators: { username: [required('Username is required'), minLength(3, 'Min 3 characters')], password: [required('Password is required'), minLength(6, 'Min 6 characters')], fullName: [required('Full name is required')] }, validateOn: 'onBlur' });
const stepFields = [['username', 'password'], ['fullName', 'avatar'], []];

function goToStep(n) { wizardStep = n; }
function prevStep() { if (wizardStep > 0) wizardStep = wizardStep - 1; }
function nextStep() { if (wizardStep >= 2) { wizardForm.validate(); return; } const fields = stepFields[wizardStep]; let valid = true; for (const f of fields) { const field = formField(wizardForm, f); if (field) { field.onBlur(); const err = field.error(); if (err) valid = false; } } if (valid) wizardStep = wizardStep + 1; }
function wizardSummary() { const v = wizardForm.dirty(); return JSON.stringify({ username: wizardForm.username?.value(), password: wizardForm.password?.value() ? '***' : '', fullName: wizardForm.fullName?.value(), avatar: wizardForm.avatar?.value() }, null, 2); }
function tabClass0() { return 'wizard-tab' + (wizardStep === 0 ? ' active' : ''); }
function tabClass1() { return 'wizard-tab' + (wizardStep === 1 ? ' active' : ''); }
function tabClass2() { return 'wizard-tab' + (wizardStep === 2 ? ' active' : ''); }
function step0Style() { return wizardStep === 0 ? '' : 'display:none'; }
function step1Style() { return wizardStep === 1 ? '' : 'display:none'; }
function step2Style() { return wizardStep === 2 ? '' : 'display:none'; }
function isFirstStep() { return wizardStep === 0; }
function stepLabel() { return 'Step ' + (wizardStep + 1) + ' of 3'; }
function nextBtnClass() { return wizardStep < 2 ? 'pdx-primary' : 'pdx-success'; }
function nextBtnText() { return wizardStep < 2 ? 'Next →' : 'Submit ✓'; }
```

**6. Cross-Field Validation** — Password confirmation and date range validation — fields that depend on each other.

```html
<div class="demo-block">
  <pdx-form :form="crossForm">
    <pdx-form-field :field="crossForm.password" label="New Password" required>
      <pdx-password-input name="password" ::value="crossForm.password" placeholder="Min 6 characters"></pdx-password-input>
    </pdx-form-field>
    <pdx-form-field :field="crossForm.confirmPassword" label="Confirm Password" required>
      <pdx-password-input name="confirmPassword" ::value="crossForm.confirmPassword" placeholder="Must match"></pdx-password-input>
    </pdx-form-field>
    <div class="form-grid-2">
      <pdx-form-field :field="crossForm.startDate" label="Start Date" required>
        <pdx-date-picker name="startDate" ::value="crossForm.startDate"></pdx-date-picker>
      </pdx-form-field>
      <pdx-form-field :field="crossForm.endDate" label="End Date" required>
        <pdx-date-picker name="endDate" ::value="crossForm.endDate"></pdx-date-picker>
      </pdx-form-field>
    </div>
    <button type="submit" class="pdx-primary" size="sm">Validate All</button>
  </pdx-form>
</div>
```

```js
import { createForm, required, minLength } from '@pdxui/core';

// ─── 6. Cross-Field Validation ───
const crossForm = createForm({ initialValues: { password: '', confirmPassword: '', startDate: '', endDate: '' }, validators: { password: [required('Password is required'), minLength(6, 'Min 6 characters')], confirmPassword: [required('Confirm is required'), (val) => { const pw = crossForm.password?.value(); return val !== pw ? 'Passwords do not match' : undefined; }], startDate: [required('Start date is required')], endDate: [required('End date is required'), (val) => { const start = crossForm.startDate?.value(); if (start && val && val <= start) return 'End date must be after start date'; return undefined; }] }, validateOn: 'onBlur' });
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

**8. All Control Types in Form** — Every pdx-* value control binds a form field through its model.

```html
<div class="demo-block">
  <pdx-form :form="allTypesForm">
    <div class="form-grid-2">
      <pdx-form-field :field="allTypesForm.text" label="Text Input">
        <pdx-input name="text" ::value="allTypesForm.text" placeholder="Text"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.password" label="Password">
        <pdx-password-input name="password" ::value="allTypesForm.password" placeholder="Password"></pdx-password-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.number" label="Number">
        <pdx-number-input name="number" ::value="allTypesForm.number"></pdx-number-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.slider" label="Slider">
        <pdx-slider name="slider" ::value="allTypesForm.slider" :min="0" :max="100"></pdx-slider>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.rating" label="Rating">
        <pdx-rating name="rating" ::value="allTypesForm.rating"></pdx-rating>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.color" label="Color">
        <pdx-color-picker name="color" ::value="allTypesForm.color" inline></pdx-color-picker>
      </pdx-form-field>
    </div>

    <pdx-form-field :field="allTypesForm.textarea" label="Textarea">
      <pdx-textarea name="textarea" ::value="allTypesForm.textarea" rows="2" placeholder="Multi-line text"></pdx-textarea>
    </pdx-form-field>

    <div class="form-grid-2">
      <pdx-form-field :field="allTypesForm.checkbox" label="">
        <pdx-checkbox name="checkbox" ::checked="allTypesForm.checkbox" label="I agree to terms"></pdx-checkbox>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.switch" label="">
        <pdx-switch name="switch" ::checked="allTypesForm.switch" label="Enable feature"></pdx-switch>
      </pdx-form-field>
    </div>

    <pdx-form-actions submitLabel="Submit All" resetLabel="Reset All"></pdx-form-actions>
  </pdx-form>
</div>
```

```js
import { createForm } from '@pdxui/core';

// ─── 7. All Types Form ───
const allTypesForm = createForm({
  initialValues: {
    text: '', password: '', number: 0, slider: 50, rating: 3,
    color: '#3b82f6', textarea: '', checkbox: false, switch: true,
  },
});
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

