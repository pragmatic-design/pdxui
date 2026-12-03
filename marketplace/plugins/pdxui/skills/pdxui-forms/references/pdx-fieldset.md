### `<pdx-fieldset>`

A bordered, titled group of fields.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `legend` | `legend` | string | `''` | The fieldset legend/title. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `invalid` | `invalid` | boolean | `false` | Marks the group as invalid. |
| `error` | `error` | string | `''` | Marks the control as invalid. |
| `description` | `description` | string | `''` | Secondary descriptive text. |
| `collapsible` | `collapsible` | boolean | `false` | Allows the group to collapse. |
| `variant` | `variant` | 'bordered' \| 'filled' \| 'plain' | `'bordered'` | bordered (the default), filled or plain. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |
| `collapsed` | `collapsed` | boolean | `false` | Whether a collapsible fieldset is collapsed. |

**Events:** `collapsed-change` → `detail: { value: boolean }` — Fired when the component writes `collapsed`. Does not bubble.

**Renders:** roles `alert`

**States:** `:state(invalid)` — `invalid`, or an `error` is set: the border turns to the danger colour.; `:state(collapsed)` — `collapsed`: the content is hidden and the chevron turned.; `:state(collapsible)` — `collapsible`: the legend holds the toggle.; `:state(disabled)` — `disabled`: every control inside is disabled, by the native fieldset.

**Parts:** `[data-part="root"]` — The native `<fieldset>`.; `[data-part="legend"]` — The `<legend>`: the text and, when collapsible, the toggle.; `[data-part="toggle"]` — The collapse button in the legend.; `[data-part="description"]` — The description under the legend, with `description`.; `[data-part="content"]` — The slotted controls.; `[data-part="error"]` — The error message, with `error`; it is the fieldset's description.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Bordered (default)**

```html
<div class="demo-block">
  <pdx-fieldset legend="Personal Information" description="Required fields for registration.">
    <pdx-form-field label="First Name" required>
      <pdx-input placeholder="John"></pdx-input>
    </pdx-form-field>
    <pdx-form-field label="Last Name" required>
      <pdx-input placeholder="Doe"></pdx-input>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

**Filled Variant**

```html
<div class="demo-block">
  <pdx-fieldset legend="Contact" variant="filled">
    <pdx-form-field label="Phone">
      <pdx-input placeholder="+1 555-0100"></pdx-input>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

**Plain Variant**

```html
<div class="demo-block">
  <pdx-fieldset legend="Logical group (no visual box)" variant="plain">
    <pdx-form-field label="Notes">
      <pdx-textarea placeholder="Additional notes"></pdx-textarea>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

**Collapsible** — Click the chevron to expand/collapse. `collapsed` is a model: `::collapsed` follows the chevron.

```html
<div class="demo-block">
  <pdx-fieldset legend="Advanced Options" collapsible ::collapsed="collapsed1">
    <pdx-form-field label="Timeout">
      <pdx-input placeholder="5000"></pdx-input>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

```js
let collapsed1 = $signal(false);
```

**Disabled**

```html
<div class="demo-block">
  <pdx-fieldset legend="Disabled Section" disabled>
    <pdx-form-field label="Name">
      <pdx-input placeholder="Cannot edit"></pdx-input>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

**Invalid with Error**

```html
<div class="demo-block">
  <pdx-fieldset legend="Payment" invalid error="Please fill all required fields.">
    <pdx-form-field label="Card Number" required error="Required">
      <pdx-input placeholder="4242 4242 4242 4242"></pdx-input>
    </pdx-form-field>
  </pdx-fieldset>
</div>
```

