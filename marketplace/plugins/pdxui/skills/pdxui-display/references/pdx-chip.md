### `<pdx-chip>`

Compact, optionally removable tag.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `label` | `label` | string | `''` | Visible label text. |
| `removable` | `removable` | boolean | `false` | Shows a × button — the chip's tab stop — named "Remove {label}", which emits pdx-remove. The chip does not remove itself: the app removes it and owns focus afterwards (move it to the next chip's ×, or the previous one), or a keyboard user is left on <body>. |
| `selectable` | `selectable` | boolean | `false` | A toggle button (role="button", aria-pressed): click, Enter or Space flips the `selected` model. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `value` | `value` | string | `''` | Value passed in the remove event's detail for identification. |
| `avatar` | `avatar` | string | `''` | Avatar URL — renders a small circle image before the label. |
| `variant` | `variant` | 'outline' \| 'primary' \| 'success' \| 'danger' \| 'warning' \| 'info' \| 'tonal' \| 'tonal-primary' \| 'tonal-success' \| 'tonal-danger' \| 'tonal-warning' | `'outline'` | outline (the default), primary, success, danger, warning, info, tonal, or tonal with a colour. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |
| `selected` | `selected` | boolean | `false` | The currently selected item(s). |

**Events:** `pdx-remove` → `detail: { value: string; label: string }` — The × was pressed: the chip's value (its label when it has none) and its label.; `selected-change` → `detail: { value: boolean }` — Fired when the component writes `selected`. Does not bubble.

**Renders:** roles `button`

**Slot:** `icon` — An icon shown before the chip's label.

**States:** `:state(selected)` — It is selected.; `:state(disabled)` — `disabled` is set.

**Parts:** `[data-part="root"]` — The chip, the pill drawn; the variants key by it.; `[data-part="body"]` — Its label, avatar and icon; the toggle when the chip is also removable.; `[data-part="remove"]` — The × button, with `removable`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Outline Variants** — Default style — colored border + text, transparent background.

```html
<div class="demo-row">
  <pdx-chip>Default</pdx-chip>
  <pdx-chip variant="primary">Primary</pdx-chip>
  <pdx-chip variant="success">Success</pdx-chip>
  <pdx-chip variant="danger">Danger</pdx-chip>
  <pdx-chip variant="warning">Warning</pdx-chip>
  <pdx-chip variant="info">Info</pdx-chip>
</div>

<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-md)">Selected state (filled):</p>
<div class="demo-row">
  <pdx-chip selected>Default</pdx-chip>
  <pdx-chip variant="primary" selected>Primary</pdx-chip>
  <pdx-chip variant="success" selected>Success</pdx-chip>
  <pdx-chip variant="danger" selected>Danger</pdx-chip>
  <pdx-chip variant="warning" selected>Warning</pdx-chip>
</div>
```

**Tonal / Subtle Variants** — Muted background, no border. Use `variant="tonal-primary"` etc.

```html
<div class="demo-row">
  <pdx-chip variant="tonal">Default</pdx-chip>
  <pdx-chip variant="tonal-primary">Primary</pdx-chip>
  <pdx-chip variant="tonal-success">Success</pdx-chip>
  <pdx-chip variant="tonal-danger">Danger</pdx-chip>
  <pdx-chip variant="tonal-warning">Warning</pdx-chip>
</div>
```

**Sizes**

```html
<div class="demo-row">
  <pdx-chip size="sm">Small</pdx-chip>
  <pdx-chip>Default</pdx-chip>
  <pdx-chip size="lg">Large</pdx-chip>
</div>
```

**With Avatar** — `avatar` prop renders a small circle image before the label.

```html
<div class="demo-row">
  @for (people as person; track person.name) {
    <pdx-chip :avatar="person.avatar" :variant="person.variant" removable :value="person.name" @pdx-remove="e => people = dropPerson(people, e)">{{ person.name }}</pdx-chip>
  }
  <pdx-chip avatar="/avatars/person-3.svg" variant="tonal-success">Mary Kim</pdx-chip>
  @if (people.length < 2) {
    <button class="pdx-ghost" size="sm" @click="people = startPeople()">Reset</button>
  }
</div>
```

