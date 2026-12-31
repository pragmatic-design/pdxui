# 4. Display Modes

Field groups and lists support `display="panel"` (collapsible) and `display="dialog"` (edit in modal). Below: panel groups with collapsible sections.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
