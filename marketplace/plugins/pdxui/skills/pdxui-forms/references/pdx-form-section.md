### `<pdx-form-section>`

A titled section within a form.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `name` | `name` | string | `''` | Section name (used for identification). |
| `label` | `label` | string | `''` | Display label for the section header. |
| `fields` | `fields` | string | `''` | Comma-separated field names or group paths checked by validateSection(). |
| `validate` | `validate` | string | `'onSubmit'` | 'onLeave' checks when hidden. 'blocking' checks before leaving via canLeave(). 'onSubmit' waits for the form. |
| `active` | `active` | boolean | `true` | Whether the section is currently active/visible. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `validateSection()` | Validate this section without touching other fields or triggering blur saves. |
| `canLeave()` | Await before changing the parent's active step. Only blocking can veto a change. |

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

    <pdx-form-section name="contact" label="Contact" fields="email,phone">
      <pdx-form-field :field="profileForm.email" label="Email"><pdx-input name="email" ::value="profileForm.email" type="email" placeholder="ada@example.com" /></pdx-form-field>
      <pdx-form-field :field="profileForm.phone" label="Phone"><pdx-input name="phone" ::value="profileForm.phone" placeholder="+39 …" /></pdx-form-field>
    </pdx-form-section>

    <pdx-form-section name="address" label="Address">
      <pdx-form-field :field="profileForm.city" label="City"><pdx-input name="city" ::value="profileForm.city" placeholder="Torino" /></pdx-form-field>
      <pdx-form-field :field="profileForm.zip" label="ZIP"><pdx-input name="zip" ::value="profileForm.zip" placeholder="10100" /></pdx-form-field>
    </pdx-form-section>

    <div class="demo-row">
      <pdx-button variant="outline" @click="checkContact()">Check contact</pdx-button>
      <output>{{ result }}</output>
    </div>
    <pdx-form-actions submit-label="Save profile" reset-label="Reset"></pdx-form-actions>
  </pdx-form>
</div>
```

```js
import { createForm, email, formIssues, onDestroy, required } from '@pdxui/core';

import type { PdxFormSectionExposed } from '@pdxui/ui/form-section';

@host host;
const profileForm = createForm({
  initialValues: { first: '', last: '', email: '', phone: '', city: '', zip: '' },
  validators: { first: [required('First name is required')], email: [required('Email is required'), email('Enter a valid email')] },
});
let result = $signal('');
async function checkContact() {
  const section = host.querySelector<HTMLElement & PdxFormSectionExposed>('pdx-form-section[name="contact"]');
  if (await section?.validateSection()) result = 'Contact checked';
  else result = formIssues(profileForm, ['email', 'phone']).map(issue => issue.message).join(' · ');
}
onDestroy(() => profileForm.dispose());
```

**Check a nested address** — Check delivery before submitting the whole order. The delivery section checks every field below shipping. The invoice reference stays untouched until you check the order.

```html
<pdx-form :form="order">
  <pdx-form-section name="delivery" validate="blocking" fields="shipping" label="Delivery" :ref="delivery">
    <pdx-form-field label="City" :field="city">
      <pdx-input name="shipping.city" ::value="city" />
    </pdx-form-field>
    <pdx-form-field label="Postal code" :field="postal">
      <pdx-input name="shipping.postal" ::value="postal" />
    </pdx-form-field>
  </pdx-form-section>
  <pdx-form-section label="Billing" name="billing" fields="reference">
    <pdx-form-field label="Invoice reference" :field="order.reference">
      <pdx-input name="reference" ::value="order.reference" />
    </pdx-form-field>
  </pdx-form-section>
  <div class="demo-row">
    <pdx-button variant="outline" @click="check(false)">Check delivery</pdx-button>
    <pdx-button @click="check(true)">Check order</pdx-button>
  </div>
  <output aria-live="polite">{{ result }}</output>
</pdx-form>
```

```js
import { createForm, formIssues, onDestroy, required } from '@pdxui/core';

const order = createForm({
  initialValues: { shipping: { city: '', postal: '' }, reference: '' },
  validators: {
    'shipping.city': [required('Enter a city')],
    'shipping.postal': [required('Enter a postal code')],
    reference: [required('Enter an invoice reference')],
  },
});
const city = order['shipping.city'];
const postal = order['shipping.postal'];
let delivery = $signal(null);
let result = $signal('');
async function check(all) {
  const ok = all ? await order.validate() : await delivery.canLeave();
  result = ok ? (all ? 'Order ready' : 'Delivery ready')
    : formIssues(order, all ? undefined : ['shipping']).map(issue => issue.message).join(' · ');
}
onDestroy(() => order.dispose());
```