```js
import { useChipConsole } from './state.pdx';

const chipConsole = useChipConsole();
function dropPerson(list, e) { return chipConsole.dropPerson(list, e); }

// Avatar chips and the team card: removable for real. The portraits are this app's
// (public/avatars/), not a third party's.
function startPeople() {
    return [
        { name: 'Jane Doe', avatar: '/avatars/person-1.svg', variant: '' },
        { name: 'Alex Smith', avatar: '/avatars/person-2.svg', variant: 'primary' },
    ];
}

let people = $signal(startPeople());
```

**With Icon**

```html
<div class="demo-row">
  <pdx-chip variant="primary"><pdx-icon name="tag" size="sm"></pdx-icon> Label</pdx-chip>
  <pdx-chip variant="success"><pdx-icon name="check" size="sm"></pdx-icon> Verified</pdx-chip>
  <pdx-chip variant="danger"><pdx-icon name="alert-triangle" size="sm"></pdx-icon> Error</pdx-chip>
  <pdx-chip variant="tonal"><pdx-icon name="clock" size="sm"></pdx-icon> Pending</pdx-chip>
</div>
```

**Removable** — `removable` adds a close button — the chip's one tab stop, named "Remove React". The remove event carries `value` + `label`. The chip does not remove itself, and the app owns focus afterwards: here it moves to the next chip's ×, else the previous one, else Reset.

```html
<div class="demo-row" :ref="tagRow">
  @for (tags as tag; track tag) {
    <pdx-chip removable :value="tag" @pdx-remove="removeTag">{{ tag }}</pdx-chip>
  }
  @if (tags.length === 0) {
    <span class="pdx-txt-small pdx-ink-muted">All removed!</span>
  }
  <button class="pdx-ghost reset-tags" size="sm" @click="resetTags">Reset</button>
</div>
```

```js
import { useChipConsole } from './state.pdx';

const chipConsole = useChipConsole();
function addLog(text) { chipConsole.addLog(text); }

// Removable. The chip does not remove itself, and the app owns focus afterwards: without this, a
// keyboard removal left focus on <body>.
let tags = $signal(['React', 'Vue', 'Angular', 'Svelte', 'Solid']);

let tagRow = $signal(null);

function removeTag(e) {
    const val = e.detail ? e.detail.value : '';
    if (!val) return;
    const at = tags.indexOf(val);
    tags = tags.filter(t => t !== val);
    addLog('removed: ' + val);
    requestAnimationFrame(() => {
        const row = tagRow;
        if (!row) return;
        const xs = row.querySelectorAll('.pdx-chip-remove');
        const next = xs[Math.min(at, xs.length - 1)] || row.querySelector('.reset-tags');
        if (next) next.focus();
    });
}

function resetTags() {
    tags = ['React', 'Vue', 'Angular', 'Svelte', 'Solid'];
    addLog('tags reset');
}
```

**Selectable (Toggle)** — `selectable` makes the chip a toggle button (`role="button"` + `aria-pressed`): click, Enter or Space. Plain chips are not tab stops.

```html
<div class="demo-row">
  @for (interests as item; track item.label) {
    <pdx-chip selectable variant="primary" :selected="item.selected" :value="item.label" @selected-change="e => toggleInterest(e.currentTarget.value, e.detail.value)">{{ item.label }}</pdx-chip>
  }
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">
  Selected: {{ selectedStr() }}
</p>
```

