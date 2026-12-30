# 7. Nested Forms (Coordinator)

Parent form with child sub-forms. `FormCoordinator` validates and submits all together.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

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
