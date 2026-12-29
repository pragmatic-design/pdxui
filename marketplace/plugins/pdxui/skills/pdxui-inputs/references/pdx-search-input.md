### `<pdx-search-input>`

Search box with clear and shortcuts.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `placeholder` | `placeholder` | string | `''` | The input's placeholder. Empty: the search-input.placeholder component string, «Search...». |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `debounce` | `debounce` | number | `300` | Debounce delay in ms for pdx-search event (0 = no debounce) |
| `shortcut` | `shortcut` | string | `''` | Keyboard shortcut hint displayed in suffix (e.g. "Ctrl+K") |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `selectText()` | Select the whole text, so the next keystroke replaces it. Does not focus first. |

**Events:** `pdx-blur` — The searchbox lost focus.; `pdx-clear` — The clear button or Escape emptied the field, after its `value-change`.; `pdx-focus` — The searchbox received focus.; `pdx-search` → `detail: { value: string }` — The query, after the debounce or on Enter; not repeated for the same text.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `searchbox` · `status`

**States:** `:state(disabled)` — `disabled` is set.; `:state(loading)` — `loading` is set.

**Parts:** `[data-part="root"]` — The frame: border, background and the states' colours.; `[data-part="input"]` — The native `<input type="search">`, the searchbox a form submits.; `[data-part="prefix"]` — The space before the text: the search icon, or the spinner while `loading`.; `[data-part="spinner"]` — The loading spinner, a `role="status"`, while `loading`.; `[data-part="clear"]` — The clear button, while there is text.; `[data-part="shortcut"]` — The `shortcut` hint, while the field is empty.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Built-in Pragmatic Icons**

```html
<pdx-search-input class="icon-search" aria-label="Search the icons" :placeholder="'Search ' + iconCount + ' icons'"
  :value="query" @value-change="e => query = e.detail.value"></pdx-search-input>

@for (groups as g; track g.key) {
  <h3 class="pdx-txt-subheading icon-group" :data-group="g.key">{{ g.key }} <span class="pdx-ink-muted">{{ g.names.length }}</span></h3>
  <div class="icon-grid">
    @for (g.names as name; track name) {
      <button type="button" class="icon-cell" :data-icon="name" :title="name" :aria-label="'Show ' + name" @click="show(name)">
        <pdx-icon :name="name" size="lg"></pdx-icon>
        <span class="pdx-txt-caption icon-name">{{ name }}</span>
      </button>
    }
  </div>
}
@if (groups.length === 0) {
  <p class="pdx-txt-small pdx-ink-muted">No icon's name contains “{{ query }}”.</p>
}

<!-- One icon, explained: its sizes, and the snippets that use it. Closing returns focus to its cell. -->
<pdx-dialog ::open="detailOpen" :title="shown">
  <p class="pdx-txt-small pdx-ink-muted">The five sizes, on the surface and on the primary colour.</p>
  <div class="icon-sizes">
    @for (SIZES as s; track s) {
      <span class="icon-size"><pdx-icon :name="shown" :size="s"></pdx-icon><span class="pdx-txt-caption pdx-ink-muted">{{ s }}</span></span>
    }
  </div>
  <div class="icon-on-primary">
    @for (SIZES as s; track s) {
      <pdx-icon :name="shown" :size="s"></pdx-icon>
    }
  </div>
  <ul class="icon-snippets">
    @for (snippets as snip; track snip.what) {
      <li>
        <div class="icon-snippet-head">
          <span class="pdx-txt-small">{{ snip.what }}</span>
          <pdx-button size="sm" variant="ghost" :aria-label="'Copy ' + snip.what" @click="copy(snip.code)">Copy</pdx-button>
        </div>
        <pre class="icon-snippet"><code>{{ snip.code }}</code></pre>
        @if (snip.note) {
          <p class="pdx-txt-caption pdx-ink-muted">{{ snip.note }}</p>
        }
      </li>
    }
  </ul>
  <p class="pdx-txt-small pdx-ink-muted">A name written in a template is imported by the compiler, so the page ships that icon and no other. A name computed at runtime loads on demand, the first time it is drawn.</p>
</pdx-dialog>
<pdx-toast position="top-right"></pdx-toast>
```

