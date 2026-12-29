### `<pdx-select>`

A searchable dropdown select.

**Takes a DataSource:** bind one to `:source`, or place the component inside a [`<pdx-data-source>`](../../pdxui-data/references/pdx-data-source.md), which it injects.

**Every select is a combobox.** The element that takes focus has `role="combobox"`: the trigger, or
the search input when `searchable` puts it in the trigger (the trigger around it then has no role).
It carries `aria-expanded`, `aria-controls` (the listbox) and, while the list is open,
`aria-activedescendant` naming the highlighted option. The open list is `role="listbox"` with
`role="option"` rows. A test finds a select by its name: `getByRole('combobox', { name: 'Country' })`.

**Off-page selection.** Use `createLookupSource({ key, search, byId })` from
`@pdxui/core` when an edit form stores an ID outside the results page. Pass
each AbortSignal to the transport. Give each field its own lookup. Bind
`<pdx-select searchable label="Customer" :lookup="customers" ::value="customerId" label-field="name" value-field="id" />`.
Match value-field to the provider key. The select resolves the saved ID,
requests suggestions only while open and preserves server ranking even
for an ID or alias. No other search or selection handlers are needed.
Use selected() to read the record. Check missing() separately from error()
before saving. Multiple selection uses source or options. See Data and
the Select order example for the complete provider.
Use createOptionsSource for a small complete list.

**Name it.** The `label` prop names it; so does the label of an enclosing `pdx-form-field`, a
`pdx-label` right before it, or a `<label for>` the select's id. Without one, a searchable select is
an unnamed combobox and a plain one is named by its current value.

**Keyboard.** ↓ / ↑ / Enter / Space open the list on the selected option. Without `searchable`, a
letter moves to the next option that starts with it: on a closed select it picks that option, as a
native `<select>` does.

**Use it when** the value is one (with `multiple`, several) of a known list: static `options` or a
`DataSource`. **Not when** the user may type a value that is not in the list → `pdx-autocomplete`, whose
value is free text; the options are a hierarchy → `pdx-tree-select`; the rows to pick from are a searched,
paged table → `pdx-relation-picker`.

**Pitfalls**
- `value-change` carries `{ value }`: the option's value, or with `multiple` the array of values; a clear
  writes `null` or `[]`. The option itself is `el.selectedItem` (the options, with `multiple`).
- With `multiple`, `el.value` is the ARRAY, and a native form receives one entry per value under the
  select's `name` (`formData.getAll(name)`), as from a native multi-select. With nothing chosen, a single
  select submits an empty entry.
- `creatable` makes the typed text both value and label and emits `pdx-create`; storing the new option is yours.
- Over 100 options the list virtualizes by itself.

