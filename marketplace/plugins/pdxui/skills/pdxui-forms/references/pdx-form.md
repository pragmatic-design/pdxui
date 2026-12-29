### `<pdx-form>`

Schema-driven form with validation.

**Takes a DataSource:** bind one to `:source`.

**Use it when** you write the form by hand: fields laid out in markup, each `<pdx-form-field :field="form.x">`
holding a control bound to the same field, `::value="form.x"`. **Not when** the fields come from a schema
or the grid's `FieldDefinition[]` → `pdx-auto-form`; nor to submit several separate forms together — that
is one `<pdx-form name>` each under `createFormCoordinator()` (recipes: *A long form filled in more than one sitting*).

**Error summary**
- Set `summary="Fields to correct"` to show field errors in registration order. Give each
  control its full dotted `name` as well as its model binding. Selecting a message opens
  the owning tabs. A refused submit focuses the list unless `:scroll-to-error="false"`.
- Use `@snippet issueContent(path, message)` for repeated row labels. On `pdx-reveal`,
  mount the missing field, then call `focusFormField(root, path)` from `@pdxui/ui/form`.
  Use `validateFormGroup(form, ['contact'])` and `formIssues(form, ['contact'])` for a step.

**Pitfalls**
- With `:source` and `record-id`, add `loading-mode="skeleton"` to reserve the real fields during
  the first read. A refresh keeps the draft editable. The record must be in the current page.
  Handle a failed read with `source.error()` and retry with `source.refresh()`.
