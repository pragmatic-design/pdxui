# 2. Nested DTO (Field Groups)

`<pdx-field-group name="customer">` scopes child fields to a nested object. Set `summary` to a heading to list errors above the fields. Try an invalid email and a long street address, then choose an error to return to its tab. A field inside it is bound by its full path, `::value="form['customer.email']"`.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