**Composes with** `pdx-form` + `pdx-form-field` (bound through its model, `::value="f.x"`; the field's label names it) · `pdx-data-source`
(injected when the select sits inside one).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `options` | — | T[] | `[]` | The selectable options. |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | DataSource instance — dedicated prop for data-driven select. Takes priority over options. |
| `lookup` | — | import('@pdxui/core').LookupSource<T, string \| number> \| null | `null` | Single-record directory. Set value-field to the provider key and bind value to the saved ID. |
| `labelField` | `labelfield` | string | `'label'` | Object field used as the option label. |
| `valueField` | `valuefield` | string | `'value'` | Object field used as the option value. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `success` | `success` | boolean | `false` | Applies the success state styling. |
| `warning` | `warning` | boolean | `false` | Applies the warning state styling. |
| `clearable` | `clearable` | boolean | `false` | Shows a clear button to reset the value. |
| `searchable` | `searchable` | boolean | `false` | Adds a search box to filter options. |
| `multiple` | `multiple` | boolean | `false` | Allow selecting more than one. |
| `maxTagCount` | `maxtagcount` | number | `-1` | Multi mode: collapse selected tags in the trigger to keep it compact. -1 = unlimited (default, show all chips); 0 = summary only ("N selected"); N>0 = show N chips + a "+K" overflow chip. The dropdown is unaffected. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `groupField` | `groupfield` | string | `''` | Object field used to group options. |
| `label` | `label` | string | `''` | The combobox's accessible name, and its listbox's. Not needed inside a pdx-form-field with a label, after a pdx-label, or with a <label for> the select's id: those name it. |
| `searchPosition` | `searchposition` | 'trigger' \| 'dropdown' | `'trigger'` | Where to show search input: 'trigger' (default) or 'dropdown' |
| `creatable` | `creatable` | boolean | `false` | Allow creating new options when search has no match. Emits pdx-create. |
| `createLabel` | `createlabel` | string | `''` | Label template for the create option. Use {query} as placeholder. Empty: the select.create component string, «Create "{query}"» in English. |
| `remote` | `remote` | boolean | `false` | Enable debounced server-side filtering for remote DataSource. |
| `debounce` | `debounce` | number | `200` | Debounce delay in ms for remote search. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | unknown | `null` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `selectedItem` _(read-only)_ | Read-only, via a ref: `el.selectedItem`. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `show()` | Open the popup. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-clear` — Fired when the clear button empties the selection, after its `value-change`.; `pdx-create` → `detail: { value: string; label: string }` — Fired when the user creates an option from the search text, before it is selected. Cancelable (#1957): `preventDefault()` selects nothing — for a text the app refuses, or an option it creates its own way and selects when it has one.; `pdx-search` → `detail: { query: string }` — Fired as the user types in the search input.; `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `combobox` · `listbox` · `option` · `presentation` · `status`

**Injects:** `DataSourceContext` (optional)

**Slot:** `item` — Renders one option in the list: a snippet `item(option, index)`; `option.raw` is the original entry.; `selected` — Renders the selected value in the trigger: a snippet `selected(option)`.

**States:** `:state(open)` — The popup is open.; `:state(invalid)` — `error` is set.; `:state(success)` — `success` is set.; `:state(warning)` — `warning` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(loading)` — `loading` is set, or the DataSource is loading.; `:state(multiple)` — `multiple` is set: the trigger holds tags.

**Parts:** `[data-part="root"]` — The trigger: the frame, its border, background and the states' colours.; `[data-part="search"]` — The search field, while `searchable`: in the trigger, or atop the list with `search-position="dropdown"`.; `[data-part="tag"]` — A chosen option in the trigger, while `multiple`.; `[data-part="clear"]` — The clear button, while `clearable`, something is chosen and neither `disabled` nor `readonly`.; `[data-part="spinner"]` — The loading spinner, a `role="status"`, while loading.; `[data-part="popup"]` — The floating panel that holds the list.; `[data-part="list"]` — The `role="listbox"`.; `[data-part="option"]` — An option of the list.

**Tokens:** `--pdx-select-option-height` — Minimum option height, fixed for virtual lists. Touch targets keep their theme minimum.; `--pdx-input-border-color` — The trigger is the text input's frame, `.pdx-input-wrap`, and reads pdx-input's tokens (#761): its border at rest (the outlined input style).; `--pdx-input-border-color-focus` — The frame's border while focused (the outlined input style).; `--pdx-input-border-color-invalid` — The frame's border in the invalid state.; `--pdx-input-border-color-success` — The frame's border in the success state.; `--pdx-input-border-color-warning` — The frame's border in the warning state.; `--pdx-input-border-width` — The frame's bottom border, in the filled input style.; `--pdx-input-min-height` — The frame's height, at the md size.; `--pdx-select-caret-size`; `--pdx-select-caret-stroke`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple string array. Click or keyboard to open.

```html
<div class="demo-row">
  <pdx-select label="Color" :options="colors" placeholder="Pick a color..." />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**Sizes** — Matches input sizing: xs, sm, md (default), lg, xl.

```html
<div class="demo-col">
  <pdx-select label="Color" :options="colors" size="xs" placeholder="Extra small" />
  <pdx-select label="Color" :options="colors" size="sm" placeholder="Small" />
  <pdx-select label="Color" :options="colors" placeholder="Medium (default)" />
  <pdx-select label="Color" :options="colors" size="lg" placeholder="Large" />
  <pdx-select label="Color" :options="colors" size="xl" placeholder="Extra large" />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**States** — Disabled, readonly, error, success, warning.

```html
<div class="demo-col">
  <pdx-select label="Color" :options="colors" disabled placeholder="Disabled" />
  <pdx-select label="Color" :options="colors" readonly :value="'Blue'" placeholder="Readonly" />
  <pdx-select label="Color" :options="colors" error placeholder="Error state" />
  <pdx-select label="Color" :options="colors" success placeholder="Success state" />
  <pdx-select label="Color" :options="colors" warning placeholder="Warning state" />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**Clearable** — Clear button appears on hover when a value is selected.

```html
<div class="demo-row">
  <pdx-select label="Color" :options="colors" clearable :value="'Green'" placeholder="Select a color..." />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**Searchable** — Type to filter. The search field is the combobox; without `searchable`, the trigger is, and typing a letter jumps to the next option that starts with it.

```html
<div class="demo-row">
  <pdx-select label="Fruit" :options="fruits" searchable clearable placeholder="Search fruit..." />
</div>
```

```js
const fruits = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry', 'Fig', 'Grape', 'Honeydew', 'Kiwi', 'Lemon', 'Mango', 'Nectarine', 'Orange', 'Papaya', 'Quince'];
```

**Search in Dropdown** — Search input inside the dropdown panel. Use `searchPosition="dropdown"`.

```html
<div class="demo-row">
  <pdx-select label="Fruit" :options="fruits" searchable searchPosition="dropdown" clearable placeholder="Select fruit..." />
</div>
```

```js
const fruits = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry', 'Fig', 'Grape', 'Honeydew', 'Kiwi', 'Lemon', 'Mango', 'Nectarine', 'Orange', 'Papaya', 'Quince'];
```

**Multiple** — Multi-select with chip tags. Backspace removes last tag.

```html
<div class="demo-row">
  <pdx-select label="Colors" :options="colors" multiple searchable clearable placeholder="Pick colors..." />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**Object Data** — Custom labelField and valueField for object arrays.

```html
<div class="demo-row">
  <pdx-select label="User" :options="users" labelField="name" valueField="id" searchable clearable placeholder="Select user..." />
</div>
```

```js
const users = [
  { id: 1, name: 'Alice Johnson' },
  { id: 2, name: 'Bob Smith' },
  { id: 3, name: 'Charlie Brown' },
  { id: 4, name: 'Diana Prince' },
  { id: 5, name: 'Edward Norton' },
];
```

**Grouped** — Options grouped by a field. Group headers are non-interactive.

```html
<div class="demo-row">
  <pdx-select label="City" :options="cities" groupField="country" labelField="name" valueField="id" searchable placeholder="Select city..." />
</div>
```

```js
const cities = [
  { id: 1, name: 'New York', country: 'USA' },
  { id: 2, name: 'Los Angeles', country: 'USA' },
  { id: 3, name: 'Chicago', country: 'USA' },
  { id: 4, name: 'London', country: 'UK' },
  { id: 5, name: 'Manchester', country: 'UK' },
  { id: 6, name: 'Edinburgh', country: 'UK' },
  { id: 7, name: 'Rome', country: 'Italy' },
  { id: 8, name: 'Milan', country: 'Italy' },
  { id: 9, name: 'Florence', country: 'Italy' },
  { id: 10, name: 'Tokyo', country: 'Japan' },
  { id: 11, name: 'Osaka', country: 'Japan' },
  { id: 12, name: 'Kyoto', country: 'Japan' },
];
```

**Large List — 10,000 Items** — Virtual scroll activates automatically for >100 items. Smooth scrolling with binary search.

```html
<div class="demo-row">
  <pdx-select label="Item" :options="largeList" searchable clearable placeholder="Search 10K items..." />
</div>
```

```js
const largeList = Array.from({ length: 10000 }, (_, i) => 'Item ' + (i + 1));
```

**Loading — Remote Simulation** — Uses `delayTransport` to simulate 1s server latency with `autoLoad: false`. Data loads on first open — click to see the spinner, then options appear after 1s.

```html
<div class="demo-row">
  <pdx-select label="User" :source="remoteUserDS" labelField="name" valueField="id" searchable clearable placeholder="Fetch users (1s delay)..." />
</div>
```

```js
import { createDataSource, arrayTransport, delayTransport } from '@pdxui/core';

const dsUsers = [
  { id: 1, name: 'Alice Johnson', role: 'Lead' },
  { id: 2, name: 'Bob Smith', role: 'Developer' },
  { id: 3, name: 'Charlie Brown', role: 'Designer' },
  { id: 4, name: 'Diana Prince', role: 'PM' },
  { id: 5, name: 'Edward Norton', role: 'DevOps' },
  { id: 6, name: 'Fiona Apple', role: 'QA' },
  { id: 7, name: 'George Lucas', role: 'Architect' },
  { id: 8, name: 'Helen Troy', role: 'Lead' },
];

const remoteUserDS = createDataSource({
  transport: delayTransport({
    transport: arrayTransport({ data: dsUsers, idField: 'id' }),
    readDelay: 1000,
  }),
  idField: 'id',
  autoLoad: false,
});
```

**DataSource — `source` prop** — Use the dedicated `:source` prop for DataSource binding. Clearer intent than passing a DataSource via `:options`. Search delegates to `ds.setFilter()`.

```html
<div class="demo-row">
  <pdx-select label="User" :source="userDS" labelField="name" valueField="id" searchable clearable placeholder="Search users (DataSource)..." />
</div>
```

```js
import { createDataSource } from '@pdxui/core';

const dsUsers = [
  { id: 1, name: 'Alice Johnson', role: 'Lead' },
  { id: 2, name: 'Bob Smith', role: 'Developer' },
  { id: 3, name: 'Charlie Brown', role: 'Designer' },
  { id: 4, name: 'Diana Prince', role: 'PM' },
  { id: 5, name: 'Edward Norton', role: 'DevOps' },
  { id: 6, name: 'Fiona Apple', role: 'QA' },
  { id: 7, name: 'George Lucas', role: 'Architect' },
  { id: 8, name: 'Helen Troy', role: 'Lead' },
];

const userDS = createDataSource({ data: dsUsers, idField: 'id' });
```

**Find the customer for an order** — Order 184 already belongs to Studio Alba, outside the first page of eight results. Search for Faro or enter 5042 and compare payment terms. Then remove that customer and pick a replacement. The two requests use a simulated directory of 10,000 accounts.

```html
<div class="order">
  <pdx-form-field label="Order customer" hint="Search by customer name or ID">
    <pdx-select searchable label="Order customer" :lookup="lookup" ::value="customerId"
      label-field="name" value-field="id" placeholder="Find a customer" />
  </pdx-form-field>
  <output>
    Order 184 · @if (customer) { {{ customer.name }} (#{{ customer.id }}) · {{ customer.terms }} }
    @else { Choose a customer before submitting }
  </output>
  @if (lookup.missing()) {
    <p role="alert">Account {{ customerId }} is no longer available. Choose another customer.</p>
  }
  @if (lookup.error()) {
    <p role="alert">The directory could not be reached.</p>
    <pdx-button variant="outline" @click="refresh()">Retry</pdx-button>
  }
  <div class="demo-row">
    <pdx-button size="sm" variant="outline" :disabled="!customer" @click="removeCustomer()">Remove customer from directory</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="reset()">Reset directory</pdx-button>
  </div>
</div>
```

```js
import { createLookupSource } from '@pdxui/core';
import { customerDirectory } from './directory.pdx';

const directory = customerDirectory();
type Customer = { id: number; name: string; terms: string };
const lookup = createLookupSource<Customer, number>(directory);
let customerId = $signal(9999);
const customer = $derived(lookup.selected());

function refresh() {
  void lookup.resolve(customerId);
}

function removeCustomer() {
  directory.remove(customerId);
  refresh();
}

function reset() {
  directory.reset();
  if (customerId === 9999) refresh();
  else customerId = 9999;
}
```

**Cascading Selects** — Second select filters options based on the first select's value. Uses `$derived` to recompute the filtered array reactively.

```html
<div class="demo-col" style="max-width: 400px">
  <div class="field">
    <pdx-label text="Country"></pdx-label>
    <pdx-select :options="cascadeCountries" clearable placeholder="Select country..." @value-change="onCountryChange" />
  </div>
  <div class="field">
    <pdx-label text="City"></pdx-label>
    <pdx-select :options="filteredCities" labelField="name" valueField="id" :value="selectedCity" :disabled="!selectedCountry" searchable clearable placeholder="Select city..." @value-change="onCityChange" />
  </div>
</div>
```

```js
// Cascade selects
let selectedCountry = $signal('');

let selectedCity = $signal(null);
const cascadeCountries = ['USA', 'UK', 'Italy', 'Japan'];
const filteredCities = $derived(cities.filter(c => !selectedCountry || c.country === selectedCountry));

function onCountryChange(e) { selectedCountry = e.detail.value ?? e.detail; selectedCity = null; }
function onCityChange(e) { selectedCity = e.detail.value ?? e.detail; }

const cities = [
  { id: 1, name: 'New York', country: 'USA' },
  { id: 2, name: 'Los Angeles', country: 'USA' },
  { id: 3, name: 'Chicago', country: 'USA' },
  { id: 4, name: 'London', country: 'UK' },
  { id: 5, name: 'Manchester', country: 'UK' },
  { id: 6, name: 'Edinburgh', country: 'UK' },
  { id: 7, name: 'Rome', country: 'Italy' },
  { id: 8, name: 'Milan', country: 'Italy' },
  { id: 9, name: 'Florence', country: 'Italy' },
  { id: 10, name: 'Tokyo', country: 'Japan' },
  { id: 11, name: 'Osaka', country: 'Japan' },
  { id: 12, name: 'Kyoto', country: 'Japan' },
];
```

**`<pdx-data-source>` — Declarative Provider** — Non-rendering component that creates a DataSource from declarative props. Accepts `:data` (array), `url` (REST), or `:transport` (custom). Exposes `source` property for binding.

```html
<div class="demo-col" style="max-width: 400px">
  <pdx-data-source :transport="slowTransport" id-field="id" :ref="dsProviderRef" />
  <pdx-select label="User" :source="dsProviderRef" labelField="name" valueField="id" searchable clearable placeholder="From &lt;pdx-data-source&gt; (slow)..." />
</div>
```

```js
import { arrayTransport, delayTransport } from '@pdxui/core';

const dsUsers = [
  { id: 1, name: 'Alice Johnson', role: 'Lead' },
  { id: 2, name: 'Bob Smith', role: 'Developer' },
  { id: 3, name: 'Charlie Brown', role: 'Designer' },
  { id: 4, name: 'Diana Prince', role: 'PM' },
  { id: 5, name: 'Edward Norton', role: 'DevOps' },
  { id: 6, name: 'Fiona Apple', role: 'QA' },
  { id: 7, name: 'George Lucas', role: 'Architect' },
  { id: 8, name: 'Helen Troy', role: 'Lead' },
];

// pdx-data-source demo — pass ref directly to :source (select auto-extracts DataSource)
const slowTransport = delayTransport({
  transport: arrayTransport({ data: dsUsers, idField: 'id' }),
  readDelay: 1500,
});

let dsProviderRef = $signal(null);
```

**Custom Template — Snippets** — The `item` and `selected` snippets draw an option in the list and the chosen one in the trigger, with avatars, descriptions, icons: `item(option, index)` and `selected(option)`, where `option.raw` is the original entry.

```html
<div class="demo-row">
  <pdx-select label="Team member" :options="teamMembers" labelField="name" valueField="id" clearable placeholder="Select team member...">
    @snippet item(option) {
      <div class="team-option">
        <span class="team-avatar">{{ option.raw.initials }}</span>
        <div class="team-info">
          <span class="team-name">{{ option.label }}</span>
          <span class="team-role">{{ option.raw.role }}</span>
        </div>
      </div>
    }
    @snippet selected(option) {
      <span class="team-selected">
        <span class="team-avatar-sm">{{ option.raw.initials }}</span> {{ option.label }}
      </span>
    }
  </pdx-select>
</div>
```

```js
const teamMembers = [
  { id: 1, name: 'Alice Johnson', role: 'Lead', initials: 'AJ' },
  { id: 2, name: 'Bob Smith', role: 'Developer', initials: 'BS' },
  { id: 3, name: 'Charlie Brown', role: 'Designer', initials: 'CB' },
  { id: 4, name: 'Diana Prince', role: 'PM', initials: 'DP' },
];
```

**Width & Sizing** — Default is 100% width. Use inline styles or CSS classes to control width.

```html
<div class="demo-sizing">
  <pdx-select label="Color" :options="colors" placeholder="100% width (default)" />
  <pdx-select label="Color" :options="colors" placeholder="Fixed 200px" style="width: 200px" />
  <pdx-select label="Color" :options="colors" placeholder="Inline" style="width: auto; min-width: 150px; display: inline-block" />
</div>
```

```js
const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan', 'Teal'];
```

**Composition — Registration Form** — Realistic form with multiple selects.

```html
<div class="demo-form">
  <div class="field">
    <pdx-label text="Country"></pdx-label>
    <pdx-select :options="countries" searchable clearable placeholder="Select country..." />
  </div>
  <div class="field">
    <pdx-label text="Preferred Languages"></pdx-label>
    <pdx-select :options="languages" multiple searchable clearable placeholder="Select languages..." />
  </div>
  <div class="field">
    <pdx-label text="Role"></pdx-label>
    <pdx-select :options="roles" placeholder="Select role..." />
  </div>
</div>
```

```js
const countries = ['Argentina', 'Australia', 'Brazil', 'Canada', 'China', 'Denmark', 'Egypt', 'France', 'Germany', 'India', 'Italy', 'Japan', 'Mexico', 'Netherlands', 'Norway', 'Portugal', 'Spain', 'Sweden', 'Switzerland', 'United Kingdom', 'United States'];
const languages = ['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Hindi', 'Russian'];
const roles = ['Admin', 'Editor', 'Viewer', 'Moderator', 'Developer'];
```

