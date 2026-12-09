### `<pdx-tree>`

A hierarchy the user navigates.

**Use it when** the hierarchy stays on the page and is navigated — a folder pane, a category tree, an org
chart — and selecting is a consequence, not the purpose. **Not when** a form field's value is picked from a
hierarchy → `pdx-tree-select`; a path is chosen through columns → `pdx-cascader`.

**Pitfalls**
- A lazy node must say `isBranch: true`: without children and without the flag it renders as a leaf and
  `loadChildren` is never asked. `pdx-tree-select` uses the opposite flag, `isLeaf`.
- Ids come out as strings: `pdx-select` and `pdx-check` carry `String(node[idField])`, so `7` arrives as `"7"`.
- `pdx-check` lists the leaves and the fully-checked branches; a mixed parent is not in it.
- No prop holds the selection or the checks: you learn them from the events.
- It is not virtualized. An expand or a collapse inserts or removes that branch's rows in place; a select or a check
  only marks again the rows on screen.
- A branch's arrow is the theme's disclosure arrow: size and stroke it with `--pdx-disclosure-size` and
  `--pdx-disclosure-stroke`, shape it with `--pdx-disclosure-shape`. `--pdx-tree-twisty-size` and
  `--pdx-tree-twisty-stroke` still apply to the tree alone, for one release, as their aliases.

**Composes with** — its `node` snippet, `@snippet node(node, level, expanded) { … }`, for a custom
row. It shares the
`loadChildren(node) => Promise<Node[]>` shape with `pdx-tree-select` and `pdx-cascader`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `nodes` | — | T[] | `[]` | The roots. Children are read from `childrenField`. |
| `idField` | `idfield` | string | `'id'` | The field that identifies a node. |
| `labelField` | `labelfield` | string | `'label'` | The field rendered as the node's text, when there is no `node` slot. |
| `childrenField` | `childrenfield` | string | `'children'` | The field holding a node's children. |
| `selectionMode` | `selectionmode` | 'none' \| 'single' \| 'multiple' | `'none'` | 'none' \| 'single' \| 'multiple'. |
| `checkable` | `checkable` | boolean | `false` | Show a checkbox per node, tri-state over a branch's subtree. |
| `defaultExpandAll` | `defaultexpandall` | boolean | `false` | Open every branch on first render. |
| `loadChildren` | — | ((...args: unknown[]) => unknown) \| null | `null` | Fetch a branch's children the first time it opens. |
| `label` | `label` | string | `''` | Accessible name for the tree. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `selected` | — | string[] | `[]` | The ids of the selected nodes: a click writes it, and a page writes it to mark the node it shows. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `reload(id?)` | Show what a branch has now, for a change the tree cannot see — a folder made, a file deleted. A lazy branch is asked again: an open one at once, its group drawn again in place; a closed one the next time it opens. Without an id every loaded branch is. A failed ask keeps the children it had, and `pdx-load-error` says why. |
| `expand(id)` | Open the branch `id`, loading its children first if it must; resolves once its rows are drawn. |
| `collapse(id)` | Close the branch `id`. |

**Events:** `pdx-check` → `detail: { checked: string[] }` — `{ checked: string[] }` — the ids fully checked (a mixed parent is not one).; `pdx-expand` → `detail: { id: string; expanded: boolean }` — `{ id, expanded }` — one branch opened or closed.; `pdx-load-error` → `detail: { id: string; error: unknown }` — `{ id, error }` — `loadChildren` rejected; the branch stays askable.; `pdx-select` → `detail: { selected: string[] }` — `{ selected: string[] }` — the ids selected, after the change.; `selected-change` → `detail: { value: string[] }` — Fired when the component writes `selected`. Does not bubble.

**Renders:** roles `group` · `tree` · `treeitem`

**Slot:** `node` — Renders one node's label: a snippet `node(node, level, expanded)`.

**States:** `:state(loading)` — A lazy branch is loading: the tree is `aria-busy` too (A4).; `:state(disabled)` — `disabled` is set: a click opens and selects nothing.