```js
import { useChipConsole } from './state.pdx';

const chipConsole = useChipConsole();
function addLog(text) { chipConsole.addLog(text); }

// Selectable
let interests = $signal([
    { label: 'Music', selected: true },
    { label: 'Sports', selected: false },
    { label: 'Travel', selected: true },
    { label: 'Food', selected: false },
    { label: 'Tech', selected: true },
    { label: 'Art', selected: false },
]);

// A click writes the chip's `selected` model; `selected-change` carries the new value.
function toggleInterest(val, on) {
    if (val) {
        interests = interests.map(i => i.label === val ? { label: i.label, selected: on } : i);
        addLog('toggle: ' + val + ' → ' + (on ? 'on' : 'off'));
    }
}

function selectedStr() {
    const sel = interests.filter(i => i.selected).map(i => i.label);
    return sel.length > 0 ? sel.join(', ') : 'none';
}
```

**Disabled**

```html
<div class="demo-row">
  <pdx-chip disabled>Disabled</pdx-chip>
  <pdx-chip disabled removable>No Remove</pdx-chip>
  <pdx-chip disabled selected>Selected</pdx-chip>
  <pdx-chip disabled variant="primary">Primary</pdx-chip>
</div>
```

**CSS Only** — Chip group + input field:

```html
<div class="demo-row">
  <span class="pdx-chip">Default</span>
  <span class="pdx-chip pdx-chip-primary">Primary</span>
  <span class="pdx-chip pdx-chip-tonal-primary">Tonal</span>
  <span class="pdx-chip selected">Selected</span>
  <span class="pdx-chip">Tag <button class="pdx-chip-remove">&times;</button></span>
</div>

<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-md)">Chip group + input field:</p>
<div class="pdx-chip-field" style="max-width:400px">
  <span class="pdx-chip">JavaScript <button class="pdx-chip-remove">&times;</button></span>
  <span class="pdx-chip">TypeScript <button class="pdx-chip-remove">&times;</button></span>
  <input class="pdx-chip-input" placeholder="Add skill..." />
</div>
```

**Composition** — Select categories to filter.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Filter Bar</h3>
  <p class="pdx-txt-small pdx-ink-muted">Select categories to filter.</p>
  <div class="pdx-chip-group" style="margin-top:var(--pdx-space-sm)">
    <pdx-chip selectable variant="primary" selected>All</pdx-chip>
    <pdx-chip selectable variant="primary">Active</pdx-chip>
    <pdx-chip selectable variant="primary">Pending</pdx-chip>
    <pdx-chip selectable variant="primary">Archived</pdx-chip>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Article Tags</h3>
  <div class="pdx-chip-group" style="margin-top:var(--pdx-space-sm)">
    <pdx-chip variant="tonal-primary" size="sm"><pdx-icon name="tag" size="sm"></pdx-icon> JavaScript</pdx-chip>
    <pdx-chip variant="tonal-success" size="sm"><pdx-icon name="tag" size="sm"></pdx-icon> Tutorial</pdx-chip>
    <pdx-chip variant="tonal-warning" size="sm"><pdx-icon name="tag" size="sm"></pdx-icon> Advanced</pdx-chip>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Team Members</h3>
  <div class="pdx-chip-group" style="margin-top:var(--pdx-space-sm)">
    @for (team as member; track member.name) {
      <pdx-chip :avatar="member.avatar" removable :value="member.name" @pdx-remove="e => team = dropPerson(team, e)">{{ member.name }}</pdx-chip>
    }
    @if (team.length === 0) {
      <button class="pdx-ghost" size="sm" @click="team = startTeam()">Add everyone back</button>
    }
  </div>
</div>
```

```js
import { useChipConsole } from './state.pdx';

const chipConsole = useChipConsole();
function dropPerson(list, e) { return chipConsole.dropPerson(list, e); }

function startTeam() {
    return [
        { name: 'Jane Doe', avatar: '/avatars/person-1.svg' },
        { name: 'Alex Smith', avatar: '/avatars/person-2.svg' },
        { name: 'Mary Kim', avatar: '/avatars/person-3.svg' },
    ];
}

let team = $signal(startTeam());
```

