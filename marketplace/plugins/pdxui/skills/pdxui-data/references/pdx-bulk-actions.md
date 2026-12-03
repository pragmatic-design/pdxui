### `<pdx-bulk-actions>`

An action bar for the current selection.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `count` | `count` | number | `0` | Number of selected items — drives visibility and the default label. |
| `actions` | — | unknown[] | `[]` | Actions to offer. |
| `label` | `label` | string | `''` | Label template; `{count}` is substituted. Default: the `bulk-actions.selected` component string, "{count} selected". |
| `clearable` | `clearable` | boolean | `true` | Show the trailing clear (✕) button. |

**Events:** `pdx-action` → `detail: { key: string; action: BulkAction }` — An action was pressed; an `aria-disabled` one emits nothing.; `pdx-clear` — The clear button was pressed: the parent clears its selection.

**Renders:** roles `toolbar`

**Parts:** `[data-part="root"]` — The bar, a `role="toolbar"`, shown while `count` is above 0.; `[data-part="count"]` — The "{count} selected" label.; `[data-part="action"]` — An action's button.; `[data-part="clear"]` — The clear button, while `clearable`.

**Shapes:** `BulkAction { key: string; label: string; icon?: string; tone?: string; disabled?: boolean; disabledReason?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Standalone bar** — Adjust the selection count to show/hide the bar; click an action or clear.

```html
<div class="demo-row">
  <button class="pdx-outline" @click="dec">−</button>
  <span class="pdx-txt-body" style="min-width: 7ch; text-align: center;">{{ count }} selected</span>
  <button class="pdx-outline" @click="inc">+</button>
</div>

<div style="margin-top: var(--pdx-space-md);">
  <pdx-bulk-actions :count="count" :actions="actions" @pdx-action="onAction" @pdx-clear="onClear"></pdx-bulk-actions>
</div>

@show (last !== '') {
  <div class="event-log">
    <strong class="pdx-txt-small">Last action</strong>
    <div class="pdx-txt-mono pdx-txt-small pdx-ink-muted" style="margin-top: 6px;">{{ last }}</div>
  </div>
}

<p class="pdx-txt-small pdx-ink-muted" style="margin-top: var(--pdx-space-md);">
  <strong>Export</strong> is an action this role may not perform. It is offered and refused
  rather than withheld: an action that merely vanishes is indistinguishable from one nobody
  wrote. The button is <code>aria-disabled</code> — not <code>disabled</code>, so it stays in
  the tab order and a screen reader can reach the reason, which is read as its description.
</p>
```

```js
const actions = [
  { key: 'archive', label: 'Archive', icon: 'archive' },
  { key: 'export', label: 'Export', icon: 'download', disabled: true, disabledReason: 'Your role cannot export' },
  { key: 'delete', label: 'Delete', icon: 'trash', tone: 'danger' },
];

let count = $signal(3);
let last = $signal('');

function inc() { count = count + 1; }
function dec() { count = count > 0 ? count - 1 : 0; }
function onAction(e) { last = 'pdx-action: ' + e.detail.key; }
function onClear() { count = 0; last = 'pdx-clear'; }
```