- Inside `<pdx-form :form>` a control binds its field through its model, `::value="form.x"`, and a form field
  names it, `:field="form.x"`: a control with only a `name` there is `PDX_REMOVED_FORM` (#128).
- A section in its own component declares the form it sits in, `@form form: Values from parent;`, and binds
  the same way: the form is read when asked, since a child can set up before it (#613).
- A `<pdx-field-group>` written in the PARENT does not prefix the controls of a section component inside
  it: put the group in the section.
- Inside a group a field is bound by its full path, `::value="form['customer.email']"`, and its control's `name`
  is the full path too: select `[name="customer.email"]`.
- With `warnUnsaved`, a save from `@pdx-submit` does not tell the form it succeeded: call `form.reset(saved)`
  before navigating away, or the page asks about work it just saved (recipes: *Do not leave with unsaved work*).
- `:source` + `record-id`: the id is tried as written and then as the number it spells, so
  `record-id="1"` finds `{ id: 1 }`.

- For a custom list outside the form, get the errors with `formIssues(form)` from `@pdxui/core`.
  Import `focusFormField` from `@pdxui/ui/form` and call `focusFormField(host, issue.path)`
  from the issue button. Match the field's full `name`. The helper opens owning tabs
  with mounted content. Mount lazy content first. Use `validateFormGroup(form, paths)`
  for one step and `form.validate()` for the whole form.

**Composes with** `pdx-form-field` (error, touched, warning) · `pdx-field-group` (nested `a.b` paths) ·
`pdx-field-list` (repeating rows) · `pdx-form-actions` (the submit bar) · `pdx-wizard` (steps grouped by form).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `summary` | `summary` | string | `''` | Set a heading to show a navigable error summary above the fields. Empty by default. |
| `form` | — | Record<string, unknown> \| null | `null` | The Form instance (from createForm()). Required. |
| `name` | `name` | string | `''` | Optional name for nested form registration with parent coordinator. |
| `autocomplete` | `autocomplete` | string | `'off'` | HTML autocomplete attribute. |
| `scrollToError` | `scrolltoerror` | boolean | `true` | Focus the summary, or the first invalid field without a summary, on a refused submit. |
| `formClass` | `formclass` | string | `''` | CSS class for the inner <form> element. |
| `save` | — | ((values: Record<string, unknown>) => unknown) \| null | `null` | Saves the values on submit: a promise, through the form's own submit. A rejection whose body names fields, `{ errors: { email: ['Taken'] } }` as a 422 sends it, puts each message on its field; when it resolves, `pdx-submit` fires with `saved`. |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | DataSource for auto-load/save. When set, submit saves via DS, the same way as `save`. |
| `loadingMode` | `loadingmode` | 'none' \| 'skeleton' | `'none'` | With a record ID, mask the actual fields on first read and keep them usable during refresh. |
| `recordId` | `recordid` | string | `''` | Record ID to load from the DataSource. |

**Events:** `pdx-reveal` → `detail: { path: string }` — The selected field could not be focused. Mount or reveal it and use focusFormField.; `pdx-submit` → `detail: { values: Record<string, unknown>; saved?: boolean }` — A submit passed validation: the values, and `saved` when the `save` or the `source` stored them — after they did.; `pdx-submit-error` → `detail: { error: unknown }` — The `save` or the `source` refused the save; the server's field errors are on the fields.

**Renders:** roles `status`

**Slot:** `issueContent` — Content of an error button, for example a row label and the validation message.

**States:** `:state(dirty)` — A value differs from the one the form started from (or was last reset to).; `:state(valid)` — The form's `valid()`: its rules pass on the current values, whether or not a field has shown a message.; `:state(invalid)` — Its last submit was refused, and an error is still there.; `:state(submitting)` — A submit is running (`form.handleSubmit`).

**Parts:** `[data-part="root"]` — The native `<form>`.; `[data-part="summary"]` — The optional list of field errors above the controls.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**1. Prefill / Update Mode** — Simulates loading existing data (e.g. from API) into a form for editing. Click Load User to prefill, edit, then save.

```html
<div class="demo-block">
  <div class="demo-toolbar">
    <button class="pdx-secondary" size="sm" @click="loadUser">Load User #42</button>
    <span :class="prefillStatusClass()" :textContent="prefillStatusText()"></span>
  </div>

  <pdx-form :form="prefillForm" @pdx-submit="savePrefill">
    <div class="form-grid-2">
      <pdx-form-field :field="prefillForm.name" label="Full Name" required>
        <pdx-input name="name" ::value="prefillForm.name" placeholder="Name"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="prefillForm.email" label="Email" required>
        <pdx-input name="email" ::value="prefillForm.email" type="email" placeholder="Email"></pdx-input>
      </pdx-form-field>
    </div>
    <div class="form-grid-2">
      <pdx-form-field :field="prefillForm.role" label="Role">
        <pdx-select name="role" ::value="prefillForm.role" :options="roleOptions" placeholder="Select role"></pdx-select>
      </pdx-form-field>
      <pdx-form-field :field="prefillForm.department" label="Department">
        <pdx-input name="department" ::value="prefillForm.department" placeholder="Engineering"></pdx-input>
      </pdx-form-field>
    </div>
    <pdx-form-field :field="prefillForm.bio" label="Bio">
      <pdx-textarea name="bio" ::value="prefillForm.bio" rows="2" placeholder="Short bio..."></pdx-textarea>
    </pdx-form-field>
    <pdx-form-actions submitLabel="Save Changes" resetLabel="Discard"></pdx-form-actions>
  </pdx-form>
</div>
```

```js
import { createForm, required, email } from '@pdxui/core';

// ─── 1. Prefill / Update Mode ───
const roleOptions = ['Admin', 'Editor', 'Viewer', 'Guest'];

const prefillForm = createForm({ initialValues: { name: '', email: '', role: '', department: '', bio: '' }, validators: { name: [required('Name is required')], email: [required('Email is required'), email('Invalid email')] }, validateOn: 'onBlur' });
let prefillStatus = $signal('No data loaded');

function loadUser() { try { const saved = sessionStorage.getItem('pdx-demo-user42'); if (saved) { prefillForm.reset(JSON.parse(saved)); prefillStatus = 'Loaded saved data'; return; } } catch {} const mockUser = { name: 'Jane Cooper', email: 'jane.cooper@acme.com', role: 'Editor', department: 'Engineering', bio: 'Senior frontend developer with 8 years of experience.' }; prefillForm.reset(mockUser); prefillStatus = 'Loaded user #42 (mock)'; }
function savePrefill() { const values = prefillForm.getValues(); sessionStorage.setItem('pdx-demo-user42', JSON.stringify(values)); prefillForm.reset(values); prefillStatus = 'Saved at ' + new Date().toLocaleTimeString(); }
function prefillStatusText() { return prefillStatus; }
function prefillStatusClass() { return 'form-status-badge' + (prefillStatus !== 'No data loaded' ? ' active' : ''); }
```

**2. Validation i18n** — Switch language to see validation messages change. Uses `setValidationLocale()` with a custom resolver.

```html
<div class="demo-block">
  <div class="demo-toolbar">
    <button size="sm" :class="langBtnEn()" @click="setLang('en')">English</button>
    <button size="sm" :class="langBtnIt()" @click="setLang('it')">Italiano</button>
    <button size="sm" :class="langBtnDe()" @click="setLang('de')">Deutsch</button>
  </div>

  <pdx-form :form="i18nForm">
    <div class="form-grid-2">
      <pdx-form-field :field="i18nForm.username" label="Username" required>
        <pdx-input name="username" ::value="i18nForm.username" placeholder="min 3 chars"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="i18nForm.email" label="Email" required>
        <pdx-input name="email" ::value="i18nForm.email" type="email" placeholder="name@example.com"></pdx-input>
      </pdx-form-field>
    </div>
    <pdx-form-field :field="i18nForm.age" label="Age" required>
      <pdx-number-input name="age" ::value="i18nForm.age" :min="0" :max="150"></pdx-number-input>
    </pdx-form-field>
    <button type="submit" class="pdx-primary" size="sm">Validate</button>
  </pdx-form>
</div>
```

```js
import { createForm, setValidationLocale, required, minLength, email, min } from '@pdxui/core';

// ─── 2. Validation i18n ───
const translations = { en: { 'validation.required': '{field} is required', 'validation.email': 'Invalid email address', 'validation.minLength': 'Must be at least {min} characters', 'validation.min': 'Must be at least {min}' }, it: { 'validation.required': '{field} è obbligatorio', 'validation.email': 'Indirizzo email non valido', 'validation.minLength': 'Minimo {min} caratteri', 'validation.min': 'Deve essere almeno {min}' }, de: { 'validation.required': '{field} ist erforderlich', 'validation.email': 'Ungültige E-Mail-Adresse', 'validation.minLength': 'Mindestens {min} Zeichen', 'validation.min': 'Muss mindestens {min} sein' } };

let currentLang = $signal('en');

function setLang(lang) { currentLang = lang; const dict = translations[lang] || translations.en; setValidationLocale((key, params) => { const tmpl = dict[key]; if (!tmpl) return undefined; const merged = Object.assign({ field: 'This field' }, params || {}); return tmpl.replace(/\{(\w+)\}/g, (_, k) => String(merged[k] ?? k)); }); i18nForm.validate(); }
function langBtnEn() { return currentLang === 'en' ? 'pdx-primary' : 'pdx-outline'; }
function langBtnIt() { return currentLang === 'it' ? 'pdx-primary' : 'pdx-outline'; }
function langBtnDe() { return currentLang === 'de' ? 'pdx-primary' : 'pdx-outline'; }

const i18nForm = createForm({ initialValues: { username: '', email: '', age: 0 }, validators: { username: [required('validation.required'), minLength(3, 'validation.minLength')], email: [required('validation.required'), email('validation.email')], age: [min(1, 'validation.min')] }, validateOn: 'onChange' });

setLang('en');
```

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

**4. Field Arrays (Dynamic Rows)** — Add/remove line items dynamically. Realistic scenario: invoice with products. Uses `createFieldArray()` with stable keyed items.

```html
<div class="demo-block">
  <h4 class="pdx-txt-small pdx-weight-semibold">Invoice Line Items</h4>

  <div class="field-array-header">
    <span class="fa-col-product">Product</span>
    <span class="fa-col-qty">Qty</span>
    <span class="fa-col-price">Price</span>
    <span class="fa-col-action"></span>
  </div>
  <div class="field-array-rows" :ref="lineItemRows"></div>

  <div class="field-array-footer">
    <button class="pdx-outline" size="sm" :ref="addLineButton" @click="addLineItem">+ Add Line Item</button>
    <span class="pdx-txt-small pdx-ink-muted" :textContent="lineItemCount()"></span>
    <span class="fa-total pdx-weight-semibold" :textContent="lineItemTotal()"></span>
  </div>

  <pre class="pdx-txt-mono form-values" :textContent="lineItemsJson()"></pre>
</div>
```

```js
import { createFieldArray, onMount } from '@pdxui/core';

// ─── 4. Field Arrays (Invoice Line Items) ───
const lineItems = createFieldArray([{ product: 'Widget Pro', qty: 2, price: 49.99 }, { product: 'Cable USB-C', qty: 5, price: 12.50 }]);

function addLineItem() { lineItems.append({ product: '', qty: 1, price: 0 }); renderLineItems(); }

// A row's fields and its remove button are named after its line; after a removal focus goes to the
// first field of the row now in that place, else of the last row, else to "+ Add Line Item".
function removeLineItem(idx) { lineItems.remove(idx); renderLineItems(idx); }

let lineItemRows = $signal(null);
let addLineButton = $signal(null);

function renderLineItems(focusRow?: number) { requestAnimationFrame(() => { const container = lineItemRows; if (!container) return; container.innerHTML = ''; const items = lineItems.items(); items.forEach((item, idx) => { const n = idx + 1; const row = document.createElement('div'); row.className = 'field-array-row'; const pInput = document.createElement('input'); pInput.className = 'pdx-input'; pInput.placeholder = 'Product name'; pInput.setAttribute('aria-label', 'Product, line ' + n); pInput.value = item.value.product || ''; pInput.addEventListener('input', () => { item.value.product = pInput.value; }); const qInput = document.createElement('input'); qInput.className = 'pdx-input'; qInput.type = 'number'; qInput.setAttribute('aria-label', 'Quantity, line ' + n); qInput.value = String(item.value.qty || 1); qInput.style.textAlign = 'center'; qInput.addEventListener('input', () => { item.value.qty = Number(qInput.value) || 0; }); const prInput = document.createElement('input'); prInput.className = 'pdx-input'; prInput.type = 'number'; prInput.step = '0.01'; prInput.setAttribute('aria-label', 'Price, line ' + n); prInput.value = (item.value.price || 0).toFixed(2); prInput.style.textAlign = 'right'; prInput.addEventListener('input', () => { item.value.price = Number(prInput.value) || 0; }); const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pdx-ghost'; btn.setAttribute('size', 'sm'); btn.style.padding = '4px'; btn.textContent = '×'; btn.setAttribute('aria-label', 'Remove line ' + n); btn.addEventListener('click', () => { removeLineItem(idx); }); row.appendChild(pInput); row.appendChild(qInput); row.appendChild(prInput); row.appendChild(btn); container.appendChild(row); }); if (typeof focusRow === 'number') { const rows = container.querySelectorAll('.field-array-row'); const target = rows[Math.min(focusRow, rows.length - 1)]; const first = target ? target.querySelector('input') : addLineButton; if (first) first.focus(); } }); }
function lineItemCount() { return lineItems.length() + ' item(s)'; }
function lineItemTotal() { const items = lineItems.items(); let total = 0; for (const it of items) { total += (it.value.qty || 0) * (it.value.price || 0); } return 'Total: ' + new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(total); }
function lineItemsJson() { const items = lineItems.items(); return JSON.stringify(items.map(i => i.value), null, 2); }

onMount(renderLineItems);
```

**5. Async Validation** — Username availability check with debounce. Simulates an API call (500ms delay).

```html
<div class="demo-block">
  <pdx-form :form="asyncForm">
    <pdx-form-field :field="asyncForm.username" label="Username" required>
      <pdx-input name="username" ::value="asyncForm.username" placeholder="Try 'admin' or 'root'..."></pdx-input>
    </pdx-form-field>
    <pdx-form-field :field="asyncForm.email" label="Email" required>
      <pdx-input name="email" ::value="asyncForm.email" type="email" placeholder="Also async-checked"></pdx-input>
    </pdx-form-field>
  </pdx-form>
  <p class="pdx-txt-small pdx-ink-muted" style="margin-top: var(--pdx-space-sm)">
    Reserved names: <code>admin</code>, <code>root</code>, <code>test</code>. Try them to see async error.
  </p>
</div>
```

```js
import { createForm, required, minLength, email } from '@pdxui/core';

// ─── 5. Async Validation ───
const reservedNames = ['admin', 'root', 'test', 'superuser'];

const asyncForm = createForm({ initialValues: { username: '', email: '' }, validators: { username: [required('Username is required'), minLength(3, 'Min 3 characters')], email: [required('Email is required'), email('Invalid email')] }, asyncValidators: { username: async (val) => { await new Promise(r => setTimeout(r, 500)); if (reservedNames.includes(val.toLowerCase())) return `"${val}" is already taken`; return undefined; } }, validateOn: 'onBlur' });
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

**7. Nested Forms (Coordinator)** — Parent form with child sub-forms. `FormCoordinator` validates and submits all together.

```html
<div class="demo-block">
  <div class="nested-header">
    <h4 class="pdx-txt-small pdx-weight-semibold">Order Form</h4>
    <div class="demo-toolbar">
      <button class="pdx-primary" size="sm" @click="submitAllNested">Submit Order</button>
      <span :class="nestedStatusClass()" :textContent="nestedStatusText()"></span>
    </div>
  </div>

  <div class="nested-forms">
    <div class="nested-card">
      <h5 class="pdx-txt-small pdx-weight-medium">Customer Info</h5>
      <pdx-form :form="customerForm" name="customer">
        <pdx-form-field :field="customerForm.name" label="Name" required>
          <pdx-input name="name" ::value="customerForm.name" placeholder="Customer name"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="customerForm.email" label="Email" required>
          <pdx-input name="email" ::value="customerForm.email" type="email" placeholder="Email"></pdx-input>
        </pdx-form-field>
      </pdx-form>
    </div>

    <div class="nested-card">
      <h5 class="pdx-txt-small pdx-weight-medium">Shipping</h5>
      <pdx-form :form="shippingForm" name="shipping">
        <pdx-form-field :field="shippingForm.address" label="Address" required>
          <pdx-input name="address" ::value="shippingForm.address" placeholder="Street address"></pdx-input>
        </pdx-form-field>
        <div class="form-grid-2">
          <pdx-form-field :field="shippingForm.city" label="City" required>
            <pdx-input name="city" ::value="shippingForm.city" placeholder="City"></pdx-input>
          </pdx-form-field>
          <pdx-form-field :field="shippingForm.zip" label="ZIP" required>
            <pdx-input name="zip" ::value="shippingForm.zip" placeholder="ZIP code"></pdx-input>
          </pdx-form-field>
        </div>
      </pdx-form>
    </div>
  </div>
</div>
```

```js
import { createForm, createFormCoordinator, required, email } from '@pdxui/core';

// ─── 7. Nested Forms (Coordinator) ───
const coordinator = createFormCoordinator();

const customerForm = createForm({ initialValues: { name: '', email: '' }, validators: { name: [required('Name is required')], email: [required('Email is required'), email('Invalid email')] } });
const shippingForm = createForm({ initialValues: { address: '', city: '', zip: '' }, validators: { address: [required('Address is required')], city: [required('City is required')], zip: [required('ZIP is required')] } });
let nestedStatus = $signal('Ready');

function submitAllNested() { coordinator.validateAll().then(valid => { nestedStatus = valid ? 'All valid — order submitted!' : 'Fix errors above'; }); }
function nestedStatusText() { return nestedStatus; }
function nestedStatusClass() { return 'form-status-badge' + (nestedStatus.includes('submitted') ? ' success' : nestedStatus.includes('Fix') ? ' error' : ''); }

coordinator.register('customer', customerForm);
coordinator.register('shipping', shippingForm);
```

**1. Order Edit (JSON Schema with Nested DTO)** — 100% generated from JSON. Nested objects (`type: 'group'`), arrays (`type: 'list'`), sections, custom validators (`type: 'custom'`), field descriptions — all declarative. Click Submit to see validation on Customer name/email and the custom "ORD-" check.

```js
const orderSchema = {
  fields: [
    // Custom validator: must start with ORD-
    { name: 'orderNumber', type: 'text', label: 'Order #', required: true, size: 4, section: 'order',
      validators: [{ type: 'custom', validate: v => !String(v).startsWith('ORD-') ? 'Must start with ORD-' : undefined }] },
    { name: 'date', type: 'date', label: 'Date', size: 4, section: 'order', default: '2026-04-07' },
    { name: 'status', type: 'select', label: 'Status', size: 4, section: 'order',
      options: ['Draft', 'Confirmed', 'Shipped', 'Delivered'] },
    // Nested object → type: 'group'
    { name: 'customer', type: 'group', label: 'Customer', section: 'customer', fields: [
      { name: 'name', type: 'text', label: 'Name', required: true, size: 6 },
      { name: 'email', type: 'email', label: 'Email', required: true, size: 6, validators: [{ type: 'email' }] },
      { name: 'phone', type: 'tel', label: 'Phone', size: 6, description: 'Include country code' },
      { name: 'company', type: 'text', label: 'Company', size: 6 },
    ]},
    // Array of objects → type: 'list'
    { name: 'items', type: 'list', label: 'Line Items', section: 'items',
      itemFields: [
        { name: 'product', type: 'text', label: 'Product' },
        { name: 'qty', type: 'number', label: 'Qty' },
        { name: 'price', type: 'number', label: 'Unit Price' },
      ],
      itemDefault: { product: '', qty: 1, price: 0 },
      default: [
        { product: 'Widget Pro', qty: 2, price: 29.99 },
        { product: 'Gadget X', qty: 1, price: 49.99 },
      ],
    },
    // Another nested object
    { name: 'shipping', type: 'group', label: 'Shipping Address', section: 'shipping', fields: [
      { name: 'street', type: 'text', label: 'Street', size: 12 },
      { name: 'city', type: 'text', label: 'City', size: 4 },
      { name: 'state', type: 'text', label: 'State', size: 4 },
      { name: 'zip', type: 'text', label: 'ZIP', size: 4 },
    ]},
    { name: 'notes', type: 'textarea', label: 'Order Notes', section: 'shipping', hint: 'Special instructions' },
  ],
  sections: [
    { name: 'order', label: 'Order Details' },
    { name: 'customer', label: 'Customer' },
    { name: 'items', label: 'Line Items' },
    { name: 'shipping', label: 'Shipping', collapsible: true },
  ],
  layout: 'grid',
  columns: 12,
};
```

```html
<div class="demo-block">
      <pdx-form-template :schema="orderSchema"></pdx-form-template>

      <div class="form-output">
        <strong>Schema fields:</strong> 3 flat + 2 groups (customer 4 fields, shipping 4 fields) + 1 list (items 3 columns) + notes
      </div>
    </div>

    @raw {<details class="source-block"><summary>JSON Schema</summary><pre class="pdx-txt-mono"><code>const orderSchema = {
  fields: [
    // Custom validator: must start with ORD-
    { name: 'orderNumber', type: 'text', label: 'Order #', required: true, size: 4, section: 'order',
      validators: [{ type: 'custom', validate: v =&gt; !String(v).startsWith('ORD-') ? 'Must start with ORD-' : undefined }] },
    { name: 'date', type: 'date', label: 'Date', size: 4, section: 'order', default: '2026-04-07' },
    { name: 'status', type: 'select', label: 'Status', size: 4, section: 'order',
      options: ['Draft', 'Confirmed', 'Shipped', 'Delivered'] },
    // Nested object → type: 'group'
    { name: 'customer', type: 'group', label: 'Customer', section: 'customer', fields: [
      { name: 'name', type: 'text', label: 'Name', required: true, size: 6 },
      { name: 'email', type: 'email', label: 'Email', required: true, size: 6, validators: [{ type: 'email' }] },
      { name: 'phone', type: 'tel', label: 'Phone', size: 6, description: 'Include country code' },
      { name: 'company', type: 'text', label: 'Company', size: 6 },
    ]},
    // Array of objects → type: 'list'
    { name: 'items', type: 'list', label: 'Line Items', section: 'items',
      itemFields: [
        { name: 'product', type: 'text', label: 'Product' },
        { name: 'qty', type: 'number', label: 'Qty' },
        { name: 'price', type: 'number', label: 'Unit Price' },
      ],
      itemDefault: { product: '', qty: 1, price: 0 },
      default: [
        { product: 'Widget Pro', qty: 2, price: 29.99 },
        { product: 'Gadget X', qty: 1, price: 49.99 },
      ],
    },
    // Another nested object
    { name: 'shipping', type: 'group', label: 'Shipping Address', section: 'shipping', fields: [
      { name: 'street', type: 'text', label: 'Street', size: 12 },
      { name: 'city', type: 'text', label: 'City', size: 4 },
      { name: 'state', type: 'text', label: 'State', size: 4 },
      { name: 'zip', type: 'text', label: 'ZIP', size: 4 },
    ]},
    { name: 'notes', type: 'textarea', label: 'Order Notes', section: 'shipping', hint: 'Special instructions' },
  ],
  sections: [
    { name: 'order', label: 'Order Details' },
    { name: 'customer', label: 'Customer' },
    { name: 'items', label: 'Line Items' },
    { name: 'shipping', label: 'Shipping', collapsible: true },
  ],
  layout: 'grid',
  columns: 12,
};</code></pre></details>}
```

```js
// ─── 1. Order Schema (JSON-driven) ───
const orderSchema = {
  fields: [
    { name: 'orderNumber', type: 'text', label: 'Order #', required: true, size: 4, section: 'order', default: 'ORD-1001',
      validators: [{ type: 'custom', validate: (v) => typeof v === 'string' && !v.startsWith('ORD-') ? 'Must start with ORD-' : undefined }] },
    { name: 'date', type: 'date', label: 'Date', size: 4, section: 'order', default: '2026-04-07' },
    { name: 'status', type: 'select', label: 'Status', size: 4, section: 'order', options: ['Draft', 'Confirmed', 'Shipped', 'Delivered'], default: 'Draft' },
    { name: 'customer', type: 'group', label: 'Customer', section: 'customer', fields: [
      { name: 'name', type: 'text', label: 'Full Name', required: true, size: 6 },
      { name: 'email', type: 'email', label: 'Email', required: true, size: 6, validators: [{ type: 'email' }] },
      { name: 'phone', type: 'tel', label: 'Phone', size: 6, placeholder: '+1 (555) 000-0000', description: 'Include country code' },
      { name: 'company', type: 'text', label: 'Company', size: 6 },
    ]},
    { name: 'items', type: 'list', label: 'Line Items', section: 'items', itemFields: [
      { name: 'product', type: 'text', label: 'Product', required: true },
      { name: 'qty', type: 'number', label: 'Qty' },
      { name: 'price', type: 'number', label: 'Unit Price' },
    ], itemDefault: { product: '', qty: 1, price: 0 }, default: [
      { product: 'Widget Pro', qty: 2, price: 29.99 },
      { product: 'Gadget X', qty: 1, price: 49.99 },
    ]},
    { name: 'shipping', type: 'group', label: 'Shipping Address', section: 'shipping', fields: [
      { name: 'street', type: 'text', label: 'Street', size: 12 },
      { name: 'city', type: 'text', label: 'City', size: 4 },
      { name: 'state', type: 'text', label: 'State', size: 4 },
      { name: 'zip', type: 'text', label: 'ZIP', size: 4 },
    ]},
    { name: 'notes', type: 'textarea', label: 'Order Notes', section: 'shipping', hint: 'Special delivery instructions' },
  ],
  sections: [
    { name: 'order', label: 'Order Details' },
    { name: 'customer', label: 'Customer' },
    { name: 'items', label: 'Line Items' },
    { name: 'shipping', label: 'Shipping', collapsible: true },
  ],
  layout: 'grid',
  columns: 12,
};
```

**2. Declarative Composition (Template)** — Same nested DTO, but composed declaratively in the template with `<pdx-field-group>`. A field inside `<pdx-field-group name="customer">` is bound by its full path, `::value="form['customer.email']"`.

```html
<div class="demo-block">
  <pdx-form :form="declForm" @pdx-submit="saveDeclForm">
    <div class="form-grid">
      <pdx-form-field :field="declForm.orderNumber" label="Order #" required>
        <pdx-input name="orderNumber" ::value="declForm.orderNumber"></pdx-input>
      </pdx-form-field>
    </div>

    <pdx-field-group name="customer" label="Customer">
      <div class="form-grid">
        <pdx-form-field :field="declForm['customer.name']" label="Name" required>
          <pdx-input name="customer.name" ::value="declForm['customer.name']" placeholder="Full name"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="declForm['customer.email']" label="Email" required>
          <pdx-input name="customer.email" ::value="declForm['customer.email']" type="email" placeholder="email@company.com"></pdx-input>
        </pdx-form-field>
      </div>
    </pdx-field-group>

    <pdx-field-group name="shipping" label="Shipping Address">
      <div class="form-grid-3">
        <pdx-form-field :field="declForm['shipping.street']" label="Street">
          <pdx-input name="shipping.street" ::value="declForm['shipping.street']"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="declForm['shipping.city']" label="City">
          <pdx-input name="shipping.city" ::value="declForm['shipping.city']"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="declForm['shipping.zip']" label="ZIP">
          <pdx-input name="shipping.zip" ::value="declForm['shipping.zip']"></pdx-input>
        </pdx-form-field>
      </div>
    </pdx-field-group>

    <pdx-form-actions submitLabel="Save Order" resetLabel="Reset"></pdx-form-actions>
  </pdx-form>

  <div class="form-output">
    <div class="form-status">
      <span :class="declDirtyClass()" :textContent="declDirtyText()"></span>
      <span :class="declValidClass()" :textContent="declValidText()"></span>
    </div>
    <strong>getValues():</strong>
    <pre class="form-json" :textContent="declValuesJson()"></pre>
  </div>
</div>
```

```js
import { createForm, required, email } from '@pdxui/core';

// ─── 2. Declarative Composition ───
const declForm = createForm({
  initialValues: {
    orderNumber: 'ORD-042',
    customer: { name: 'Jane Doe', email: 'jane@acme.com' },
    shipping: { street: '123 Main St', city: 'New York', zip: '10001' },
  },
  validators: {
    'orderNumber': [required('Order number is required')],
    'customer.name': [required('Name is required')],
    'customer.email': [required('Email is required'), email('Invalid email')],
  },
});

function saveDeclForm() { declForm.validate(); }
function declDirtyText() { return 'Dirty: ' + (declForm.dirty() ? 'Yes' : 'No'); }
function declDirtyClass() { return 'form-status-badge' + (declForm.dirty() ? ' active' : ''); }
function declValidText() { return 'Valid: ' + (declForm.valid() ? 'Yes' : 'No'); }
function declValidClass() { return 'form-status-badge' + (declForm.valid() ? ' success' : ' error'); }
function declValuesJson() { const d = declForm.dirty(); return JSON.stringify(declForm.getValues(), null, 2); }
```

**3. Wizard Layout** — `layout: 'wizard'` turns sections into the steps of a `<pdx-wizard>`. Each step validates before advancing; the last step's button submits. Click a completed step to go back, or drive it with `next()`, `prev()` and `goTo(n)`.

```html
<div class="demo-block">
  <pdx-form-template :schema="wizardSchema"></pdx-form-template>
</div>
```

```js
// ─── 3. Wizard Schema ───
const wizardSchema = {
  fields: [
    { name: 'firstName', type: 'text', label: 'First Name', required: true, size: 6, section: 'personal' },
    { name: 'lastName', type: 'text', label: 'Last Name', required: true, size: 6, section: 'personal' },
    { name: 'email', type: 'email', label: 'Email', required: true, section: 'personal', validators: [{ type: 'email' }] },
    { name: 'company', type: 'text', label: 'Company', section: 'work' },
    { name: 'role', type: 'text', label: 'Role', section: 'work' },
    { name: 'plan', type: 'select', label: 'Plan', section: 'preferences', options: ['Free', 'Pro', 'Enterprise'], default: 'Free' },
    { name: 'newsletter', type: 'checkbox', label: 'Subscribe to newsletter', section: 'preferences', default: true },
  ],
  sections: [
    { name: 'personal', label: 'Personal Info' },
    { name: 'work', label: 'Work Details' },
    { name: 'preferences', label: 'Preferences' },
  ],
  layout: 'wizard',
  columns: 12,
};
```

**4. Display Modes** — Field groups and lists support `display="panel"` (collapsible) and `display="dialog"` (edit in modal). Below: panel groups with collapsible sections.

```html
<div class="demo-block">
  <pdx-form :form="displayForm">
    <pdx-form-field :field="displayForm.name" label="Full Name" required>
      <pdx-input name="name" ::value="displayForm.name"></pdx-input>
    </pdx-form-field>

    <pdx-field-group name="address" label="Address" display="panel">
      <div class="form-grid-3">
        <pdx-form-field :field="displayForm['address.street']" label="Street">
          <pdx-input name="address.street" ::value="displayForm['address.street']"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="displayForm['address.city']" label="City">
          <pdx-input name="address.city" ::value="displayForm['address.city']"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="displayForm['address.zip']" label="ZIP">
          <pdx-input name="address.zip" ::value="displayForm['address.zip']"></pdx-input>
        </pdx-form-field>
      </div>
    </pdx-field-group>

    <pdx-field-group name="billing" label="Billing Info" display="panel" collapsed>
      <div class="form-grid">
        <pdx-form-field :field="displayForm['billing.card']" label="Card Number">
          <pdx-input name="billing.card" ::value="displayForm['billing.card']" placeholder="**** **** **** ****"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :field="displayForm['billing.expiry']" label="Expiry">
          <pdx-input name="billing.expiry" ::value="displayForm['billing.expiry']" placeholder="MM/YY"></pdx-input>
        </pdx-form-field>
      </div>
    </pdx-field-group>
  </pdx-form>
</div>
```

```js
import { createForm, required } from '@pdxui/core';

// ─── 4. Display Modes Form ───
const displayForm = createForm({
  initialValues: {
    name: 'Alex Smith',
    address: { street: '456 Oak Ave', city: 'Chicago', zip: '60601' },
    billing: { card: '', expiry: '' },
  },
  validators: {
    'name': [required()],
  },
});
```

**5. JSON vs Declarative**

```html
<div class="comparison-table">
  <div class="cmp-header"><span>Aspect</span><span>JSON Schema</span><span>Declarative Template</span></div>
  <div class="cmp-row"><span>Best for</span><span>Backend-driven, dynamic forms</span><span>Known, static forms</span></div>
  <div class="cmp-row"><span>Nested objects</span><span><code>type: 'group'</code></span><span><code>&lt;pdx-field-group&gt;</code></span></div>
  <div class="cmp-row"><span>Arrays</span><span><code>type: 'list'</code></span><span><code>&lt;pdx-field-list&gt;</code></span></div>
  <div class="cmp-row"><span>Validation</span><span><code>required: true, validators: [...]</code></span><span><code>validators: { 'path': [...] }</code></span></div>
  <div class="cmp-row"><span>Layout</span><span>Grid columns via <code>size</code></span><span>CSS classes in template</span></div>
  <div class="cmp-row"><span>Sections</span><span><code>sections: [...]</code></span><span><code>&lt;pdx-form-section&gt;</code></span></div>
  <div class="cmp-row"><span>Compiler binding</span><span>N/A (runtime)</span><span>Auto (:value, @change, @blur)</span></div>
  <div class="cmp-row"><span>Wizard</span><span><code>layout: 'wizard'</code></span><span>Manual step logic</span></div>
  <div class="cmp-row"><span>Display modes</span><span>Planned</span><span><code>display="panel|dialog"</code></span></div>
</div>
```

**1. Basic Form (Bound Through the Model)** — Bind each control to its field with `::value="form.field"`: the binding writes the field through the control's `value-change`, marks the control invalid or required, and touches the field when the control is left.

```html
<div class="demo-block">
  <pdx-form :form="basicForm" @pdx-submit="saveBasic">
    <pdx-form-field :field="basicForm.name" label="Full Name" required>
      <pdx-input name="name" ::value="basicForm.name" placeholder="John Doe"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.email" label="Email" required>
      <pdx-input name="email" ::value="basicForm.email" type="email" placeholder="john@example.com"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.bio" label="Bio">
      <pdx-textarea name="bio" ::value="basicForm.bio" placeholder="Tell us about yourself..." rows="3"></pdx-textarea>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.notifications" label="">
      <pdx-switch name="notifications" ::checked="basicForm.notifications" label="Email notifications"></pdx-switch>
    </pdx-form-field>

    <pdx-form-actions submitLabel="Save Profile" resetLabel="Reset"></pdx-form-actions>
  </pdx-form>

  <div class="form-status">
    <span :class="basicDirtyClass()" :textContent="basicDirtyText()"></span>
    <span :class="basicValidClass()" :textContent="basicValidText()"></span>
    <span class="form-status-badge" :textContent="basicStateText()"></span>
  </div>
</div>
```

```js
// Helper functions for template — :textContent="${fn}" binds reactively via the template engine.
// Each helper includes the label text so the binding is a simple function reference (no arrow wrapper).
function basicDirtyText() { return 'Dirty: ' + (basicForm.dirty() ? 'Yes' : 'No'); }

function basicValidText() { return 'Valid: ' + (basicForm.valid() ? 'Yes' : 'No'); }
function basicStateText() { return 'State: ' + basicForm.state(); }
function basicDirtyClass() { return 'form-status-badge' + (basicForm.dirty() ? ' active' : ''); }
function basicValidClass() { return 'form-status-badge' + (basicForm.valid() ? ' success' : ' error'); }

// ─── 1. Basic Form (via @form rune) ───
@form basicForm: {
  name: string { required },
  email: string { required, email },
  bio?: string,
  notifications: boolean
}

// Submit through the form: validates, and the State badge above shows submitting → success.
// The save is simulated — a real app awaits its API here.
const saveBasic = basicForm.handleSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 400));
});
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

