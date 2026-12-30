# 5. Programmatic Form (Code API)

Create forms entirely in code with `createForm()`. Full control over fields, validation, and save behavior.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
