### `<pdx-localized-input>`

One text in several languages, a tab each, and a dialog to edit them all at once.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `cultures` | — | string[] | `[]` | The cultures to edit, as codes (`en`, `it`, `fr-CA`). The current locale's comes first when it is one of them. |
| `defaultCulture` | `defaultculture` | string | `''` | The culture `required-scope="default"` asks for, and whose text an empty culture shows as its placeholder. Empty: the first culture. |
| `requiredScope` | `requiredscope` | 'all' \| 'default' | `'all'` | all (the default): `required` asks every culture; default: only the default culture. |
| `layout` | `layout` | 'tabs' \| 'stacked' \| 'flag' | `'tabs'` | tabs (the default): one culture at a time; stacked: every culture a field; flag: one field, its prefix a menu of the cultures. |
| `flags` | `flags` | boolean | `false` | A flag before each culture's name, in its tab or row. |
| `regions` | — | Record<string, string> | `{}` | The region whose flag a culture shows, by culture (`{ en: 'GB' }`): for a bare language, which has none, or to choose another. |
| `expandable` | `expandable` | boolean | `false` | A button in the field's suffix, «All languages», opens a dialog with every culture as a labelled field (tabs and flag layouts). |
| `multiline` | `multiline` | boolean | `false` | A textarea per culture instead of an input. |
| `rows` | `rows` | number | `3` | The textarea's rows, when `multiline`. |
| `label` | `label` | string | `''` | The field's name: the group's, and in each culture's field name. Empty: «Text». |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label; wins over `label`. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `required` | `required` | boolean | `false` | The form judges it with `required-scope`: every culture, or the default one. |
| `error` | `error` | string | `''` | A custom validity message: the field is invalid while it is set. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `value` | — | LocalizedText \| null | `null` | The text, by culture code. A culture with no entry, or an empty one, is missing; the form submits the JSON. |

**Events:** `value-change` → `detail: { value: LocalizedText | null }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group` · `tab` · `tablist` · `tabpanel`

**States:** `:state(incomplete)` — Some culture has no text.; `:state(invalid)` — `error` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.

**Parts:** `[data-part="root"]` — The field, `role="group"` named by the label.; `[data-part="tabs"]` — The tablist of the cultures.; `[data-part="tab"]` — A culture's tab, named in its own language.; `[data-part="cultureButton"]` — The flag layout's prefix: the active culture's flag (its code when it has none), a menu button.; `[data-part="marker"]` — The dot of a culture with no text.; `[data-part="expandButton"]` — `expandable`: the button in the field's suffix that opens every culture in a dialog.; `[data-part="panel"]` — A culture's panel (a tabpanel), or its row when stacked.; `[data-part="field"]` — A culture's input or textarea.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — One text in several cultures. Each culture is a tab named in its own language, the current one first; a dot marks a culture still missing, and an empty culture shows the default one's text as a hint. `::value` holds `{ [culture]: string }`.

```html
<div class="demo-stack">
  <pdx-localized-input label="Product name" :cultures="cultures" ::value="name"></pdx-localized-input>
  <pre class="pdx-txt-mono pdx-txt-small">{{ JSON.stringify(name) }}</pre>
</div>
```

```js
const cultures = ['en', 'it', 'de', 'fr'];
let name = $signal({ en: 'Desk lamp', it: 'Lampada da scrivania' });
```

**Edit every language at once** — With `expandable`, the «All languages» button in the field's suffix opens every culture side by side in a dialog: one labelled field each, with its flag, its `lang` and `dir`, the missing ones marked. It is the place to paste one text into several languages, or to compare them. The flag is for switching the culture being edited in the field itself; it does not open the dialog. An edit in the dialog is the value at once; Escape or the close button closes it, and the focus goes back to the button.

```html
<div class="demo-stack">
  <pdx-localized-input label="Product name" layout="flag" expandable :cultures="cultures" :regions="regions" ::value="name"></pdx-localized-input>
  <p class="pdx-txt-small pdx-ink-muted">value: <code>{{ JSON.stringify(name) }}</code></p>
  <pdx-localized-input label="Description" expandable flags multiline :cultures="cultures" :regions="regions" :value="description"></pdx-localized-input>
</div>
```

