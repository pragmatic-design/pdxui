### `<pdx-description-list>`

Key/value pairs, neatly aligned.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `null` | The data items to render. |
| `columns` | `columns` | number | `1` | Number of key/value columns to lay out. |
| `layout` | `layout` | string | `'horizontal'` | Layout: 'horizontal' (label beside value) or 'vertical'. |
| `bordered` | `bordered` | boolean | `false` | Adds a border. |
| `striped` | `striped` | boolean | `false` | Alternates row backgrounds. |
| `labelWidth` | `labelwidth` | string | `'auto'` | Fixed width for the label column. |
| `colon` | `colon` | boolean | `true` | Appends a colon after each label. |
| `renderValue` | — | Record<string, unknown> \| null | `null` | Render function for a value. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |

**Slot:** `value` — Renders the value of one entry: a snippet `value(item, index)`.

**Parts:** `[data-part="root"]` — The `<dl>`, with the classes a native list uses (`.pdx-dl`, `-bordered`, `-striped`…).

**Shapes:** `DescriptionListItem { label: string; value: string | HTMLElement; span?: number; numeric?: boolean; icon?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Default horizontal layout with colon after labels.

```html
<div class="demo-container">
  <pdx-description-list :items="basicItems"></pdx-description-list>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Horizontal Layout (Fixed Label Width)** — Label and value on the same row. Fixed label width for alignment.

```html
<div class="demo-container">
  <pdx-description-list :items="basicItems" layout="horizontal" label-width="120px"></pdx-description-list>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Vertical Layout** — Label on top, value below. Good for long values.

```html
<div class="demo-container">
  <pdx-description-list :items="basicItems" layout="vertical"></pdx-description-list>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Multi-Column** — 2-column grid. Description spans both columns.

```html
<div class="demo-container demo-wide">
  <pdx-description-list :items="productItems" :columns="2" layout="horizontal" label-width="100px"></pdx-description-list>
</div>
```

```js
const productItems = [
  { label: 'Name', value: 'Ergonomic Keyboard' },
  { label: 'SKU', value: 'KB-ERG-2026' },
  { label: 'Price', value: '$149.99' },
  { label: 'Weight', value: '1.2 kg' },
  { label: 'Category', value: 'Peripherals' },
  { label: 'Stock', value: '342 units' },
  { label: 'Description', value: 'Split mechanical keyboard with adjustable tenting, Cherry MX Brown switches, and programmable macro keys.', span: 2 },
];
```

**Bordered** — Border around container and between items.

```html
<div class="demo-container">
  <pdx-description-list :items="basicItems" :bordered="true" label-width="120px"></pdx-description-list>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Bordered + Striped** — Alternating row colors for easier scanning.

```html
<div class="demo-container">
  <pdx-description-list :items="basicItems" :bordered="true" :striped="true" label-width="120px"></pdx-description-list>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**With Icons** — Items with icons next to labels.

```html
<div class="demo-container">
  <pdx-description-list :items="iconItems" :bordered="true" label-width="130px"></pdx-description-list>
</div>
```

```js
const iconItems = [
  { label: 'Name', value: 'Jane Smith', icon: 'user' },
  { label: 'Email', value: 'jane.smith@example.com', icon: 'mail' },
  { label: 'Phone', value: '+1 (555) 987-6543', icon: 'phone' },
  { label: 'Role', value: 'Editor', icon: 'shield' },
  { label: 'Joined', value: 'March 3, 2025', icon: 'calendar' },
];
```

**Custom Value Rendering** — Use `render-value` callback to render badges, links, or custom HTML for each value.

```html
<div class="demo-container">
  <pdx-description-list :items="customItems" :render-value="renderCustomValue" :bordered="true" label-width="120px"></pdx-description-list>
</div>
```

```js
import { sanitizeUrl } from '@pdxui/core';
import '@pdxui/ui/chip';

const customItems = [
  { label: 'Name', value: 'Alice Johnson' },
  { label: 'Status', value: 'Active', type: 'badge-success' },
  { label: 'Website', value: 'https://example.com', type: 'link' },
  { label: 'Tags', value: 'admin,editor,viewer', type: 'tags' },
  { label: 'Progress', value: '75', type: 'progress' },
];

function renderCustomValue(item) {
  if (item.type === 'badge-success') {
    const span = document.createElement('span');
    span.style.cssText = 'display:inline-flex;padding:2px 10px;border-radius:9999px;font-size:0.75rem;font-weight:600;background:var(--pdx-color-success-soft);color:var(--pdx-color-success-ink)';
    span.textContent = item.value;
    return span;
  }
  if (item.type === 'link') {
    const a = document.createElement('a');
    const url = sanitizeUrl(item.value);
    if (!url) return null;
    a.setAttribute('href', url);
    a.className = 'pdx-link';
    a.textContent = item.value;
    return a;
  }
  if (item.type === 'tags') {
    const div = document.createElement('div');
    div.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap';
    item.value.split(',').forEach(function(tag) {
      const chip = document.createElement('pdx-chip');
      chip.setAttribute('label', tag.trim());
      chip.setAttribute('size', 'sm');
      div.appendChild(chip);
    });
    return div;
  }
  if (item.type === 'progress') {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;align-items:center;gap:8px';
    const bar = document.createElement('progress');
    bar.setAttribute('aria-label', item.label);
    bar.max = 100;
    bar.value = Number(item.value);
    bar.style.cssText = 'min-inline-size:0;max-inline-size:120px;accent-color:var(--pdx-color-primary)';
    wrap.appendChild(bar);
    const text = document.createElement('span');
    text.style.cssText = 'font-size:0.75rem;color:var(--pdx-color-muted)';
    text.textContent = item.value + '%';
    wrap.appendChild(text);
    return wrap;
  }
  return null;
}
```

**Sizes** — Small, medium (default), and large.

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted">sm</span>
    <div class="demo-container">
      <pdx-description-list :items="sizeItems" :bordered="true" size="sm" label-width="80px"></pdx-description-list>
    </div>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted">md</span>
    <div class="demo-container">
      <pdx-description-list :items="sizeItems" :bordered="true" size="md" label-width="80px"></pdx-description-list>
    </div>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted">lg</span>
    <div class="demo-container">
      <pdx-description-list :items="sizeItems" :bordered="true" size="lg" label-width="80px"></pdx-description-list>
    </div>
  </div>
</div>
```

```js
const sizeItems = [
  { label: 'Name', value: 'Alice' },
  { label: 'Role', value: 'Viewer' },
  { label: 'Status', value: 'Active' },
];
```

**Slot Template** — Use the `value` snippet, `value(item, index)`, to customize how each value is rendered. Priority: snippet > renderValue > default.

```html
<div class="demo-container">
  <pdx-description-list :items="slotDlItems" :columns="2" :bordered="true" label-width="100px">
    @snippet value(item, index) {
      <span class="dl-custom-value">{{ item.value }}</span>
    }
  </pdx-description-list>
</div>
```

```js
const slotDlItems = [
  { label: 'Status', value: 'Active' },
  { label: 'Plan', value: 'Enterprise' },
  { label: 'Region', value: 'EU West' },
  { label: 'Uptime', value: '99.97%' },
];
```