**2. Nested DTO (Field Groups)** — `<pdx-field-group name="customer">` scopes child fields to a nested object. Set `summary` to a heading to list errors above the fields. Try an invalid email and a long street address, then choose an error to return to its tab. A field inside it is bound by its full path, `::value="form['customer.email']"`.

```html
<div class="demo-block">
  <pdx-form :form="nestedForm" summary="Fields to correct" :save="saveOrder">
    <pdx-form-field :field="nestedForm.orderNumber" label="Order Number" required>
      <pdx-input name="orderNumber" ::value="nestedForm.orderNumber" placeholder="ORD-001"></pdx-input>
    </pdx-form-field>

    <pdx-tabs label="Order details" value="customer">
      <div class="pdx-tabs" role="tablist">
        <button type="button" class="pdx-tab" data-tab="customer">Customer</button>
        <button type="button" class="pdx-tab" data-tab="shipping">Shipping</button>
      </div>
      <div data-tab-panel="customer">
          <pdx-field-group name="customer" label="Customer">
            <pdx-form-field :field="nestedForm['customer.name']" label="Name" required>
              <pdx-input name="customer.name" ::value="nestedForm['customer.name']" placeholder="Jane Doe"></pdx-input>
            </pdx-form-field>
            <pdx-form-field :field="nestedForm['customer.email']" label="Email" required>
              <pdx-input name="customer.email" ::value="nestedForm['customer.email']" type="email" placeholder="jane@test.com"></pdx-input>
            </pdx-form-field>
          </pdx-field-group>
      </div>
      <div data-tab-panel="shipping">
          <pdx-field-group name="shipping" label="Shipping Address">
            <pdx-form-field :field="nestedForm['shipping.street']" label="Street" hint="Up to 60 characters">
              <pdx-textarea name="shipping.street" ::value="nestedForm['shipping.street']" placeholder="123 Main St"></pdx-textarea>
            </pdx-form-field>
            <pdx-form-field :field="nestedForm['shipping.city']" label="City">
              <pdx-input name="shipping.city" ::value="nestedForm['shipping.city']" placeholder="New York"></pdx-input>
            </pdx-form-field>
            <pdx-form-field :field="nestedForm['shipping.zip']" label="ZIP">
              <pdx-input name="shipping.zip" ::value="nestedForm['shipping.zip']" placeholder="10001"></pdx-input>
            </pdx-form-field>
          </pdx-field-group>
      </div>
    </pdx-tabs>

    <pdx-form-actions submitLabel="Save Order" resetLabel="Reset"></pdx-form-actions>
    <span role="status">@if (nestedForm.state() === 'success' && !nestedForm.dirty()) {Order saved in this preview}</span>
  </pdx-form>

  <div class="form-status">
    <span :class="nestedDirtyClass()" :textContent="nestedDirtyText()"></span>
    <span :class="nestedValidClass()" :textContent="nestedValidText()"></span>
  </div>

  <div class="form-values">
    <strong>getValues():</strong>
    <pre :textContent="nestedValuesJson()"></pre>
  </div>
</div>
```

