# 6. DataSource Integration (SessionStorage)

Form bound to a DataSource that persists to `sessionStorage`. Changes are saved on submit and survive page refresh.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
