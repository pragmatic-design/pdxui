### `<pdx-autocomplete>`

Suggestions as you type.

**Takes a DataSource:** bind one to `:source`, or place the component inside a [`<pdx-data-source>`](../../pdxui-data/references/pdx-data-source.md), which it injects.

**Use it when** the field is free text with suggestions: a city, a tag, a name the list may not hold.
**Not when** the value must be one of the options → `pdx-select`; `force-selection` only clears a non-matching text
on blur.

**Pitfalls**
- After a pick, `el.value` is the CODE from `value-field`, not the label the input shows: that is
  `el.getText()`, and the picked suggestion `el.getSelectedItem()`.
- Typing emits `query-change` with the text and, without `force-selection`, `value-change` too: free text
  is the value as it is typed, as `pdx-input`'s. A pick then writes the option's value. With
  `force-selection` the value changes only on a pick, a clear, or a wipe on blur.
- `force-selection` compares the typed text with the labels, case-insensitively, 150 ms after blur.
- Suggestions appear from `min-length` characters (default 1), at most `max-items` (default 10).
- `remote` filters the source with `contains` on `label-field`: the server has to honour that operator.

**Composes with** `pdx-data-source` (wrap it and the source is injected, no `:source` needed) · `pdx-form`
(bound through its model, `::value="f.x"`).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `suggestions` | — | T[] | `[]` | The list of suggestions to match against. |
| `source` | — | Record<string, unknown> \| null | `null` | The data source to render from. |
| `labelField` | `labelfield` | string | `'label'` | Object field used as the visible label. |
| `valueField` | `valuefield` | string | `'value'` | Object field used as the value. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `label` | `label` | string | `''` | Visible label text. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `minLength` | `minlength` | number | `1` | Minimum characters before suggestions appear. |
| `debounce` | `debounce` | number | `200` | Delay (ms) before querying after a keystroke. |
| `forceSelection` | `forceselection` | boolean | `false` | Require the value to be one of the suggestions. |
| `highlight` | `highlight` | boolean | `true` | Highlights the matched substring in suggestions. |
| `clearable` | `clearable` | boolean | `false` | Shows a clear button to reset the value. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `maxItems` | `maxitems` | number | `10` | Maximum number of suggestions to show. |
| `remote` | `remote` | boolean | `false` | Enable server-side filtering via DataSource.setFilter() with debounce. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `success` | `success` | boolean | `false` | Applies the success state styling. |
| `warning` | `warning` | boolean | `false` | Applies the warning state styling. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | unknown | `''` | The model's value. A form submits it: a picked suggestion's value, not the label shown; free text as typed (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Open the popup. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |
| `clear()` | Clears the value. |
| `getText()` | The text the field shows: the picked suggestion's label, or the free text. |
| `getSelectedItem()` | The suggestion last picked, as given; null when the value is free text or set from outside. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-clear` — Fired when the clear button empties the field, after its `value-change`.; `query-change` → `detail: { value: string }` — The text typed, on each keystroke: the query the suggestions are filtered by.; `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `combobox` · `listbox` · `option` · `status`

**Injects:** `DataSourceContext` (optional)

**Slot:** `option` — Renders one option: a snippet `option(option, index, highlighted)`; `option.raw` is the original item.

**States:** `:state(open)` — The popup is open.; `:state(invalid)` — `error` is set.; `:state(success)` — `success` is set.; `:state(warning)` — `warning` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(loading)` — `loading` is set, or the DataSource is loading.

**Parts:** `[data-part="root"]` — The frame: border, background and the states' colours.; `[data-part="input"]` — The native `<input>`, the combobox.; `[data-part="clear"]` — The clear button, while `clearable` and something is typed.; `[data-part="spinner"]` — The loading spinner, while loading.; `[data-part="popup"]` — The floating panel that holds the list.; `[data-part="list"]` — The `role="listbox"`.; `[data-part="option"]` — A suggestion of the list.

**Tokens:** `--pdx-input-border-color` — The trigger is the text input's frame, `.pdx-input-wrap`, and reads pdx-input's tokens (#761): its border at rest (the outlined input style).; `--pdx-input-border-color-focus` — The frame's border while focused (the outlined input style).; `--pdx-input-border-color-invalid` — The frame's border in the invalid state.; `--pdx-input-border-color-success` — The frame's border in the success state.; `--pdx-input-border-color-warning` — The frame's border in the warning state.; `--pdx-input-border-width` — The frame's bottom border, in the filled input style.; `--pdx-input-min-height` — The frame's height, at the md size.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic — Local Suggestions** — Pass an array of strings. Suggestions appear after typing.

```html
<div class="demo-box">
  <pdx-autocomplete
    placeholder="Type a fruit..."
    :suggestions="fruits"
    clearable
    @value-change="onFruitChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Selected: {{ fruitValue }}</p>
</div>
```

```js
// ─── Basic fruits ───
const fruits = ['Apple', 'Apricot', 'Avocado', 'Banana', 'Blackberry', 'Blueberry', 'Cherry', 'Coconut', 'Cranberry', 'Date', 'Dragon Fruit', 'Fig', 'Grape', 'Grapefruit', 'Guava', 'Kiwi', 'Lemon', 'Lime', 'Lychee', 'Mango', 'Melon', 'Nectarine', 'Orange', 'Papaya', 'Passion Fruit', 'Peach', 'Pear', 'Pineapple', 'Plum', 'Pomegranate', 'Raspberry', 'Strawberry', 'Watermelon'];

let fruitValue = $signal('');

function onFruitChange(e) { fruitValue = e.detail.value ?? e.detail; }
```

**Object Array — Custom Fields** — Use `label-field` and `value-field` for object arrays. The input shows the label; The value is the value field; `getText()` is the label shown and `getSelectedItem()` the whole item.

```html
<div class="demo-box">
  <pdx-autocomplete
    placeholder="Search a city..."
    :suggestions="cities"
    labelField="name"
    valueField="code"
    @value-change="onCityChange" />
  <p class="pdx-txt-small pdx-ink-muted result">City: {{ cityValue }}</p>
</div>
```

```js
// ─── Cities (objects) ───
const cities = [
  { name: 'Rome', code: 'FCO' }, { name: 'Milan', code: 'MXP' }, { name: 'Naples', code: 'NAP' },
  { name: 'Turin', code: 'TRN' }, { name: 'Florence', code: 'FLR' }, { name: 'Venice', code: 'VCE' },
  { name: 'Bologna', code: 'BLQ' }, { name: 'Genoa', code: 'GOA' }, { name: 'Palermo', code: 'PMO' },
  { name: 'Bari', code: 'BRI' }, { name: 'Catania', code: 'CTA' }, { name: 'Verona', code: 'VRN' },
];

let cityValue = $signal('');

function onCityChange(e) { cityValue = e.detail.value ? e.currentTarget.getText() + ' (value: ' + e.detail.value + ')' : ''; }
```

**Remote Search — DataSource** — Connect to a DataSource for server-side search. Built-in debounce (300ms). Type at least 2 characters to search.

```html
<div class="demo-box">
  <pdx-autocomplete
    placeholder="Search countries..."
    :source="countryDS"
    labelField="name"
    valueField="code"
    :debounce="300"
    :min-length="2"
    remote
    @value-change="onCountryChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Country: {{ countryValue }}</p>
</div>
```

```js
import { createDataSource, delayTransport, arrayTransport } from '@pdxui/core';

// ─── Remote DataSource (simulated) ───
const allCountries = [
  { name: 'Afghanistan', code: 'AF' }, { name: 'Albania', code: 'AL' }, { name: 'Algeria', code: 'DZ' },
  { name: 'Argentina', code: 'AR' }, { name: 'Australia', code: 'AU' }, { name: 'Austria', code: 'AT' },
  { name: 'Belgium', code: 'BE' }, { name: 'Brazil', code: 'BR' }, { name: 'Canada', code: 'CA' },
  { name: 'Chile', code: 'CL' }, { name: 'China', code: 'CN' }, { name: 'Colombia', code: 'CO' },
  { name: 'Czech Republic', code: 'CZ' }, { name: 'Denmark', code: 'DK' }, { name: 'Egypt', code: 'EG' },
  { name: 'Finland', code: 'FI' }, { name: 'France', code: 'FR' }, { name: 'Germany', code: 'DE' },
  { name: 'Greece', code: 'GR' }, { name: 'Hungary', code: 'HU' }, { name: 'India', code: 'IN' },
  { name: 'Indonesia', code: 'ID' }, { name: 'Ireland', code: 'IE' }, { name: 'Israel', code: 'IL' },
  { name: 'Italy', code: 'IT' }, { name: 'Japan', code: 'JP' }, { name: 'Mexico', code: 'MX' },
  { name: 'Netherlands', code: 'NL' }, { name: 'New Zealand', code: 'NZ' }, { name: 'Norway', code: 'NO' },
  { name: 'Poland', code: 'PL' }, { name: 'Portugal', code: 'PT' }, { name: 'Romania', code: 'RO' },
  { name: 'Russia', code: 'RU' }, { name: 'South Korea', code: 'KR' }, { name: 'Spain', code: 'ES' },
  { name: 'Sweden', code: 'SE' }, { name: 'Switzerland', code: 'CH' }, { name: 'Turkey', code: 'TR' },
  { name: 'Ukraine', code: 'UA' }, { name: 'United Kingdom', code: 'GB' }, { name: 'United States', code: 'US' },
];

const countryDS = createDataSource({ transport: delayTransport({ transport: arrayTransport({ data: allCountries }), readDelay: 600 }), pageSize: 0 });
let countryValue = $signal('');

function onCountryChange(e) { countryValue = e.detail.value ?? e.detail; }
```

**Force Selection** — With `force-selection`, the input clears on blur if the text does not match a suggestion. Try typing something that is not in the list, then click outside.

```html
<div class="demo-box">
  <pdx-autocomplete
    placeholder="Must match a color..."
    :suggestions="colors"
    force-selection
    @value-change="onColorChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Color: {{ colorValue }}</p>
</div>
```

```js
// ─── Force selection (colors) ───
const colors = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet', 'Pink', 'Cyan', 'Magenta', 'Teal', 'Navy', 'Coral', 'Salmon', 'Gold'];

let colorValue = $signal('');

function onColorChange(e) { colorValue = e.detail.value ?? e.detail; }
```

**Highlight Matching** — Matching text is highlighted by default (`highlight` prop). Type a few characters to see the match highlighted in bold.

```html
<div class="demo-box">
  <pdx-autocomplete
    placeholder="Type to see highlights..."
    :suggestions="languages"
    highlight />
</div>
```

```js
// ─── Highlight (languages) ───
const languages = ['JavaScript', 'TypeScript', 'Python', 'Rust', 'Go', 'Java', 'C#', 'C++', 'Ruby', 'Swift', 'Kotlin', 'Dart', 'PHP', 'Scala', 'Elixir', 'Haskell', 'Clojure', 'F#'];
```

**Cascading — `<pdx-data-source>` Wrapper** — Wrap with `<pdx-data-source>` — the autocomplete discovers the DataSource automatically via Context Protocol. No `:source` prop needed.

```html
<div class="demo-box">
  <pdx-data-source :data="programmingLangs" auto-load>
    <pdx-autocomplete
      placeholder="Search language..."
      highlight
      @value-change="onLangChange" />
  </pdx-data-source>
  <p class="pdx-txt-small pdx-ink-muted result">Language: {{ langValue }}</p>
</div>
```

```js
// ─── Declarative DataSource ───
const programmingLangs = ['JavaScript', 'TypeScript', 'Python', 'Rust', 'Go', 'Java', 'C#', 'C++', 'Ruby', 'Swift', 'Kotlin', 'Dart', 'PHP', 'Scala', 'Elixir', 'Haskell', 'Clojure', 'F#', 'Erlang', 'Lua', 'R', 'Julia', 'Zig', 'Nim', 'Crystal', 'OCaml', 'Perl', 'COBOL', 'Fortran', 'Assembly'];

let langValue = $signal('');

function onLangChange(e) { langValue = e.detail.value ?? e.detail; }
```

**Select — Creatable Mode** — `pdx-select` with `creatable` prop — type a new value and press Enter or click "Create" to add it. Emits `pdx-create`, before the option is selected; `preventDefault()` on it selects nothing.

```html
<div class="demo-box">
  <pdx-select
    placeholder="Pick or create a tag..."
    :options="tags"
    searchable
    creatable
    clearable
    @pdx-create="onTagCreate"
    @value-change="onTagChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Tag: {{ tagValue }}</p>
  @if (createdTags.length > 0) {
    <p class="pdx-txt-small pdx-ink-muted">Created: {{ createdTags.join(', ') }}</p>
  }
</div>
```

```js
// ─── Select creatable (tags) ───
let tags = $signal(['Bug', 'Feature', 'Enhancement', 'Documentation', 'Help Wanted', 'Good First Issue']);

let tagValue = $signal('');
let createdTags = $signal([]);

function onTagCreate(e) {
  const val = e.detail.value ?? e.detail;
  tags = tags.slice().concat([val]);
  createdTags = createdTags.slice().concat([val]);
}

function onTagChange(e) { tagValue = e.detail.value ?? e.detail; }
```

**Autocomplete vs Select**

```html
<div class="comparison">
  <div class="comparison-col">
    <h3 class="pdx-txt-subheading">pdx-autocomplete</h3>
    <ul class="pdx-txt-small">
      <li>Value is <strong>free text</strong></li>
      <li>Suggestions are optional hints</li>
      <li>User can type anything</li>
      <li>Use for: search, address, mentions</li>
    </ul>
  </div>
  <div class="comparison-col">
    <h3 class="pdx-txt-subheading">pdx-select</h3>
    <ul class="pdx-txt-small">
      <li>Value is from a <strong>fixed list</strong></li>
      <li>Options are the only choices</li>
      <li>With <code>creatable</code>: user can add new options</li>
      <li>Use for: dropdowns, pickers, filters</li>
    </ul>
  </div>
</div>
```

