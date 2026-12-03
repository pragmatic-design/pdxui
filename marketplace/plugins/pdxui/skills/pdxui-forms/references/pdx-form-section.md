### `<pdx-form-section>`

A titled section within a form.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `name` | `name` | string | `''` | Section name (used for identification). |
| `label` | `label` | string | `''` | Display label for the section header. |
| `fields` | `fields` | string | `''` | Comma-separated field names that belong to this section. |
| `validate` | `validate` | string | `'onSubmit'` | When to validate: 'onLeave' \| 'onSubmit' \| 'blocking'. Default: 'onSubmit'. |
| `active` | `active` | boolean | `true` | Whether the section is currently active/visible. |

**Renders:** roles `group`

**States:** `:state(active)` — `active` (the default): the section is shown; a section that is not active is hidden.; `:state(invalid)` — The last `validateSection()` found an error in one of its fields.

**Parts:** `[data-part="root"]` — The `<fieldset>`.; `[data-part="legend"]` — The legend, with `label`.; `[data-part="content"]` — The fields.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Sections in a form** — Each section labels a group of fields; the form below has Personal, Contact and Address.

```html
<div class="demo-container">
  <pdx-form :form="profileForm">
    <pdx-form-section name="personal" label="Personal">
      <pdx-form-field :field="profileForm.first" label="First name"><pdx-input name="first" ::value="profileForm.first" placeholder="Ada" /></pdx-form-field>
      <pdx-form-field :field="profileForm.last" label="Last name"><pdx-input name="last" ::value="profileForm.last" placeholder="Lovelace" /></pdx-form-field>
    </pdx-form-section>

    <pdx-form-section name="contact" label="Contact">
      <pdx-form-field :field="profileForm.email" label="Email"><pdx-input name="email" ::value="profileForm.email" type="email" placeholder="ada@example.com" /></pdx-form-field>
      <pdx-form-field :field="profileForm.phone" label="Phone"><pdx-input name="phone" ::value="profileForm.phone" placeholder="+39 …" /></pdx-form-field>
    </pdx-form-section>

    <pdx-form-section name="address" label="Address">
      <pdx-form-field :field="profileForm.city" label="City"><pdx-input name="city" ::value="profileForm.city" placeholder="Torino" /></pdx-form-field>
      <pdx-form-field :field="profileForm.zip" label="ZIP"><pdx-input name="zip" ::value="profileForm.zip" placeholder="10100" /></pdx-form-field>
    </pdx-form-section>

    <pdx-form-actions submit-label="Save profile" reset-label="Reset"></pdx-form-actions>
  </pdx-form>
</div>
```

```js
import { createForm } from '@pdxui/core';

const profileForm = createForm({ initialValues: { first: '', last: '', email: '', phone: '', city: '', zip: '' } });
```