```js
import { createForm, required, email, maxLength, onDestroy } from '@pdxui/core';

// ─── 2. Nested DTO (Field Groups) ───
const nestedForm = createForm({
  initialValues: {
    orderNumber: 'ORD-001',
    customer: { name: 'Jane Doe', email: 'jane@test.com' },
    shipping: { street: '', city: '', zip: '' },
  },
  validators: {
    'shipping.street': [maxLength(60, 'Use up to 60 characters for the street')],
    'orderNumber': [required('Order number is required')],
    'customer.name': [required('Customer name is required')],
    'customer.email': [required('Email is required'), email('Invalid email')],
  },
});

onDestroy(() => nestedForm.dispose());

// An in-memory destination for the demo. No customer data leaves the preview.
const orders = new Map();
async function saveOrder(values) {
  orders.set(values.orderNumber, values);
}
function nestedDirtyText() { return 'Dirty: ' + (nestedForm.dirty() ? 'Yes' : 'No'); }
function nestedDirtyClass() { return 'form-status-badge' + (nestedForm.dirty() ? ' active' : ''); }
function nestedValidText() { return 'Valid: ' + (nestedForm.valid() ? 'Yes' : 'No'); }
function nestedValidClass() { return 'form-status-badge' + (nestedForm.valid() ? ' success' : ' error'); }
function nestedValuesJson() { const v = nestedForm.dirty(); return JSON.stringify(nestedForm.getValues(), null, 2); }
```

