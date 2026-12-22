### `<pdx-copy-button>`

Copy a value to the clipboard, with a copied state a screen reader hears.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | string | `''` | The text to copy. |
| `from` | `from` | string | `''` | A selector of an element whose text is copied, read at the click; `value` wins when both are set. |
| `label` | `label` | string | `''` | The label; empty, the component string «Copy». |
| `copiedLabel` | `copiedlabel` | string | `''` | The label once copied; empty, the component string «Copied». |
| `errorLabel` | `errorlabel` | string | `''` | The label when the copy failed; empty, the component string «Copy failed». |
| `feedbackMs` | `feedbackms` | number | `1500` | How long the copied or failed state lasts, in milliseconds. |
| `variant` | `variant` | 'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'link' | `'outline'` | The pdx-button variant. |
| `size` | `size` | 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' | `'md'` | The pdx-button size. |
| `iconOnly` | `icononly` | boolean | `false` | Only the icon: the label becomes the button's accessible name. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |

**Events:** `pdx-copy` → `detail: { value: string }` — The value was written to the clipboard.; `pdx-error` → `detail: { error: Error }` — The source selector was invalid, the target was absent, or the clipboard refused the write.

**States:** `:state(copied)` — The value was copied, for `feedback-ms`.; `:state(error)` — The last copy failed, for `feedback-ms`.

**Parts:** `[data-part="button"]` — The `pdx-button` it renders.; `[data-part="icon"]` — The copy icon; a check once copied, an alert when the copy failed.; `[data-part="label"]` — The text, without `icon-only`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Copy a value** — A click copies `value`: the icon turns to a check and the label to «Copied» for a moment, and a screen reader hears it. Variants and sizes are `pdx-button`'s.

```html
<div class="demo-row">
  <pdx-copy-button value="sk-live-7f3a9c"></pdx-copy-button>
  <pdx-copy-button value="sk-live-7f3a9c" variant="ghost" size="sm"></pdx-copy-button>
  <pdx-copy-button value="sk-live-7f3a9c" label="Copy key" copied-label="Key copied" variant="primary"></pdx-copy-button>
  <pdx-copy-button value="sk-live-7f3a9c" icon-only label="Copy the API key"></pdx-copy-button>
  <pdx-copy-button value="sk-live-7f3a9c" disabled></pdx-copy-button>
</div>
```

**Beside what it copies** — `from` names an element whose text is copied at the click: the value shown and the value copied cannot drift apart. `pdx-copy` says what was copied.

```html
<div class="key-row">
  <code id="demo-copy-token" class="token">pdx_tok_3b81e0c5d4</code>
  <pdx-copy-button from="#demo-copy-token" icon-only size="sm" variant="ghost" label="Copy the token"
    @pdx-copy="e => last = e.detail.value"></pdx-copy-button>
</div>
<p class="pdx-txt-small">Last copied: <strong>{{ last || '—' }}</strong></p>
```

```js
let last = $signal('');
```

