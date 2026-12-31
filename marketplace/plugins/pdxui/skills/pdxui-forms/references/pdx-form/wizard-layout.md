# 3. Wizard Layout

`layout: 'wizard'` turns sections into the steps of a `<pdx-wizard>`. Each step validates before advancing; the last step's button submits. Click a completed step to go back, or drive it with `next()`, `prev()` and `goTo(n)`.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <pdx-form-template :schema="wizardSchema"></pdx-form-template>
</div>
```

```js
// ─── 3. Wizard Schema ───
const wizardSchema = {
  fields: [
    { name: 'firstName', type: 'text', label: 'First Name', required: true, size: 6, section: 'personal' },
    { name: 'lastName', type: 'text', label: 'Last Name', required: true, size: 6, section: 'personal' },
    { name: 'email', type: 'email', label: 'Email', required: true, section: 'personal', validators: [{ type: 'email' }] },
    { name: 'company', type: 'text', label: 'Company', section: 'work' },
    { name: 'role', type: 'text', label: 'Role', section: 'work' },
    { name: 'plan', type: 'select', label: 'Plan', section: 'preferences', options: ['Free', 'Pro', 'Enterprise'], default: 'Free' },
    { name: 'newsletter', type: 'checkbox', label: 'Subscribe to newsletter', section: 'preferences', default: true },
  ],
  sections: [
    { name: 'personal', label: 'Personal Info' },
    { name: 'work', label: 'Work Details' },
    { name: 'preferences', label: 'Preferences' },
  ],
  layout: 'wizard',
  columns: 12,
};
```