**Parts:** `[data-part="root"]` — The `role="tree"`: one click and one keydown listener serve every row.; `[data-part="item"]` — A row, `role="treeitem"`, with its `aria-level`, `aria-posinset` and `aria-setsize` (A3).; `[data-part="group"]` — The `role="group"` of an open branch's children.; `[data-part="twisty"]` — A branch's open/closed marker.; `[data-part="check"]` — A row's checkbox, with `checkable`.; `[data-part="label"]` — A row's label.

**Tokens:** `--pdx-tree-level`; `--pdx-tree-twisty-size`; `--pdx-tree-twisty-stroke`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `TreeNode { isBranch?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Expanding** — Click a branch to open it. A leaf has no twisty, and no `aria-expanded` either — the pattern puts that attribute only where there is something to expand.

```html
<div class="demo-stack">
  <pdx-tree label="Project files" :nodes="files"></pdx-tree>
</div>
```

```js
import { files } from './state.pdx';
```

**Open on arrival** — `default-expand-all` shows the whole hierarchy at once — right for a small tree the user is meant to read rather than explore.

```html
<div class="demo-stack">
  <pdx-tree label="Documentation" default-expand-all :nodes="docs"></pdx-tree>
</div>
```

```js
import { docs } from './state.pdx';
```

**Selection** — `selection-mode` is `none` (navigate only), `single`, or `multiple` — where Ctrl-click and Space add to the selection.

```html
<div class="demo-stack">
  <div>
    <h3 class="pdx-txt-subheading">Single</h3>
    <pdx-tree label="Pick a folder" selection-mode="single" default-expand-all :nodes="files"></pdx-tree>
  </div>
  <div>
    <h3 class="pdx-txt-subheading">Multiple</h3>
    <pdx-tree label="Pick folders" selection-mode="multiple" default-expand-all :nodes="files"></pdx-tree>
  </div>
</div>
```

```js
import { files } from './state.pdx';
```

**Checkboxes, and the third state** — Checking a branch checks its subtree; checking some of its children leaves the branch mixed. That third state is the reason a tree is not a list with indents — and it is computed from the subtree, never stored, so it cannot go stale.

```html
<div class="demo-stack">
  <pdx-tree label="Permissions" checkable default-expand-all :nodes="permissions"></pdx-tree>
</div>
```

```js
const permissions = [
  {
    id: 'billing', label: 'Billing', children: [
      { id: 'billing-read', label: 'Read invoices' },
      { id: 'billing-write', label: 'Issue invoices' },
      { id: 'billing-refund', label: 'Refund' },
    ]
  },
  {
    id: 'users', label: 'Users', children: [
      { id: 'users-read', label: 'See users' },
      { id: 'users-write', label: 'Edit users' },
    ]
  },
];
```

**Children fetched when asked for** — `loadChildren` is called the first time a branch opens, and the branch's arrow turns into a spinning ring while it waits. The second server here fails on purpose: the branch stays askable, and `pdx-load-error` fires rather than the tree emptying itself.

```html
<div class="demo-stack">
  <pdx-tree label="Servers" :nodes="servers" :loadChildren="fetchChildren"></pdx-tree>
</div>
```

```js
// A branch whose children are not in the page yet: `isBranch` is what says "this one opens"
// before anything is known about what is inside it.
const servers = [
  { id: 'web-01', label: 'web-01', isBranch: true },
  { id: 'db-01', label: 'db-01', isBranch: true },
  { id: 'cache-01', label: 'cache-01 (this one fails)', isBranch: true },
];

const fetchChildren = (node) => new Promise((resolve, reject) => {
  setTimeout(() => {
    if (node.id === 'cache-01') { reject(new Error('host unreachable')); return; }
    resolve([
      { id: node.id + '-sda', label: '/dev/sda — 40 GB' },
      { id: node.id + '-sdb', label: '/dev/sdb — 200 GB' },
    ]);
  }, 600);
});
```

**Driven by the page** — `selected` is a model: `::selected` marks the node the page shows, and a click writes it back. `expand(id)` opens a branch, loading it first, and resolves once its rows are drawn, so a page can open a path one level at a time. `reload(id)` asks a loaded branch again, for a change the tree cannot see.

```html
<div class="demo-row">
  <button class="pdx-outline" type="button" @click="reveal()">Open reports/2026</button>
  <button class="pdx-outline" type="button" @click="addReport()">Add a report to 2026</button>
