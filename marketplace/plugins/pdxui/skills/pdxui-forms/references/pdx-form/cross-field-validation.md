# 6. Cross-Field Validation

Password confirmation and date range validation — fields that depend on each other.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
