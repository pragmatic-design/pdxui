### `<pdx-popconfirm>`

A confirmation beside its trigger, for a destructive action: the row stays in view.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `title` | `title` | string | `''` | The question. Empty: the popconfirm.title component string, «Are you sure?». |
| `description` | `description` | string | `''` | A line under the question: what confirming does. |
| `confirmLabel` | `confirmlabel` | string | `''` | The confirm button's label. Empty: the popconfirm.confirm component string, «Confirm». |
| `cancelLabel` | `cancellabel` | string | `''` | The cancel button's label. Empty: the popconfirm.cancel component string, «Cancel». |
| `tone` | `tone` | 'default' \| 'danger' | `'default'` | `danger` draws the confirm button as a destructive action. |
| `placement` | `placement` | string | `'bottom'` | Where the question opens, as pdx-popover's placement. |
| `disabled` | `disabled` | boolean | `false` | The trigger opens nothing. |
| `action` | — | (() => Promise<unknown> \| unknown) \| null | `null` | Run on confirm: the question stays open, its confirm button busy, until the promise settles, then closes. |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `confirm()` | Confirm, as the confirm button does: emit `pdx-confirm`, run `action`, and close when it settles. Nothing while one runs. |
| `cancel()` | Cancel, as the cancel button does: emit `pdx-cancel` and close. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-cancel` — The user cancelled: Cancel, Escape, or a click outside.; `pdx-confirm` — The user confirmed: once per question, before `action` runs.

**Renders:** roles `alertdialog`

**States:** `:state(open)` — Matched with `:state(open)`.; `:state(pending)` — Matched with `:state(pending)`.

**Parts:** `[data-part="popover"]` — The element reached as `[data-part="popover"]`.; `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="title"]` — The element reached as `[data-part="title"]`.; `[data-part="description"]` — The element reached as `[data-part="description"]`.; `[data-part="actions"]` — The element reached as `[data-part="actions"]`.; `[data-part="cancel"]` — The element reached as `[data-part="cancel"]`.; `[data-part="confirm"]` — The element reached as `[data-part="confirm"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**In a list** — Deleting a row asks beside its button: the row stays in view. Focus goes to Cancel, the safe answer; Escape or a click outside cancels and gives the focus back to the button.

```html
<ul class="rows">
  @for (rows as row; track row.id) {
    <li class="row">
      <span>{{ row.name }}</span>
      <pdx-popconfirm title="Delete this invoice?" description="It is removed for every user." confirm-label="Delete"
        tone="danger" placement="bottom-end" @pdx-confirm="remove(row.id)">
        <pdx-button variant="ghost" size="sm">Delete</pdx-button>
      </pdx-popconfirm>
    </li>
  }
</ul>
@if (rows.length === 0) {
  <p class="pdx-txt-small pdx-ink-muted">All deleted. <button type="button" class="pdx-ghost" @click="reset()">Restore</button></p>
}
```

```js
const start = [
  { id: 1, name: 'Invoice 2026-041 — Acme' },
  { id: 2, name: 'Invoice 2026-042 — Globex' },
  { id: 3, name: 'Invoice 2026-043 — Initech' },
];
let rows = $signal(start);

function remove(id: number) { rows = rows.filter((r) => r.id !== id); }
function reset() { rows = start; }
```

**With an action** — `action` runs on confirm: the question stays open, its confirm button busy, until the promise settles. Here it takes a second and a half.

```html
<div class="demo-row">
  <pdx-popconfirm title="Publish this release?" confirm-label="Publish" :action="publish">
    <pdx-button>Publish</pdx-button>
  </pdx-popconfirm>
  <pdx-popconfirm title="Archive the project?" disabled>
    <pdx-button variant="outline" disabled>Archive (disabled)</pdx-button>
  </pdx-popconfirm>
  <p class="pdx-txt-small">Published: <strong>{{ published }}</strong></p>
</div>
```

```js
let published = $signal(0);

/** A release that takes a moment to publish. */
function publish(): Promise<void> {
  return new Promise((resolve) => setTimeout(() => { published = published + 1; resolve(); }, 1500));
}
```