</div>
<pdx-tree :ref="tree" label="Folders" selection-mode="single" :nodes="roots" :loadChildren="childrenOf" ::selected="current"></pdx-tree>
<p class="pdx-txt-small">Selected: <strong>{{ current.join(', ') || '—' }}</strong></p>
```

```js
// A folder store the tree does not see: adding a report changes it, and `reload` is how the tree
// learns of it.
const folders = {
  reports: [{ id: '2025', label: '2025', isBranch: true }, { id: '2026', label: '2026', isBranch: true }],
  '2025': [{ id: 'q4-2025', label: 'q4.pdf' }],
  '2026': [{ id: 'q1-2026', label: 'q1.pdf' }],
};
const roots = [{ id: 'reports', label: 'reports', isBranch: true }, { id: 'readme', label: 'README.md' }];
const childrenOf = (node) => new Promise((resolve) => setTimeout(() => resolve((folders[node.id] ?? []).slice()), 300));

let tree = $signal(null);
let current = $signal(['readme']);

async function reveal() {
  await tree.expand('reports');
  await tree.expand('2026');
  current = ['2026'];
}

async function addReport() {
  const n = folders['2026'].length + 1;
  folders['2026'].push({ id: `q${n}-2026`, label: `q${n}.pdf` });
  await tree.reload('2026');
}
```

**The fields are yours** — A tree renders the objects the application already has: name the fields with `id-field`, `label-field` and `children-field` instead of converting the data to a shape the component prefers.

```html
<div class="demo-stack">
  <pdx-tree label="Org chart" default-expand-all id-field="code" label-field="name"
            children-field="reports" :nodes="org"></pdx-tree>
</div>
```

```js
const org = [
  {
    code: 'ceo', name: 'Chief Executive', reports: [
      {
        code: 'cto', name: 'Chief Technology', reports: [
          { code: 'eng', name: 'Engineering' },
          { code: 'inf', name: 'Infrastructure' },
        ]
      },
      { code: 'cfo', name: 'Chief Financial' },
    ]
  },
];
```

**Disabled** — Still readable, and out of the tab order.

```html
<div class="demo-stack">
  <pdx-tree label="Read-only tree" disabled default-expand-all :nodes="docs"></pdx-tree>
</div>
```

```js
import { docs } from './state.pdx';
```

**The arrow** — The disclosure arrow is the theme's: a chevron in most, the triangle of Apple's outline views in Cupertino. It is the same arrow in `pdx-tree-select`, a nav-menu group, a collapsible fieldset and a grid's group rows. Set `--pdx-disclosure-shape` to `chevron`, `triangle` or `plus` on any ancestor, with `--pdx-disclosure-size`, `-stroke`, `-rotation` and `-color`.

```html
<div class="demo-row">
  <div class="shape" pdx-disclosure-shape="chevron" style="--pdx-disclosure-shape: chevron">
    <span class="pdx-txt-small pdx-ink-muted">chevron</span>
    <pdx-tree label="Chevron arrows" :nodes="docs"></pdx-tree>
  </div>
  <div class="shape" pdx-disclosure-shape="triangle" style="--pdx-disclosure-shape: triangle">
    <span class="pdx-txt-small pdx-ink-muted">triangle</span>
    <pdx-tree label="Triangle arrows" :nodes="docs"></pdx-tree>
  </div>
  <div class="shape" pdx-disclosure-shape="plus" style="--pdx-disclosure-shape: plus">
    <span class="pdx-txt-small pdx-ink-muted">plus</span>
    <pdx-tree label="Plus arrows" :nodes="docs"></pdx-tree>
  </div>
</div>
```

```js
import { docs } from './state.pdx';
```

**In a screen** — What the component is for: the pane on the left of an editor, next to what it selects.

```html
<div class="explorer">
  <div class="explorer-pane">
    <pdx-tree label="Explorer" default-expand-all selection-mode="single" :nodes="files"></pdx-tree>
  </div>
  <div class="explorer-main">
    <p class="pdx-txt-small pdx-ink-muted">Pick a file on the left.</p>
  </div>
</div>
```

```js
import { files } from './state.pdx';
```

