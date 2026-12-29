### `<pdx-localized-input>`

One text in several languages, a tab each, and a dialog to edit them all at once.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `cultures` | — | string[] | `[]` | The cultures to edit, as codes (`en`, `it`, `fr-CA`). The current locale's comes first when it is one of them. |
| `defaultCulture` | `defaultculture` | string | `''` | The culture `required-scope="default"` asks for, and whose text an empty culture shows as its placeholder. Empty: the first culture. |
| `requiredScope` | `requiredscope` | 'all' \| 'default' | `'all'` | all (the default): `required` asks every culture; default: only the default culture. |
| `layout` | `layout` | 'tabs' \| 'rail' \| 'stacked' \| 'flag' | `'tabs'` | tabs (default) shows one culture at a time, rail places language codes beside a multiline field (tabs for a single line), stacked shows all fields and flag opens a language menu. |
| `rotated` | `rotated` | boolean | `false` | In a multiline rail, show vertical language names instead of codes. Flags stay upright. |
| `flags` | `flags` | boolean | `false` | A flag before each culture's name, in its tab or row. |
| `regions` | — | Record<string, string> | `{}` | The region whose flag a culture shows, by culture (`{ en: 'GB' }`): for a bare language, which has none, or to choose another. |
| `expandable` | `expandable` | boolean | `false` | A button in the field's suffix, «All languages», opens a dialog with every culture as a labelled field (tabs, rail and flag layouts). |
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

**States:** `:state(rotated)` — The multiline language rail shows vertical language names.; `:state(incomplete)` — Some culture has no text.; `:state(invalid)` — `error` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.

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

**Edit every language at once** — With `expandable`, the «All languages» button in the field's suffix opens every culture side by side in a dialog. Each field has a label, `lang` and `dir`. With `flags`, cultures with a known region also show a flag. It is the place to paste one text into several languages, or to compare them. The flag is for switching the culture being edited in the field itself; it does not open the dialog. An edit in the dialog is the value at once; Escape or the close button closes it, and the focus goes back to the button.

```html
<div class="demo-stack">
  <pdx-localized-input label="Product name" layout="flag" expandable flags :cultures="cultures" :regions="regions" ::value="name"></pdx-localized-input>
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

**Language rail** — For a longer text, use `layout="rail"` with `multiline`. Pick AR to add an Arabic translation. Its dot clears as you type.

```html
<pdx-form-field label="Product description">
  <pdx-localized-input layout="rail" multiline flags :regions="regions" rows="10" label="Product description"
    :cultures="cultures" default-culture="en" ::value="description"></pdx-localized-input>
</pdx-form-field>
<p class="pdx-txt-small pdx-ink-muted">{{ completed }} of {{ cultures.length }} translations complete</p>
```

```js
const cultures = ['en', 'it', 'fr', 'ar'];
const regions = { en: 'GB', it: 'IT', fr: 'FR', ar: 'EG' };
let description = $signal<Record<string, string> | null>({
  en: 'Warm, diffused light for evening reading. Turn the oak base to adjust the brightness from a soft glow to full light.',
  it: 'Una luce calda e diffusa per leggere la sera. Ruota la base in rovere per regolare l’intensità, dal primo chiarore a una luce piena.',
  fr: 'Une lumière chaude et diffuse pour lire le soir. Tournez le socle en chêne pour régler l’intensité, de la lueur douce à la pleine lumière.',
});
const completed = $derived(cultures.filter(lang => description?.[lang]?.trim()).length);
```

**Vertical language names and flags** — Turn the names with `rotated`. Flags stay upright. Switch to codes or hide the flags while editing the same translation.

```html
<div class="options">
  <pdx-switch label="Rotate names" ::checked="rotate"></pdx-switch>
  <pdx-switch label="Show flags" ::checked="showFlags"></pdx-switch>
</div>
<pdx-form-field label="Welcome message">
  <pdx-localized-input layout="rail" multiline rows="14" label="Welcome message"
    :rotated="rotate" :flags="showFlags" :regions="regions" :cultures="cultures"
    ::value="message"></pdx-localized-input>
</pdx-form-field>
```

```js
const cultures = ['en', 'it', 'fr'];
const regions = { en: 'GB', it: 'IT', fr: 'FR' };
let rotate = $signal(true);
let showFlags = $signal(true);
let message = $signal<Record<string, string> | null>({
  en: 'Welcome to Casa Alba!\n\nYour room will be ready from 3 pm. Follow the garden path to the blue door and ring the bell.\n\nBreakfast is served on the terrace from 8 to 10. Let us know if you would like a table in the shade.',
  it: 'Benvenuti a Casa Alba!\n\nLa camera sarà pronta dalle 15. Seguite il vialetto del giardino fino alla porta blu e suonate il campanello.\n\nServiamo la colazione in terrazza dalle 8 alle 10. Se preferite un tavolo all’ombra, fatecelo sapere.',
  fr: 'Bienvenue à Casa Alba !\n\nVotre chambre sera prête à partir de 15 h. Suivez le chemin du jardin jusqu’à la porte bleue et sonnez.\n\nLe petit-déjeuner est servi en terrasse de 8 h à 10 h. Dites-nous si vous préférez une table à l’ombre.',
});
```

**Review before saving** — For a draft, bind a stacked field to a separate value in a dialog. Confirm checks both translations. Cancel and Escape leave the saved text alone. Simulate a change from another editor to see how to avoid overwriting it.

```html
<div class="draft-actions">
  <pdx-button variant="outline" @click="edit">Edit translations</pdx-button>
  <output>{{ saved.en }} · {{ saved.it }}</output>
</div>
<pdx-dialog title="Translate product" ::open="editing">
  <pdx-localized-input layout="stacked" label="Product" flags :cultures="cultures"
    :regions="regions" ::value="draft" :ref="editor"></pdx-localized-input>
  @if (editing && saved !== original) {
    <p role="alert">Another editor changed this product. Reload before saving.</p>
    <pdx-button variant="outline" @click="edit">Reload translations</pdx-button>
  } @else {
    @if (attempted && missing) {
      <p role="alert">{{ missing === 'it' ? 'Italian' : 'English' }} is required.</p>
    }
    <pdx-button variant="ghost" @click="external">Simulate external edit</pdx-button>
  }
  <div slot="footer" class="draft-actions">
    <pdx-button variant="outline" @click="editing = false">Cancel</pdx-button>
    <pdx-button variant="primary" :disabled="saved !== original" @click="save">Confirm</pdx-button>
  </div>
</pdx-dialog>
```

```js
const cultures = ['en', 'it'];
const regions = { en: 'GB', it: 'IT' };
let saved = $signal({ en: 'Desk lamp', it: 'Lampada' });
let original = $signal(saved);
let draft = $signal<Record<string, string> | null>(null);
let editing = $signal(false);
let attempted = $signal(false);
let editor = $signal<HTMLElement | null>(null);
const missing = $derived(cultures.find(c => !draft?.[c]?.trim()));

function edit() {
  original = saved;
  draft = { ...saved };
  attempted = false;
  editing = true;
}

function external() {
  saved = { ...saved, en: saved.en + ' II' };
}

function save() {
  if (!editing || saved !== original) return;
  attempted = true;
  if (missing) {
    editor?.querySelector<HTMLInputElement>('input[lang="' + missing + '"]')?.focus();
    return;
  }
  saved = { en: draft!.en, it: draft!.it };
  editing = false;
}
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

