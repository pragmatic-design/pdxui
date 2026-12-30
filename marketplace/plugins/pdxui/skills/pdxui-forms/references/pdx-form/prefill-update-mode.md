# 1. Prefill / Update Mode

Simulates loading existing data (e.g. from API) into a form for editing. Click Load User to prefill, edit, then save.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
