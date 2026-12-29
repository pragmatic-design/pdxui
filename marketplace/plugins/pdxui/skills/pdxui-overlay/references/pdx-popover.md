### `<pdx-popover>`

Floating content anchored to a trigger.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `trigger` | `trigger` | string | `'click'` | How it opens: 'click', 'hover', 'focus' or 'manual'. |
| `placement` | `placement` | string | `'bottom'` | Position relative to the anchor element. |
| `ariaLabel` | `arialabel` | string | `''` | The dialog's name. Empty: its first heading, else the popover.label component string. |
| `labelledBy` | `labelledby` | string | `''` | The id of the element inside the panel that names it, its aria-labelledby; over `aria-label` and a heading (#1677). |
| `describedBy` | `describedby` | string | `''` | The id of the element inside the panel that describes it, its aria-describedby (#1677). |
| `dialogRole` | `dialogrole` | 'dialog' \| 'alertdialog' | `'dialog'` | The panel's role: `dialog`, or `alertdialog` for a question to answer, as pdx-popconfirm's (#1677). |
| `anchor` | — | HTMLElement \| null | `null` | The trigger, given by the component that renders this popover around it (pdx-popconfirm, #1677): read when it is set, so it can come after the popover mounted. Null: `[data-pdx-trigger]` in the parent, else the element before the popover. |
| `closeOnOutside` | `closeonoutside` | boolean | `true` | Close when clicking outside. |
| `closeOnEscape` | `closeonescape` | boolean | `true` | Close when the Escape key is pressed. |
| `offsetPx` | `offsetpx` | number \| null | `null` | Gap in px between the popover and its anchor. |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Shows it. |
| `close()` | Closes it. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.

**Renders:** roles `alertdialog` · `dialog`

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic (Click)** — Click the button to toggle the popover. Click outside or press Escape to close.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm">Click me</pdx-button>
  <pdx-popover>
    <p style="margin:0;font-size:var(--pdx-text-sm)">This is a popover with rich content. Click outside to close.</p>
  </pdx-popover>
</div>
```

**Placements** — 4 main placements. Click each button to see.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm">Top</pdx-button>
  <pdx-popover placement="top"><p class="pop-text">Popover on top</p></pdx-popover>
  <pdx-button variant="outline" size="sm">Bottom</pdx-button>
  <pdx-popover placement="bottom"><p class="pop-text">Popover on bottom</p></pdx-popover>
  <pdx-button variant="outline" size="sm">Left</pdx-button>
  <pdx-popover placement="left"><p class="pop-text">Popover on left</p></pdx-popover>
  <pdx-button variant="outline" size="sm">Right</pdx-button>
  <pdx-popover placement="right"><p class="pop-text">Popover on right</p></pdx-popover>
</div>
```

**Hover Trigger** — Use `trigger="hover"` to open on mouse enter, or when the trigger takes keyboard focus.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm">Hover me</pdx-button>
  <pdx-popover trigger="hover" placement="bottom">
    <p class="pop-text">This popover opens on hover.</p>
  </pdx-popover>
</div>
```

**Rich Content** — Choose which updates to receive for this project. Changes apply immediately and survive closing the popover.

```html
<div class="demo-row">
  <pdx-button variant="primary" size="sm">Settings</pdx-button>
  <pdx-popover placement="bottom-start">
    <div class="pop-form">
      <strong style="font-size:var(--pdx-text-sm)">Project updates</strong>
      <label class="pop-label"><input type="checkbox" ::checked="notifications" /> Notifications</label>
      <label class="pop-label"><input type="checkbox" ::checked="digest" /> Weekly digest</label>
      <label class="pop-label"><input type="checkbox" ::checked="mentions" /> Mentions</label>
    </div>
  </pdx-popover>
</div>
<output>{{ selected.length ? selected.join(' · ') : 'All updates muted' }}</output>
```

```js
let notifications = $signal(true);
let digest = $signal(false);
let mentions = $signal(true);
const selected = $derived([notifications && 'Notifications', digest && 'Weekly digest', mentions && 'Mentions'].filter(Boolean));
```