**3. Validation Modes** — `validateOn` controls when validation runs: `onBlur` (default), `onChange`, or `onSubmit`.

```html
<div class="demo-grid">
  <div class="demo-card">
    <h3 class="pdx-txt-small pdx-weight-semibold">onBlur (default)</h3>
    <pdx-form :form="blurForm">
      <pdx-form-field :field="blurForm.email" label="Email" required>
        <pdx-input name="email" ::value="blurForm.email" placeholder="Validate on blur"></pdx-input>
      </pdx-form-field>
    </pdx-form>
  </div>

  <div class="demo-card">
    <h3 class="pdx-txt-small pdx-weight-semibold">onChange</h3>
    <pdx-form :form="changeForm">
      <pdx-form-field :field="changeForm.email" label="Email" required>
        <pdx-input name="email" ::value="changeForm.email" placeholder="Validate on change"></pdx-input>
      </pdx-form-field>
    </pdx-form>
  </div>

  <div class="demo-card">
    <h3 class="pdx-txt-small pdx-weight-semibold">onSubmit</h3>
    <pdx-form :form="submitForm">
      <pdx-form-field :field="submitForm.email" label="Email" required>
        <pdx-input name="email" ::value="submitForm.email" placeholder="Validate on submit"></pdx-input>
      </pdx-form-field>
      <button type="submit" class="pdx-primary" size="sm">Submit</button>
    </pdx-form>
  </div>
</div>
```