```js
const cultures = ['en', 'it', 'de-DE', 'ar'];
const regions = { en: 'GB', it: 'IT' };
let name = $signal({ en: 'Desk lamp', it: 'Lampada da scrivania' });
const description = { en: 'A lamp for the desk, with a dimmer.' };
```

**Stacked and multi-line** — `layout="stacked"` shows every culture at once, for side-by-side translation; `multiline` makes each a textarea. Each field carries its culture's `lang` and `dir`: Arabic is written right to left.

```html
<div class="demo-stack">
  <pdx-localized-input label="Description" layout="stacked" multiline :cultures="cultures" :value="description"></pdx-localized-input>
</div>
```

```js
const cultures = ['en', 'it', 'ar'];
const description = { en: 'A lamp for the desk, with a dimmer.', ar: 'مصباح للمكتب مع مخفت.' };
```

**Flags** — `flags` puts a culture's flag before its name. The region is the culture's own (`pt-BR` → Brazil); a bare language has none, so `regions` names it (`{ en: 'GB' }`). A culture with neither shows no flag: the field never guesses a country for a language. The flag is decorative: the culture's name stays what a screen reader says.

```html
<div class="demo-stack">
  <pdx-localized-input label="Product name" flags :cultures="cultures" :regions="regions" :value="name"></pdx-localized-input>
  <pdx-localized-input label="Description" layout="stacked" flags :cultures="cultures" :regions="regions" :value="name"></pdx-localized-input>
</div>
```

```js
const cultures = ['en', 'it', 'pt-BR', 'eo'];
const regions = { en: 'GB', it: 'IT' };
const name = { en: 'Desk lamp', it: 'Lampada da scrivania' };
```

**Flag layout** — `layout="flag"` is the compact form: one field, and before it the active culture's flag, a menu button that switches the culture. The dot on the flag marks a culture with no text, and the menu marks each one that has none. A culture with no flag shows its code.

```html
<div class="demo-stack">
  <pdx-localized-input label="Product name" layout="flag" :cultures="cultures" :regions="regions" ::value="name"></pdx-localized-input>
  <pdx-localized-input label="Description" layout="flag" multiline :cultures="cultures" :regions="regions" :value="description"></pdx-localized-input>
  <p class="pdx-txt-small pdx-ink-muted">value: <code>{{ JSON.stringify(name) }}</code></p>
</div>
```

```js
const cultures = ['en', 'it', 'de-DE', 'eo'];
const regions = { en: 'GB', it: 'IT' };
let name = $signal({ en: 'Desk lamp', it: 'Lampada da scrivania' });
const description = { en: 'A lamp for the desk, with a dimmer.' };
```

**Form Integration** — Form-associated: the form submits the value's JSON under its `name`. `required` asks every culture; with `required-scope="default"` only the default culture.

```html
<div class="demo-stack">
  <form @submit="onSubmit">
    <pdx-form-field label="Title (every culture)" required>
      <pdx-localized-input name="title" required :cultures="cultures"></pdx-localized-input>
    </pdx-form-field>
    <pdx-form-field label="Subtitle (English required)" required>
      <pdx-localized-input name="subtitle" required required-scope="default" default-culture="en" :cultures="cultures"></pdx-localized-input>
    </pdx-form-field>
    <div class="actions">
      <button type="submit" class="pdx-primary">Submit</button>
      <button type="reset" class="pdx-ghost">Reset</button>
    </div>
  </form>
  <pre class="pdx-txt-mono pdx-txt-small">{{ submitted }}</pre>
</div>
```

```js
const cultures = ['en', 'it'];
let submitted = $signal('');

function onSubmit(e) {
  e.preventDefault();
  const data = new FormData(e.target);
  submitted = 'title: ' + data.get('title') + '\nsubtitle: ' + data.get('subtitle');
}
```