```js
import { getPragmaticIconNames, PRAGMATIC_ICON_COUNT } from '@pdxui/ui/icon/pragmatic-icons';
import { toast } from '@pdxui/ui/toast';

const allNames = getPragmaticIconNames();
let iconCount = $signal(PRAGMATIC_ICON_COUNT);
let query = $signal('');

/**
 * The names grouped by their first word (`arrow-left` in "arrow"); the icon data has no categories.
 * A word only one name starts with goes in "other", at the end.
 */
function grouped(names) {
  const by = new Map();
  for (const n of names) {
    const key = n.split('-')[0];
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(n);
  }
  const out = [];
  const other = [];
  for (const [key, list] of by) {
    if (list.length > 1) out.push({ key, names: list });
    else other.push(...list);
  }
  out.sort((a, b) => a.key.localeCompare(b.key));
  if (other.length) out.push({ key: 'other', names: other.sort() });
  return out;
}

const groups = $derived(grouped(allNames.filter((n) => n.includes(query.trim().toLowerCase()))));

// ─── The icon's dialog ───────────────────────
/** pdx-icon's named sizes, smallest first: 12, 16, 20, 24 and 32px. */
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
let shown = $signal('');
let detailOpen = $signal(false);

/** Open the dialog on one icon. */
function show(name) {
  shown = name;
  detailOpen = true;
}

/** The ways to use the icon shown, each a snippet to copy. */
const snippets = $derived(shown ? [
  { what: 'The icon', code: `<pdx-icon name="${shown}"></pdx-icon>` },
  { what: 'Sized, with a meaning', code: `<pdx-icon name="${shown}" size="lg" label="…"></pdx-icon>`,
    note: 'Without label the icon is decorative: hidden from assistive technology. Give it one when it is the only thing that says what it means.' },
  { what: 'In a button', code: `<pdx-button><pdx-icon name="${shown}"></pdx-icon>Label</pdx-button>` },
  { what: 'Through a component\'s icon prop', code: `<pdx-empty-state icon="${shown}" title="Nothing here yet"></pdx-empty-state>`,
    note: 'Every icon prop takes a name: the compiler imports the icon as it does for pdx-icon.' },
] : []);

/** A snippet on the clipboard, and a toast that says so — or that the browser refused it. */
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Copied ${text}`);
  } catch {
    toast.warning(`The browser did not allow the copy: ${text}`);
  }
}
```

**Filter** — Bind a search box to `filter`: the menu keeps the entries whose label matches, case and accents aside, and the groups above them, open, with the match marked. Clear it and the groups open before are open again. A screen reader hears how many entries matched.

```html
<div class="demo-stack">
  <pdx-search-input aria-label="Filter the menu" placeholder="Filter the menu"
    :value="query" @value-change="e => query = e.detail.value"></pdx-search-input>
  <div class="demo-sidebar">
    <pdx-nav-menu :items="nestedItems" :filter="query" activekey="users"></pdx-nav-menu>
  </div>
</div>
```

```js
import { nestedItems } from './state.pdx';

let query = $signal('');
```

**Search Input** — Search icon prefix, auto-clearable, debounced `pdx-search` event. Press Escape to clear. Enter for immediate search.

```html
<div class="demo-stack">
  <pdx-form-field label="Basic Search">
    <pdx-search-input placeholder="Search users..."></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="With Keyboard Shortcut">
    <pdx-search-input placeholder="Search commands..." shortcut="Ctrl+K"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Loading State">
    <pdx-search-input placeholder="Searching..." loading value="react"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Custom Debounce (500ms)">
    <pdx-search-input placeholder="Type slowly..." debounce="500"></pdx-search-input>
  </pdx-form-field>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Sizes</h3>
<div class="demo-stack">
  <pdx-search-input size="sm" placeholder="Small search..."></pdx-search-input>
  <pdx-search-input placeholder="Default search..."></pdx-search-input>
  <pdx-search-input size="lg" placeholder="Large search..."></pdx-search-input>
</div>
```

**Search a directory**

```html
<pdx-form-field label="Find a colleague">
  <pdx-search-input ::value="query" placeholder="Search by name"></pdx-search-input>
</pdx-form-field>
<output>{{ matches.length ? matches.length + ' of ' + people.length : 'No matches' }}</output>
<ul>
  @for (matches as person; track person) {
    <li>{{ person }}</li>
  }
