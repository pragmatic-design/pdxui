# 3. Validation Modes

`validateOn` controls when validation runs: `onBlur` (default), `onChange`, or `onSubmit`.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
