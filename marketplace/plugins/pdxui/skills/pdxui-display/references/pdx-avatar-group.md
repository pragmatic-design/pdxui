### `<pdx-avatar-group>`

Stacked avatars with an overflow count.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | unknown[] \| null | `null` | The data items to render. |
| `max` | `max` | number | `5` | Maximum allowed value. |
| `overlap` | `overlap` | number | `-8` | How much adjacent avatars overlap. |
| `direction` | `direction` | string | `'row'` | Stacking direction. |
| `clickable` | `clickable` | boolean | `false` | Avatars and the +N become buttons: a click, Enter or Space fires pdx-click / pdx-overflow-click. |
| `bordered` | `bordered` | boolean | `true` | Adds a border. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | The avatars' and the badge's size: xs, sm, md (the default), lg or xl. |

**Events:** `pdx-click` → `detail: { item: unknown; index: number }` — A clickable group's avatar was pressed: its item and its index.; `pdx-overflow-click` → `detail: { count: number; items: unknown[] }` — The «+N» counter was pressed: how many are hidden, and which.

**Renders:** roles `button` · `img`

**Parts:** `[data-part="root"]` — The row the avatars and the counter are laid out in.; `[data-part="avatar"]` — Each avatar shown.; `[data-part="overflow"]` — The «+N» counter for the avatars not shown.

**Tokens:** `--pdx-avatar-group-ring`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — 8 team members, max=5 — shows +3 overflow badge.

```html
<div class="demo-container">
  <pdx-avatar-group :items="teamItems" :max="5"></pdx-avatar-group>
</div>
```

```js
import { teamItems } from './state.pdx';
```

**With Images** — Avatars with profile images.

```html
<div class="demo-container">
  <pdx-avatar-group :items="imageItems" :max="4"></pdx-avatar-group>
</div>
```

```js
// Served by the app: public/avatars/, here and in packages/site, not by a third party — whose uptime
// and privacy terms the page would depend on.
const imageItems = [
  { name: 'Alex', src: '/avatars/person-1.svg' },
  { name: 'Beth', src: '/avatars/person-2.svg' },
  { name: 'Chris', src: '/avatars/person-3.svg' },
  { name: 'Diana', src: '/avatars/person-4.svg' },
  { name: 'Evan', src: '/avatars/person-5.svg' },
  { name: 'Fiona', src: '/avatars/person-6.svg' },
];
```

**Sizes**

```html
<div class="demo-stack">
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">xs</span>
    <pdx-avatar-group :items="teamItems" :max="4" size="xs" :overlap="-6"></pdx-avatar-group>
  </div>
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">sm</span>
    <pdx-avatar-group :items="teamItems" :max="4" size="sm" :overlap="-6"></pdx-avatar-group>
  </div>
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">md</span>
    <pdx-avatar-group :items="teamItems" :max="4" size="md"></pdx-avatar-group>
  </div>
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">lg</span>
    <pdx-avatar-group :items="teamItems" :max="4" size="lg" :overlap="-10"></pdx-avatar-group>
  </div>
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">xl</span>
    <pdx-avatar-group :items="teamItems" :max="4" size="xl" :overlap="-12"></pdx-avatar-group>
  </div>
</div>
```

```js
import { teamItems } from './state.pdx';
```

**Clickable** — Click on an avatar or the overflow badge, or Tab to it and press Enter or Space. Each avatar is a button named by its person, the badge one named "4 more". Hover scales up.

```html
<div class="demo-container">
  <pdx-avatar-group :items="teamItems" :max="4" :clickable="true" @pdx-click="onAvatarClick" @pdx-overflow-click="onOverflowClick"></pdx-avatar-group>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="click-log">{{ clickLog }}</div>
```

```js
import { teamItems } from './state.pdx';

let clickLog = $signal('Click an avatar...');

function onAvatarClick(e) {
  clickLog = 'pdx-click: ' + e.detail.item.name + ' (index ' + e.detail.index + ')';
}

function onOverflowClick(e) {
  clickLog = 'pdx-overflow-click: +' + e.detail.count + ' hidden avatars';
}
```

**Reversed** — row-reverse direction — avatars stack from right to left.

```html
<div class="demo-container">
  <pdx-avatar-group :items="teamItems" :max="5" direction="row-reverse"></pdx-avatar-group>
</div>
```

```js
import { teamItems } from './state.pdx';
```

**Custom Max**

```html
<div class="demo-stack">
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">max=3</span>
    <pdx-avatar-group :items="teamItems" :max="3"></pdx-avatar-group>
  </div>
  <div class="demo-row">
    <span class="pdx-txt-small pdx-ink-muted size-label">max=7</span>
    <pdx-avatar-group :items="teamItems" :max="7"></pdx-avatar-group>
  </div>
</div>
```

```js
import { teamItems } from './state.pdx';
```

**Without Border**

```html
<div class="demo-container">
  <pdx-avatar-group :items="teamItems" :max="5" :bordered="false"></pdx-avatar-group>
</div>
```

```js
import { teamItems } from './state.pdx';
```

