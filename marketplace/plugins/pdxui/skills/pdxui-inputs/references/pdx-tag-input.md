### `<pdx-tag-input>`

Type to add removable tags.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `maxTags` | `maxtags` | number | `0` | Maximum number of tags allowed. |
| `maxLength` | `maxlength` | number | `0` | Maximum length of a single tag. |
| `separator` | `separator` | string | `','` | The separator between items. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `allowDuplicates` | `allowduplicates` | boolean | `false` | Allow the same tag more than once. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `label` | `label` | string | `''` | Visible label text. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `success` | `success` | boolean | `false` | Applies the success state styling. |
| `warning` | `warning` | boolean | `false` | Applies the warning state styling. |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | — | string[] | `[]` | The tags. A form submits one entry per tag under the name, and resets it (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `addTag(raw)` | Add one tag, trimmed. Returns false and adds nothing when validation refuses it: a duplicate, one over `max`, or one off `pattern`. |
| `removeTag(index)` | Remove the tag at this index and emit `pdx-remove`; an index outside the list does nothing. |
| `clear()` | Clears the value. |
| `getTags()` | A copy of the current tags — mutating it changes nothing. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |

**Events:** `draft-change` → `detail: { value: string }` — The text typed into the field, before it becomes a tag.; `pdx-add` → `detail: { tag: string; tags: string[] }` — A tag was added.; `pdx-remove` → `detail: { tag: string; index: number; tags: string[] }` — A tag was removed.; `value-change` → `detail: { value: string[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group` · `status`

**Slot:** `tag` — Renders one tag: a snippet `tag(tag, index)`.

**States:** `:state(invalid)` — `error` is set; the text box is aria-invalid.; `:state(success)` — `success` is set.; `:state(warning)` — `warning` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(loading)` — `loading` is set; the group is aria-busy.

**Parts:** `[data-part="root"]` — The frame, `role="group"`: border, background and the states' colours.; `[data-part="input"]` — The text box where a tag is typed; gone while `disabled`, `readonly` or at `max-tags`.; `[data-part="tag"]` — One tag, a chip.; `[data-part="remove"]` — A tag's remove button, while neither `disabled` nor `readonly`.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple tag input. Type a value and press Enter or , to add a tag. Press Backspace on empty input to remove the last tag.

```html
<div class="demo-stack">
  <pdx-tag-input placeholder="Add tags..." @value-change="onBasicChange"></pdx-tag-input>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  Current tags: <strong>{{ basicTagsStr() }}</strong>
</p>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// Basic
let basicTags = $signal([]);

function onBasicChange(e) {
    const tags = e.detail ? e.detail.value : [];
    basicTags = tags;
    addLog('basic change: [' + tags.join(', ') + ']');
}

function basicTagsStr() {
    return basicTags.length > 0 ? basicTags.join(', ') : 'none';
}
```

**With Initial Values** — Pre-populated tags via the `:value` binding (array of strings).

```html
<div class="demo-stack">
  <pdx-tag-input :value="initialTags" @value-change="onPrefilledChange"></pdx-tag-input>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  Current tags: <strong>{{ prefilledTagsStr() }}</strong>
</p>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// Prefilled
let initialTags = $signal(['JavaScript', 'TypeScript', 'Rust']);

let prefilledTags = $signal(['JavaScript', 'TypeScript', 'Rust']);

function onPrefilledChange(e) {
    const tags = e.detail ? e.detail.value : [];
    prefilledTags = tags;
    addLog('prefilled change: [' + tags.join(', ') + ']');
}

function prefilledTagsStr() {
    return prefilledTags.length > 0 ? prefilledTags.join(', ') : 'none';
}
```

**Max Tags** — Limited to 5 tags. The input field disappears when the limit is reached.

```html
<div class="demo-stack">
  <pdx-tag-input :max-tags="5" placeholder="Max 5 tags..." @value-change="onMaxChange"></pdx-tag-input>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  Tags: <strong>{{ maxTagsStr() }}</strong>
</p>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// Max Tags
let maxTags = $signal([]);

function onMaxChange(e) {
    const tags = e.detail ? e.detail.value : [];
    maxTags = tags;
    addLog('max-tags change (' + tags.length + '/5): [' + tags.join(', ') + ']');
}

function maxTagsStr() {
    return maxTags.length > 0 ? maxTags.join(', ') + ' (' + maxTags.length + '/5)' : 'none';
}
```

**Custom Separator** — Use `separator=";"` to split tags by semicolon instead of comma. Type values separated by ; to add multiple tags at once.

```html
<div class="demo-stack">
  <pdx-tag-input separator=";" placeholder="Use ; to separate..." @value-change="onSepChange"></pdx-tag-input>
</div>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// Custom Separator
function onSepChange(e) {
    const tags = e.detail ? e.detail.value : [];
    addLog('separator change: [' + tags.join('; ') + ']');
}
```

**No Duplicates (Default)** — By default, duplicate tags are rejected. Try adding the same tag twice. Set `allow-duplicates` to override this behavior.

```html
<div class="demo-stack">
  <pdx-tag-input :value="dupeTags" placeholder="Try adding 'hello' twice..." @value-change="onDupeChange"></pdx-tag-input>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  {{ dupeMessage }}
</p>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// No Duplicates
let dupeTags = $signal(['hello', 'world']);

let dupeMessage = $signal('Try adding "hello" again — it will be rejected.');

function onDupeChange(e) {
    const tags = e.detail ? e.detail.value : [];
    dupeTags = tags;
    if (tags.length <= 2) {
        dupeMessage = 'Duplicates rejected. Current: [' + tags.join(', ') + ']';
    } else {
        dupeMessage = 'Tags: [' + tags.join(', ') + ']';
    }
    addLog('dupe-test change: [' + tags.join(', ') + ']');
}
```

**Sizes** — Three sizes: `sm`, default, and `lg`.

```html
<div class="demo-stack">
  <div class="pdx-field">
    <pdx-label text="Small" size="sm"></pdx-label>
    <pdx-tag-input size="sm" :value="sizeTags" placeholder="Small..."></pdx-tag-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Default"></pdx-label>
    <pdx-tag-input :value="sizeTags" placeholder="Default..."></pdx-tag-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Large" size="lg"></pdx-label>
    <pdx-tag-input size="lg" :value="sizeTags" placeholder="Large..."></pdx-tag-input>
  </div>
</div>
```

```js
// Sizes
let sizeTags = $signal(['Tag A', 'Tag B']);
```

**States** — Disabled, readonly, error, success, and warning states.

```html
<div class="demo-stack">
  <div class="pdx-field">
    <pdx-label text="Disabled" disabled></pdx-label>
    <pdx-tag-input disabled :value="stateTags"></pdx-tag-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Readonly"></pdx-label>
    <pdx-tag-input readonly :value="stateTags"></pdx-tag-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Error" required></pdx-label>
    <pdx-tag-input error :value="stateTags" placeholder="Add tags..."></pdx-tag-input>
    <span class="pdx-field-error">At least 3 tags are required</span>
  </div>
  <div class="pdx-field">
    <pdx-label text="Success"></pdx-label>
    <pdx-tag-input success :value="stateTags" placeholder="Add tags..."></pdx-tag-input>
    <span class="pdx-field-success">Tags are valid</span>
  </div>
  <div class="pdx-field">
    <pdx-label text="Warning"></pdx-label>
    <pdx-tag-input warning :value="stateTags" placeholder="Add tags..."></pdx-tag-input>
    <span class="pdx-field-warning">Some tags may be deprecated</span>
  </div>
</div>
```

```js
// States
let stateTags = $signal(['React', 'Vue']);
```

**Paste Support** — Paste comma-separated values (or custom separator) to add multiple tags at once. Try copying `React, Vue, Angular, Svelte` and pasting into the input below.

```html
<div class="demo-stack">
  <pdx-tag-input placeholder="Paste comma-separated values here..." @value-change="onPasteChange"></pdx-tag-input>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  Pasted tags: <strong>{{ pasteTagsStr() }}</strong>
</p>
```

```js
import { useTagInputLog } from './state.pdx';

// The page's event console (state.pdx.ts).
const tagInputLog = useTagInputLog();
function addLog(text) { tagInputLog.addLog(text); }

// Paste
let pasteTags = $signal([]);

function onPasteChange(e) {
    const tags = e.detail ? e.detail.value : [];
    pasteTags = tags;
    addLog('paste change: [' + tags.join(', ') + ']');
}

function pasteTagsStr() {
    return pasteTags.length > 0 ? pasteTags.join(', ') : 'none';
}
```

**Slot Template** — Use the `tag` snippet, `tag(tag, index)`, to customize tag chip rendering.

```html
<div class="demo-stack">
  <pdx-tag-input :value="slotTags">
    @snippet tag(tag, index) {
      <span class="tag-colored">{{ tag }}</span>
    }
  </pdx-tag-input>
</div>
```

```js
// Slot demo
let slotTags = $signal(['Frontend', 'Backend', 'DevOps']);
```