```js
import { createForm, required, email } from '@pdxui/core';

// ─── 3. Validation Modes ───
const blurForm = createForm({
  initialValues: { email: '' },
  validators: { email: [required('Email is required'), email('Invalid email')] },
  validateOn: 'onBlur',
});

const changeForm = createForm({
  initialValues: { email: '' },
  validators: { email: [required('Email is required'), email('Invalid email')] },
  validateOn: 'onChange',
});

const submitForm = createForm({
  initialValues: { email: '' },
  validators: { email: [required('Email is required'), email('Invalid email')] },
  validateOn: 'onSubmit',
});
```

**4. Warning Rules (Non-Blocking)** — Warnings are yellow hints that don't block submission. Useful for "are you sure?" patterns.

```html
<div class="demo-block">
  <pdx-form :form="warningForm">
    <pdx-form-field :field="warningForm.price" label="Price" required>
      <pdx-number-input name="price" ::value="warningForm.price" placeholder="Enter price"></pdx-number-input>
    </pdx-form-field>
    <pdx-form-actions submitLabel="Save" resetLabel=""></pdx-form-actions>
  </pdx-form>
  <p class="pdx-txt-small pdx-ink-muted" style="margin-top: var(--pdx-space-sm)">
    Try entering a price above 1000 — a warning appears but submit still works.
  </p>
</div>
```

