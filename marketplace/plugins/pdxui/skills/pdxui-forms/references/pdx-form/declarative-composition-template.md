# 2. Declarative Composition (Template)

Same nested DTO, but composed declaratively in the template with `<pdx-field-group>`. A field inside `<pdx-field-group name="customer">` is bound by its full path, `::value="form['customer.email']"`.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
