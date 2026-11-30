### `<pdx-mention>`

Type @ to mention people.

**Takes a DataSource:** bind one to `:source`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `trigger` | `trigger` | string | `'@'` | Trigger character(s) — comma-separated for multiple (default: '@') |
| `items` | — | unknown[] | `[]` | Static suggestions array |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource or raw array for remote search |
| `labelField` | `labelfield` | string | `'label'` | Field for display label |
| `valueField` | `valuefield` | string | `'value'` | Field for value/id |
| `descriptionField` | `descriptionfield` | string | `''` | Field for description (optional) |
| `minLength` | `minlength` | number | `0` | Minimum chars after trigger before searching (default: 0) |
| `debounce` | `debounce` | number | `300` | Debounce delay in ms for remote search (default: 300) |
| `maxItems` | `maxitems` | number | `10` | Max suggestions to show |
| `rows` | `rows` | number | `3` | Textarea rows |
| `placeholder` | `placeholder` | string | `''` | Placeholder text |
| `label` | `label` | string | `''` | The field's accessible name (aria-label on the textarea). A field needs one: give `label`, or put a visible label next to it. Without either, the placeholder stands in. |
| `disabled` | `disabled` | boolean | `false` | Disabled |
| `readonly` | `readonly` | boolean | `false` | Readonly |
| `name` | `name` | string | `''` | Form field name |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `getMentionMarkup()` | The text with each mention as `@[Label](id)`: the form to persist. |
| `getMentions()` | The mentions in the text: `{ value, label, trigger }` each. |

**Events:** `pdx-select` → `detail: { item: MentionItem; trigger: string; query: string }` — A suggestion was picked and inserted, after its `value-change`.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `listbox` · `option` · `status`

**Slot:** `suggestion` — Renders one suggestion: a snippet `suggestion(item, index, active)`.

**States:** `:state(disabled)` — `disabled` is set; the textarea is disabled.; `:state(readonly)` — `readonly` is set; the textarea is read-only.

**Parts:** `[data-part="root"]` — The frame around the textarea and its highlight layer.; `[data-part="input"]` — The native `<textarea>` the text is typed into.; `[data-part="list"]` — The floating suggestion list, `role="listbox"`.; `[data-part="option"]` — One suggestion, `role="option"`; the active one is `aria-selected="true"`.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `MentionItem { value: string; label: string; description?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic @Mention** — Type `@` followed by a name to see suggestions. _(from the live demo)_

```html
<div class="demo-stack">
  <pdx-mention
    :items="users"
    label="Comment"
    placeholder="Type @ to mention a user..."
    :rows="4"
  ></pdx-mention>
</div>
```

**Multiple Triggers** — Use `@` for users and `#` for tags. _(from the live demo)_

```html
<div class="demo-stack">
  <pdx-mention
    trigger="@, #"
    :items="usersAndTags"
    label="Post"
    placeholder="Type @ for users, # for tags..."
    :rows="4"
  ></pdx-mention>
</div>
```

**With Descriptions** — Show extra info (role, email) next to each suggestion. _(from the live demo)_

```html
<div class="demo-stack">
  <pdx-mention
    :items="richUsers"
    descriptionfield="role"
    label="Assign to"
    placeholder="Type @ to mention..."
    :rows="4"
  ></pdx-mention>
</div>
```

**DataSource Integration** — Connect to a DataSource for server-side search. Debounce 300ms, loading state. _(from the live demo)_

```html
<div class="demo-stack">
  <pdx-mention
    :source="remoteSource"
    :debounce="300"
    :minLength="1"
    label="Search mention"
    placeholder="Type @ to search users remotely..."
    :rows="4"
  ></pdx-mention>
</div>
```

**Disabled & Readonly** _(from the live demo)_

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Disabled</span>
    <pdx-mention disabled value="Hello @Alice, this is disabled" :items="users"></pdx-mention>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Readonly</span>
    <pdx-mention readonly value="Hello @Bob, this is readonly" :items="users"></pdx-mention>
  </div>
</div>
```

**Slot Template** — The `suggestion` snippet draws each suggestion in the list (here, an avatar beside the name): `suggestion(item, index, active)`, once for each. Type @ and pick a name: the mention you insert is drawn highlighted, and the form submits it as `@[Label](value)`.

```html
<pdx-mention :items="users">
  @snippet suggestion(item, _index, active) {
    <div class="mention-custom">
      <span class="avatar">{{ item.label.charAt(0) }}</span>
      <span>{{ item.label }}</span>
    </div>
  }
</pdx-mention>

.mention-custom .avatar {
  background: var(--pdx-color-primary);
  color: var(--pdx-color-primary-text);
}
```

**A saved comment, opened again** — A form submits each mention as `@[Label](value)`. Give that markup back as the `value` and the mentions are read again: the text shows `@Label`, highlighted, and the markup below is what the form would submit, the same as was loaded until you edit it.

```html
<pdx-mention :items="users" label="Saved comment"
  value="Thanks @[Alice Johnson](alice) and @[Bob Smith](bob) for the review."></pdx-mention>
```

```js
mention.getMentionMarkup()  // the same string, until it is edited
```