```js
import { createForm, required, min } from '@pdxui/core';

// ─── 4. Warning Form ───
const warningForm = createForm({
  initialValues: { price: 0 },
  validators: { price: [required('Price is required'), min(1, 'Must be at least 1')] },
  warnings: { price: [(v) => typeof v === 'number' && v > 1000 ? 'Price seems high — are you sure?' : undefined] },
});
```

**5. Programmatic Form (Code API)** — Create forms entirely in code with `createForm()`. Full control over fields, validation, and save behavior.

```html
<div class="demo-block">
  <pdx-form :form="codeForm">
    <pdx-form-field :field="codeForm.username" label="Username" required>
      <pdx-input name="username" ::value="codeForm.username" placeholder="Choose a username"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="codeForm.age" label="Age">
      <pdx-number-input name="age" ::value="codeForm.age" :min="0" :max="150"></pdx-number-input>
    </pdx-form-field>

    <pdx-form-field :field="codeForm.role" label="Role">
      <pdx-select name="role" ::value="codeForm.role" :options="roleOptions" placeholder="Select role"></pdx-select>
    </pdx-form-field>

    <pdx-form-field :field="codeForm.agree" label="">
      <pdx-checkbox name="agree" ::checked="codeForm.agree" label="I agree to the terms"></pdx-checkbox>
    </pdx-form-field>

    <pdx-form-actions submitLabel="Create Account"></pdx-form-actions>
  </pdx-form>

  <div class="form-output">
    <h4 class="pdx-txt-small pdx-weight-semibold">Form Values:</h4>
    <pre class="pdx-txt-mono form-values" :textContent="codeFormValuesText()"></pre>
  </div>
</div>
```

