### `<pdx-json-editor>`

Edit nested JSON through a schema.

Use mode="source" for JSON colour and schema key hints. Syntax errors keep the draft separate from the last valid value. Use the default schema form for structured entry.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `mode` | `mode` | 'form' \| 'source' | `'form'` | Source mode keeps an invalid draft local until it parses and matches the root kind. |
| `schema` | — | Record<string, unknown> \| null | `null` |  |
| `value` | — | unknown | `null` | The current value. |

**Events:** `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `dialog` · `group` · `status`

**Parts:** `[data-part="entry"]` — One scalar field: its caption and its control.; `[data-part="branch"]` — One object or list of objects: its caption, a summary and the button that opens it.; `[data-part="dialog"]` — The sub-modal a branch opens, `role="dialog"`, appended to the page's body.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Object with a nested list** — Edit the fields; the "Contacts" branch (a list of objects) opens a sub-modal. The live value is shown below.

```html
<pdx-json-editor :schema="schema" ::value="value"></pdx-json-editor>
<pre class="pdx-txt-small json-out">{{ output }}</pre>
```

```js
let value = $signal({ name: 'Acme', active: true, tags: ['vip', 'eu'], contacts: [{ label: 'Email', value: 'a@b.com' }] });
const output = $derived(JSON.stringify(value, null, 2));

const schema = {
  label: 'Config',
  fields: [
    { k: 'name', label: 'Name', type: 'text', req: true },
    { k: 'active', label: 'Active', type: 'bool' },
    { k: 'tags', label: 'Tags', type: 'taglist' },
    { k: 'contacts', label: 'Contacts', type: 'objectList', fields: [
      { k: 'label', label: 'Label', type: 'text' },
      { k: 'value', label: 'Value', type: 'text' },
    ] },
  ],
};
```

**Edit the published settings**

```html
<p>Press Ctrl + Space after the opening brace for keys from the schema. Remove a brace and switch views. The form keeps the last valid value until you repair the source or change a field.</p>
<button type="button" class="pdx-outline" @click="source = !source">{{ source ? 'Edit fields' : 'Edit source' }}</button>
<pdx-json-editor :mode="source ? 'source' : 'form'" :schema="schema" ::value="settings"></pdx-json-editor>
<output>Last valid document · {{ JSON.stringify(settings) }}</output>
```

```js
const schema = { label: 'Publishing', fields: [
  { k: 'title', label: 'Page title' }, { k: 'published', type: 'bool', label: 'Visible to readers' },
  { k: 'limit', type: 'number', label: 'Items per page' },
] };
let source = $signal(true);
let settings = $signal({ title: 'Field notes', published: true });
```

**In a form field** — Inside `<pdx-form-field>` the editor is one group, named by the field's label and described by its hint and error. Its sub-fields keep their own names: the requirement and the error are the document's.

```html
<pdx-form-field label="Shipping profile" hint="Where the order goes" required>
  <pdx-json-editor :schema="schema" :value="value"></pdx-json-editor>
</pdx-form-field>
```

```js
const value = { recipient: 'Ada Lovelace', address: { city: 'London' } };

const schema = {
  label: 'Shipping profile',
  fields: [
    { k: 'recipient', label: 'Recipient', req: true },
    { k: 'phone', label: 'Phone' },
    { k: 'address', label: 'Address', type: 'object', fields: [
      { k: 'street', label: 'Street' },
      { k: 'city', label: 'City' },
      { k: 'zip', label: 'ZIP' },
    ] },
  ],
};
```

