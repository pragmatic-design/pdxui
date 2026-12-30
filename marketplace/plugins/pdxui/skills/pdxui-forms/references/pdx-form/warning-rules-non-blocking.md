# 4. Warning Rules (Non-Blocking)

Warnings are yellow hints that don't block submission. Useful for "are you sure?" patterns.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <pdx-form :form="warningForm">
    <pdx-form-field :field="warningForm.price" label="Price" required>
      <pdx-number-input name="price" ::value="warningForm.price" placeholder="Enter price"></pdx-number-input>
    </pdx-form-field>
    <pdx-form-actions submitLabel="Save" resetLabel=""></pdx-form-actions>
  </pdx-form>
  <p class="pdx-txt-small pdx-ink-muted" style="margin-top: var(--pdx-space-sm)">
    Try entering a price above 1000 — a warning appears but submit still works.
  </p>
</div>
```

```js
import { createForm, required, min } from '@pdxui/core';

// ─── 4. Warning Form ───
const warningForm = createForm({
  initialValues: { price: 0 },
  validators: { price: [required('Price is required'), min(1, 'Must be at least 1')] },
  warnings: { price: [(v) => typeof v === 'number' && v > 1000 ? 'Price seems high — are you sure?' : undefined] },
});
```