```js
import { createForm, required, minLength } from '@pdxui/core';

// ─── 4. Programmatic Form ───
const roleOptions = ['Admin', 'Editor', 'Viewer', 'Guest'];

const codeForm = createForm({
  initialValues: { username: '', age: 0, role: '', agree: false },
  validators: {
    username: [required('Username is required'), minLength(3, 'Min 3 characters')],
  },
  validateOn: 'onBlur',
});

function codeFormValuesText() { const v = codeForm.dirty(); const out = { username: codeForm.username?.value(), age: codeForm.age?.value(), role: codeForm.role?.value(), agree: codeForm.agree?.value() }; return JSON.stringify(out, null, 2); }
```

**6. DataSource Integration (SessionStorage)** — Form bound to a DataSource that persists to `sessionStorage`. Changes are saved on submit and survive page refresh.

```html
<div class="demo-block">
  <pdx-form :form="dsForm" @pdx-submit="saveDsForm">
    <pdx-form-field :field="dsForm.companyName" label="Company Name" required>
      <pdx-input name="companyName" ::value="dsForm.companyName" placeholder="Acme Inc."></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="dsForm.industry" label="Industry">
      <pdx-select name="industry" ::value="dsForm.industry" :options="industryOptions" placeholder="Select industry"></pdx-select>
    </pdx-form-field>

    <pdx-form-field :field="dsForm.website" label="Website">
      <pdx-input name="website" ::value="dsForm.website" type="url" placeholder="https://example.com"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="dsForm.active" label="">
      <pdx-switch name="active" ::checked="dsForm.active" label="Active account"></pdx-switch>
    </pdx-form-field>

    <pdx-form-actions submitLabel="Save to Storage" resetLabel="Reset"></pdx-form-actions>
  </pdx-form>

  <div class="form-status">
    <span class="form-status-badge active">Storage: sessionStorage</span>
    <span :class="dsDirtyClass()" :textContent="dsDirtyText()"></span>
    <span class="form-status-badge" :textContent="dsMessageText()"></span>
  </div>
</div>
```

```js
import { createForm, required } from '@pdxui/core';

// ─── 5. DataSource Form (SessionStorage) ───
const industryOptions = ['Technology', 'Healthcare', 'Finance', 'Education', 'Manufacturing', 'Retail'];

// Load initial values from sessionStorage, typed as the empty company: the form's fields are its keys.
const emptyCompany = { companyName: '', industry: '', website: '', active: false };
function loadFromStorage(): typeof emptyCompany {
  try {
    const raw = sessionStorage.getItem('pdx-demo-company');
    return raw ? JSON.parse(raw) : { ...emptyCompany };
  } catch { return { ...emptyCompany }; }
}

const dsForm = createForm({
  initialValues: loadFromStorage(),
  validators: { companyName: [required('Company name is required')] },
  validateOn: 'onBlur',
});

let dsFormMessage = $signal('Ready');

function saveDsForm() {
  dsForm.validate().then(valid => {
    if (!valid) { dsFormMessage = 'Validation failed'; return; }
    sessionStorage.setItem('pdx-demo-company', JSON.stringify(dsForm.getValues()));
    dsFormMessage = 'Saved at ' + new Date().toLocaleTimeString();
    dsForm.reset(dsForm.getValues());
  });
}

function dsDirtyText() { return 'Dirty: ' + (dsForm.dirty() ? 'Yes' : 'No'); }
function dsDirtyClass() { return 'form-status-badge' + (dsForm.dirty() ? ' active' : ''); }
function dsMessageText() { return dsFormMessage; }
```

**7. Form Template (JSON Schema)** — `<pdx-form-template>` generates an entire form from a JSON schema. Fields, types, validation, layout — all declarative.

```html
<div class="demo-block">
  <pdx-form-template :schema="contactSchema"></pdx-form-template>
</div>

<details class="source-block">
  <summary>Schema (JSON)</summary>
  <pre class="pdx-txt-mono"><code :textContent="schemaJsonText()"></code></pre>
</details>
```

```js
// ─── 6. Schema-Driven Form ───
const contactSchema = {
  fields: [
    { name: 'contactType', type: 'select', label: 'Contact Type', required: true, options: ['General', 'Sales', 'Support', 'Partnership'], section: 'info' },
    { name: 'firstName', type: 'text', label: 'First Name', required: true, size: 6, section: 'info' },
    { name: 'lastName', type: 'text', label: 'Last Name', required: true, size: 6, section: 'info' },
    { name: 'email', type: 'email', label: 'Email', required: true, validators: [{ type: 'email' }], section: 'info' },
    { name: 'company', type: 'text', label: 'Company', visibleWhen: { field: 'contactType', op: 'eq', value: 'Partnership' }, section: 'info' },
    { name: 'phone', type: 'tel', label: 'Phone', placeholder: '+1 (555) 000-0000', section: 'details' },
    { name: 'message', type: 'textarea', label: 'Message', hint: 'How can we help you?', section: 'details' },
    { name: 'priority', type: 'slider', label: 'Priority (1-5)', visibleWhen: { field: 'contactType', op: 'eq', value: 'Support' }, section: 'details' },
    { name: 'newsletter', type: 'switch', label: 'Subscribe to newsletter', default: true, section: 'prefs' },
    { name: 'rating', type: 'rating', label: 'Rate your experience', section: 'prefs' },
  ],
  sections: [
    { name: 'info', label: 'Contact Information' },
    { name: 'details', label: 'Message Details', collapsible: true },
    { name: 'prefs', label: 'Preferences', collapsible: true, collapsed: true },
  ],
  layout: 'grid',
  columns: 12,
};

function schemaJsonText() { return JSON.stringify(contactSchema, null, 2); }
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

**9. A Save the Server Refuses** — Give the form its save with `:save`: a function from the values to a promise. A rejection whose body names fields, as a 422's `{ errors: { email: ['…'] } }`, puts each message on its field; `pdx-submit` fires only once the save resolved. Here the server refuses any address at `example.com`. Press Tab and Enter from the summary to edit the address.

```html
<div class="demo-block">
  <pdx-form summary="Check your address" :form="signup" :save="register" @pdx-submit="registered = $event.detail.values.email" @input="registered = ''" data-test="server-errors-form">
    <pdx-form-field :field="signup.email" label="Email" required data-test="server-errors-email">
      <pdx-input name="email" ::value="signup.email" type="email"></pdx-input>
    </pdx-form-field>
    <pdx-form-actions submitLabel="Register" resetLabel="none"></pdx-form-actions>
  </pdx-form>
  <output class="pdx-txt-small">{{ registered ? 'Registered ' + registered : '' }}</output>
</div>
```

```js
@form signup: {
  email: string { required, email }
};

let registered = $signal('');

// A stand-in for the API: it answers as a server's validation problem does, a 422 whose body
// names the field.
async function register(values) {
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (String(values.email).endsWith('@example.com')) {
    throw { status: 422, data: { errors: { Email: ['This address is already registered.'] } } };
  }
}
```

