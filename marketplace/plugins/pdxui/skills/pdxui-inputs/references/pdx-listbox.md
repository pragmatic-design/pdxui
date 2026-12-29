### `<pdx-listbox>`

An inline list to pick one option or several, for a form: groups, a filter, type-ahead.

**Takes a DataSource:** bind one to `:source`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `null` | The options: strings, or objects read with `label-field`, `value-field`, `disabled-field`, `group-field`. |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | A DataSource whose rows are the options (its current page); `items` wins when both are set. |
| `labelField` | `labelfield` | string | `'label'` |  |
| `valueField` | `valuefield` | string | `'value'` |  |
| `disabledField` | `disabledfield` | string | `'disabled'` | The field that marks an option that cannot be chosen. |
| `groupField` | `groupfield` | string | `''` | The field to group the options by: each group gets a heading and a `role="group"`. |
| `multiple` | `multiple` | boolean | `false` | Several options can be chosen; the value is an array. |
| `filterable` | `filterable` | boolean | `false` | A field above the list that narrows the options to those whose label contains what is typed. |
| `checkmarks` | `checkmarks` | boolean | `false` | With `multiple`, a check box drawn in each option. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `required` | `required` | boolean | `false` | Marks the field as required. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `label` | `label` | string | `''` | The list's accessible name. |
| `virtual` | `virtual` | boolean | `false` | Only the options in view are in the DOM, for a list of thousands: each says its place in the set. Not with `group-field`, whose groups keep every option drawn. |
| `value` | `value` | unknown | `null` | The chosen value: one value, or with `multiple` an array of values. A choice writes it and the write dispatches `value-change`; a form submits it, one entry per value, and resets it. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `clear()` | Clears the value. |

**Events:** `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group` · `listbox` · `option` · `presentation`

**Slot:** `item` — One option as the page draws it: `item(option, selected)`; `option.raw` is the original item.

**States:** `:state(disabled)` — `disabled` is set: nothing can be chosen.; `:state(multiple)` — `multiple` is set: several options can be chosen.

**Parts:** `[data-part="root"]` — The frame: the filter field and the list.; `[data-part="search"]` — The filter field, with `filterable`.; `[data-part="list"]` — The `listbox`.; `[data-part="option"]` — One option; the chosen ones are `aria-selected`.; `[data-part="group"]` — A group of options with its heading, with `group-field`.

**Tokens:** `--pdx-listbox-bg`; `--pdx-listbox-border-color`; `--pdx-listbox-max-height`; `--pdx-listbox-radius`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**One choice** — The list stays on the page. Click an option, or focus the list and use the arrows: the choice follows them. Type a letter to jump to an option. A disabled option is skipped.

```html
<div class="demo-row">
  <pdx-listbox class="demo-box" label="Owner" :items="people" label-field="name" value-field="id"
    disabled-field="away" ::value="owner"></pdx-listbox>
  <p class="pdx-txt-small">Owner: <strong>{{ owner ?? '—' }}</strong></p>
</div>
```

```js
import { people } from './state.pdx';

let owner = $signal('g');
```

**Several choices, grouped, with a filter** — With `multiple` a click or Space toggles an option, Shift+Arrow adds as it moves and Ctrl+A chooses every enabled one; `checkmarks` draws a check box in each. `group-field` groups the options under a heading, and `filterable` adds a field above that narrows them.

```html
<div class="demo-row">
  <pdx-listbox class="demo-box" label="Reviewers" multiple checkmarks filterable :items="people"
    label-field="name" value-field="id" disabled-field="away" group-field="team"
    ::value="reviewers"></pdx-listbox>
  <p class="pdx-txt-small">Reviewers: <strong>{{ reviewers.join(', ') || '—' }}</strong></p>
</div>
```

```js
import { people } from './state.pdx';

let reviewers = $signal(['a', 'k']);
```

**Customer cards** — Search by name and pick a customer. The item snippet reads the team from `option.raw`. The list manages selection and skips archived customers.

```html
<pdx-listbox class="customers" label="Customer directory" :items="customers" filterable
  label-field="name" value-field="id" disabled-field="archived" ::value="customer">
  @snippet item(option, selected) {
    <pdx-avatar size="sm" :name="option.label" aria-hidden="true"></pdx-avatar>
    <span class="description">
      <span>{{ option.label }}</span>
      <small>{{ option.raw.team }}{{ option.raw.archived ? ' (archived)' : '' }}</small>
    </span>
    @if (selected) { <span aria-hidden="true">✓</span> }
  }
</pdx-listbox>
<p class="pdx-txt-small">Customer ID <strong>{{ customer ?? '—' }}</strong></p>
```

```js
const customers = [
  { id: 101, name: 'Ada Leone', team: 'Design', archived: false },
  { id: 102, name: 'Max Rossi', team: 'Support', archived: true },
  { id: 103, name: 'Sara Costa', team: 'Engineering', archived: false },
];
let customer = $signal<number | null>(null);
```

**In a form** — The listbox is a form field: a form submits its `name` once per chosen value, and a reset clears it.

```html
<form class="demo-form" @submit="onSubmit">
  <pdx-listbox class="demo-box" label="Reviewers" name="reviewers" multiple :items="people"
    label-field="name" value-field="id" disabled-field="away"></pdx-listbox>
  <button type="submit" class="pdx-primary">Submit</button>
</form>
<p class="pdx-txt-small">Submitted: <strong>{{ submitted || '—' }}</strong></p>
```

```js
import { people } from './state.pdx';

let submitted = $signal('');

function onSubmit(e) {
  e.preventDefault();
  submitted = new FormData(e.target).getAll('reviewers').join(', ');
}
```

**Virtual: a long list** — With `virtual` only the options in view are in the page: 5,000 customers here, a dozen drawn. Each option carries `aria-setsize` and `aria-posinset`, and a key that reaches an option out of view (End, a letter) scrolls it in first. Not with `group-field`: the groups keep every option drawn.

```html
<pdx-listbox class="demo-box" label="Customer" virtual :items="customers" ::value="chosen"></pdx-listbox>
<p class="pdx-txt-small">Chosen: <strong>{{ chosen ?? '—' }}</strong></p>
```

```js
const customers = Array.from({ length: 5000 }, (_, i) => ({ value: 'c' + (i + 1), label: 'Customer ' + (i + 1) }));
let chosen = $signal(null);
```

