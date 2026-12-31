# 5. Async Validation

Username availability check with debounce. Simulates an API call (500ms delay).

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
