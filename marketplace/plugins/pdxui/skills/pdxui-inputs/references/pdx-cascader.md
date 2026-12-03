### `<pdx-cascader>`

Drill through nested options.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `options` | — | T[] | `[]` | Tree of options |
| `placeholder` | `placeholder` | string | `''` | Placeholder text |
| `label` | `label` | string | `''` | Accessible name (aria-label) for the trigger; falls back to placeholder |
| `searchable` | `searchable` | boolean | `false` | Show search input for filtering |
| `separator` | `separator` | string | `' / '` | Separator for display text (default: ' / ') |
| `clearable` | `clearable` | boolean | `true` | Clearable |
| `disabled` | `disabled` | boolean | `false` | Disabled |
| `changeOnSelect` | `changeonselect` | boolean | `false` | Allow selecting non-leaf nodes |
| `loadChildren` | — | ((...args: unknown[]) => unknown) \| null | `null` | Lazy load function: (node) => Promise<CascaderNode[]> |
| `name` | `name` | string | `''` | Form field name |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | — | string[] | `[]` | The path, one option's value per level. A form submits one entry per level under the name (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getLabels()` | The labels of the current path, from the root down. |
| `clear()` | Clears the value. |
| `show()` | Open the popup. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-clear` — Fired when the clear button or `clear()` empties the path, after its `value-change`.; `pdx-load-error` → `detail: { node: CascaderNode; error: unknown }` — Fired when `loadChildren` rejects; the branch stays askable and can be clicked again.; `value-change` → `detail: { value: string[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `combobox` · `listbox` · `option` · `status`

**Slot:** `option` — Renders one option in a column: a snippet `option(node, level, selected)`.

**States:** `:state(open)` — The popup is open.; `:state(disabled)` — `disabled` is set.; `:state(loading)` — A branch's children are being fetched by `loadChildren`.

**Parts:** `[data-part="root"]` — The trigger, the combobox: the frame, its border and background.; `[data-part="clear"]` — The clear button, while `clearable`, something is chosen and not `disabled`.; `[data-part="popup"]` — The floating panel that holds the columns, or the search results.; `[data-part="search"]` — The search field atop the panel, while `searchable`.; `[data-part="list"]` — A column, or the list of search results: a `role="listbox"`.; `[data-part="option"]` — An option of a column, or a search result.; `[data-part="spinner"]` — The spinner of a branch being fetched by `loadChildren`.

**Tokens:** `--pdx-input-border-color` — The trigger is the text input's frame, `.pdx-input-wrap`, and reads pdx-input's tokens (#761): its border at rest (the outlined input style).; `--pdx-input-border-color-focus` — The frame's border while focused (the outlined input style).; `--pdx-input-border-width` — The frame's bottom border, in the filled input style.; `--pdx-input-focus-ring` — The ring around the frame while focused.; `--pdx-input-min-height` — The frame's height, at the md size.; `--pdx-select-caret-size` — The caret's box, pdx-select's caret (#1461): a theme sets it on `.pdx-select-caret` for the three pickers.; `--pdx-select-caret-stroke` — The caret's stroke width.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `CascaderNode { value: string; label: string; children?: CascaderNode[]; isLeaf?: boolean; disabled?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Cascader** — Click to open, drill down through levels.

```html
<div class="demo-row">
  <pdx-cascader :options="locations" placeholder="Select location"></pdx-cascader>
</div>
```

```js
import { locations } from './state.pdx';
```

**Pre-selected Value**

```html
<div class="demo-row">
  <pdx-cascader :options="locations" :value="['europe', 'italy', 'rome']"></pdx-cascader>
</div>
```

```js
import { locations } from './state.pdx';
```

**Searchable** — Type to filter across all levels. Shows flattened results with full path.

```html
<div class="demo-row">
  <pdx-cascader searchable :options="locations" placeholder="Search location..."></pdx-cascader>
</div>
```

```js
import { locations } from './state.pdx';
```

**Change on Select (Non-leaf)** — Allow selecting intermediate nodes, not just leaves.

```html
<div class="demo-row">
  <pdx-cascader :options="locations" changeonselect placeholder="Select any level"></pdx-cascader>
</div>
```

```js
import { locations } from './state.pdx';
```

**Disabled Items**

```html
<div class="demo-row">
  <pdx-cascader :options="disabledLocations" placeholder="Some items disabled"></pdx-cascader>
</div>
```

```js
const disabledLocations = [
  {
    value: 'europe', label: 'Europe', children: [
      { value: 'italy', label: 'Italy', children: [
        { value: 'rome', label: 'Rome' },
        { value: 'milan', label: 'Milan', disabled: true },
      ]},
      { value: 'france', label: 'France', disabled: true, children: [
        { value: 'paris', label: 'Paris' },
      ]},
    ]
  },
  {
    value: 'asia', label: 'Asia', children: [
      { value: 'japan', label: 'Japan', children: [
        { value: 'tokyo', label: 'Tokyo' },
      ]},
    ]
  },
];
```

**Lazy Loading** — `loadChildren` fetches a node's children the first time it is opened; the column says "Loading..." meanwhile. Here each country's regions arrive after 600&nbsp;ms. A node marked `isLeaf: true` is never asked.

```html
<div class="demo-row">
  <pdx-cascader :options="lazyCountries" :load-children="loadRegions" placeholder="Pick a region"></pdx-cascader>
</div>
```

```js
// Lazy loading: the countries have no children until opened; loadRegions stands in for a server.
const lazyCountries = [
  { value: 'it', label: 'Italy', isLeaf: false },
  { value: 'fr', label: 'France', isLeaf: false },
  { value: 'jp', label: 'Japan', isLeaf: false },
];

const REGIONS = {
  it: ['Lazio', 'Lombardy', 'Tuscany'],
  fr: ['Brittany', 'Normandy', 'Provence'],
  jp: ['Hokkaido', 'Kansai', 'Kanto'],
};

function loadRegions(node) {
  return new Promise((resolve) => setTimeout(() => resolve(
    (REGIONS[node.value] || []).map((label) => ({ value: label.toLowerCase(), label, isLeaf: true })),
  ), 600));
}
```

**Custom Separator**

```html
<div class="demo-row">
  <pdx-cascader :options="locations" :value="['asia', 'japan', 'tokyo']" separator=" → "></pdx-cascader>
</div>
```

```js
import { locations } from './state.pdx';
```

