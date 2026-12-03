### `<pdx-tree-select>`

Select from a tree of options.

**Use it when** a form field's value is chosen from a hierarchy: an input that opens, is bound to `value`,
and closes on the pick. **Not when** the tree stays on the page → `pdx-tree`; the options are flat
→ `pdx-select`; checking a branch should check its subtree → `pdx-tree` with `checkable` (here `multiple`
toggles only the node clicked).

**Pitfalls**
- In single mode a branch cannot be chosen: a click on it expands it.
- With `loadChildren`, every node without `isLeaf: true` counts as a branch, so it cannot be selected either.
  Mark the leaves.
- `searchable` matches labels in declared `children` only: a node inside a branch fetched by `loadChildren` is
  not found unless its branch matches.
- Nodes have a fixed shape, `{ value, label, children?, disabled?, isLeaf? }`: no `idField` / `labelField` as on
  `pdx-tree`.

**Composes with** — it shares the `loadChildren` shape with `pdx-tree` and `pdx-cascader`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `options` | — | T[] | `[]` | Tree of options |
| `multiple` | `multiple` | boolean | `false` | Allow multiple selection |
| `placeholder` | `placeholder` | string | `''` | Placeholder |
| `label` | `label` | string | `''` | Accessible name (aria-label) for the trigger; falls back to placeholder |
| `searchable` | `searchable` | boolean | `false` | Show search filter |
| `clearable` | `clearable` | boolean | `true` | Clearable |
| `disabled` | `disabled` | boolean | `false` | Disabled |
| `expandAll` | `expandall` | boolean | `false` | Expand all nodes initially |
| `loadChildren` | — | ((...args: unknown[]) => unknown) \| null | `null` | Lazy load: (node) => Promise<TreeSelectNode[]> |
| `name` | `name` | string | `''` | Form field name |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | — | string \| string[] \| null | `null` | The selected node's value, or the values when `multiple`. A form submits one entry per value under the name (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getLabel()` | The label of the selected node, or the labels joined with ', ' when `multiple`. |
| `clear()` | Clears the value. |
| `show()` | Open the popup. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-clear` — Fired when the clear button or `clear()` empties the selection, after its `value-change`.; `pdx-load-error` → `detail: { node: TreeSelectNode; error: unknown }` — Fired when `loadChildren` rejects; the branch stays askable and can be reopened.; `value-change` → `detail: { value: string | string[] | null }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `combobox` · `tree` · `treeitem`

**Slot:** `node` — Renders one node's label: a snippet `node(node, level, expanded)`.

**States:** `:state(open)` — The popup is open.; `:state(disabled)` — `disabled` is set.; `:state(loading)` — A branch's children are being fetched by `loadChildren`.

**Parts:** `[data-part="root"]` — The trigger, the combobox: the frame, its border and background.; `[data-part="clear"]` — The clear button, while `clearable`, something is chosen and not `disabled`.; `[data-part="popup"]` — The floating panel that holds the tree.; `[data-part="search"]` — The search field atop the panel, while `searchable`.; `[data-part="tree"]` — The `role="tree"`.; `[data-part="node"]` — A node of the tree, a `role="treeitem"` row.; `[data-part="toggle"]` — A node's expand button; a leaf's is there, hidden, to keep the labels aligned.

**Tokens:** `--pdx-input-border-color` — The trigger is the text input's frame, `.pdx-input-wrap`, and reads pdx-input's tokens (#761): its border at rest (the outlined input style).; `--pdx-input-border-color-focus` — The frame's border while focused (the outlined input style).; `--pdx-input-border-width` — The frame's bottom border, in the filled input style.; `--pdx-input-focus-ring` — The ring around the frame while focused.; `--pdx-input-min-height` — The frame's height, at the md size.; `--pdx-select-caret-size` — The caret's box, pdx-select's caret (#1461): a theme sets it on `.pdx-select-caret` for the three pickers.; `--pdx-select-caret-stroke` — The caret's stroke width.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `TreeSelectNode { value: string; label: string; children?: TreeSelectNode[]; disabled?: boolean; isLeaf?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Single Select** — Click a leaf node to select. Parent nodes expand/collapse.

```html
<div class="demo-row">
  <pdx-tree-select label="Department" :options="departments" placeholder="Select department"></pdx-tree-select>
</div>
```

```js
import { departments } from './state.pdx';
```

**Multi Select** — Check multiple nodes with checkboxes.

```html
<div class="demo-row">
  <pdx-tree-select label="Departments" multiple :options="departments" placeholder="Select departments"></pdx-tree-select>
</div>
```

```js
import { departments } from './state.pdx';
```

**Searchable**

```html
<div class="demo-row">
  <pdx-tree-select label="Department" searchable :options="departments" placeholder="Search..."></pdx-tree-select>
</div>
```

```js
import { departments } from './state.pdx';
```

**Expand All**

```html
<div class="demo-row">
  <pdx-tree-select label="Department" expandall :options="departments" placeholder="All expanded"></pdx-tree-select>
</div>
```

```js
import { departments } from './state.pdx';
```

**Pre-selected**

```html
<div class="demo-row">
  <pdx-tree-select label="Department" :options="departments" :value="'frontend'"></pdx-tree-select>
</div>
```

```js
import { departments } from './state.pdx';
```

**The arrow** — The same disclosure arrow as `pdx-tree`, shaped by the theme. Set `--pdx-disclosure-shape` to `chevron`, `triangle` or `plus` on any ancestor, with `--pdx-disclosure-size`, `-stroke`, `-rotation` and `-color`.

```html
<div class="demo-row">
  <div class="shape" pdx-disclosure-shape="chevron" style="--pdx-disclosure-shape: chevron">
    <pdx-tree-select label="Chevron" expandall :options="departments" placeholder="chevron"></pdx-tree-select>
  </div>
  <div class="shape" pdx-disclosure-shape="triangle" style="--pdx-disclosure-shape: triangle">
    <pdx-tree-select label="Triangle" expandall :options="departments" placeholder="triangle"></pdx-tree-select>
  </div>
  <div class="shape" pdx-disclosure-shape="plus" style="--pdx-disclosure-shape: plus">
    <pdx-tree-select label="Plus" expandall :options="departments" placeholder="plus"></pdx-tree-select>
  </div>
</div>
```

```js
import { departments } from './state.pdx';
```