</ul>
```

```js
const people = ['Mira Lee', 'Daniel Rios', 'Avery Evans'];
let query = $signal('');
const matches = $derived(people.filter(name => name.toLowerCase().includes(query.trim().toLowerCase())));
```

**States**

```html
<div class="demo-stack">
  <pdx-form-field label="Loading State">
    <pdx-search-input placeholder="Searching..." loading value="react"></pdx-search-input>
  </pdx-form-field>

  <pdx-form-field label="Custom Debounce (500ms)">
    <pdx-search-input placeholder="Type slowly..." debounce="500"></pdx-search-input>
  </pdx-form-field>
</div>
```

**Sizes**

```html
<div class="demo-stack">
  <pdx-search-input size="sm" placeholder="Small search..."></pdx-search-input>
  <pdx-search-input placeholder="Default search..."></pdx-search-input>
  <pdx-search-input size="lg" placeholder="Large search..."></pdx-search-input>
</div>
```

**Organization chart** — Follow a reporting line, find a colleague or switch to the full outline. Both views keep the same person selected.

```html
<div class="tools">
  <pdx-search-input aria-label="Find a colleague" placeholder="Search by name"
    :value="query" @value-change="query = $event.detail.value"></pdx-search-input>
  <pdx-segmented label="Directory view" size="sm" :options="views" ::value="view"></pdx-segmented>
</div>
@if (query.trim()) {
  <div class="matches">
    @for (matches as person; track person.id) {
      <pdx-button variant="outline" size="sm" @click="visit(person.id)">{{ person.label }}</pdx-button>
    }
    @if (!matches.length) { <span>No matches</span> }
  </div>
}
<p class="pdx-txt-small" role="status">{{ active.label }} · {{ active.row.role }} · {{ active.children.length }} direct reports</p>
@if (view === 'outline') {
  <pdx-tree label="Reporting lines" selection-mode="single" default-expand-all
    :nodes="directory.roots" :selected="[active.id]" @pdx-select="select($event.detail.selected)"></pdx-tree>
} @else {
  <div class="org">
    @for (managers as manager; track manager.id) {
      <button type="button" class="person manager" @click="visit(manager.id)">{{ manager.label }}</button>
    }
    <div class="person active">
      <pdx-avatar :name="active.label" size="sm"></pdx-avatar>
      <strong>{{ active.label }}</strong>
      <span>{{ active.row.role }}</span>
      @if (active.children.length) {
        <button type="button" class="toggle" :aria-expanded="expanded ? 'true' : 'false'"
          @click="expanded = !expanded">{{ expanded ? 'Hide reports' : 'Show reports' }}</button>
      }
    </div>
    @if (expanded && active.children.length) {
      <div class="reports">
        @for (active.children as person; track person.id) {
          <button type="button" class="person report" @click="visit(person.id)">
            <pdx-avatar :name="person.label" size="sm"></pdx-avatar>
            <strong>{{ person.label }}</strong>
            <span>{{ person.row.role }}</span>
          </button>
        }
      </div>
    }
  </div>
}
```

```js
import { createHierarchy } from '@pdxui/core';

const staff = [
  { id: 'm', name: 'Mira Patel', role: 'Product', manager: 's' },
  { id: 's', name: 'Sam Carter', role: 'Director', manager: null },
  { id: 'e', name: 'Elena Ruiz', role: 'Operations', manager: 's' },
  { id: 'n', name: 'Noor Ali', role: 'Engineering', manager: 's' },
  { id: 'k', name: 'Ken Ito', role: 'Research', manager: 'm' },
  { id: 'd', name: 'Dara Fox', role: 'Design', manager: 'm' },
  { id: 'r', name: 'Ren Lim', role: 'Logistics', manager: 'e' },
  { id: 'v', name: 'Vera Rossi', role: 'Platform', manager: 'n' },
];
const directory = createHierarchy(staff, { id: p => p.id, label: p => p.name, parent: p => p.manager });
const views = [{ value: 'chart', label: 'Chart' }, { value: 'outline', label: 'Outline' }];
let view = $signal('chart');
let query = $signal('');
let current = $signal(directory.roots[0].id);
let expanded = $signal(true);
const active = $derived(directory.get(current)!);
const managers = $derived(directory.path(current).slice(0, -1));
const matches = $derived(directory.find(query, 8));

function select(ids: string[]) {
  if (ids.length) visit(ids[0]);
}
function visit(id: string) {
  current = id;
  expanded = true;
  query = '';
}
```

