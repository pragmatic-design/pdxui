### `<pdx-page-header>`

Breadcrumb, title and page actions.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `title` | `title` | string | `''` |  |
| `subtitle` | `subtitle` | string | `''` |  |
| `crumbs` | — | unknown[] | `[]` |  |
| `headingLevel` | `headinglevel` | number | `1` | The title's heading level, 1-6. Default 1; lower it for a header inside a dialog or a section. |

**Events:** `pdx-crumb` → `detail: { key: string; item: PageHeaderCrumb }` — A crumb with a link was chosen: its `key` and the crumb.

**Renders:** roles `list`

**Slot:** `actions` — Commands shown in the header's actions area (e.g. the page's primary action).

**Parts:** `[data-part="root"]` — The `<header>`.; `[data-part="breadcrumb"]` — The `<nav>` of the crumbs, when there are any.; `[data-part="title"]` — The title, the heading `heading-level` names.; `[data-part="subtitle"]` — The line under the title, when there is one.; `[data-part="actions"]` — The area the `actions` slot lands in.

**Shapes:** `PageHeaderCrumb { key: string; label: string; href?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Title, breadcrumb and actions** — The trail above the title, the subtitle under it, the `actions` slot at the end of the row. A crumb without an `href` is a button that announces `pdx-crumb`; the last is the page you are on.

```html
<pdx-page-header title="Patients" :subtitle="people.length + ' records'" heading-level="3" :crumbs="crumbs" @pdx-crumb="onCrumb">
  <pdx-button slot="actions" variant="outline" size="sm" @click="mode = mode === 'preview' ? '' : 'preview'">Preview export</pdx-button>
  <pdx-button slot="actions" variant="primary" size="sm" @click="mode = 'add'">New patient</pdx-button>
</pdx-page-header>
@if (mode === 'add') {
  <form class="patient-actions" @submit.prevent="addPatient">
    <label>Patient name <input class="pdx-input" required maxlength="64" ::value="name" /></label>
    <pdx-button size="sm" type="submit" :disabled="!name.trim()">Add</pdx-button>
    <pdx-button size="sm" type="button" variant="ghost" @click="cancel()">Cancel</pdx-button>
  </form>
}
@if (mode === 'preview') {
  <pre aria-label="Export preview">{{ JSON.stringify(people, null, 2) }}</pre>
}
<p role="status" class="pdx-txt-small pdx-ink-muted crumb-log">{{ crumbLog }}</p>
```

```js
let people = $signal(['Sam Lee', 'Avery Fox']);
let name = $signal('');
let mode = $signal('');
function addPatient() {
  const patient = name.trim();
  if (!patient) return;
  people = [...people, patient];
  crumbLog = 'Added ' + patient;
  cancel();
}
function cancel() {
  name = '';
  mode = '';
}

const crumbs = [
  { key: 'home', label: 'Home' },
  { key: 'clinic', label: 'Clinic' },
  { key: 'patients', label: 'Patients' },
];
let crumbLog = $signal('Choose "Clinic"…');

function onCrumb(e) {
  crumbLog = 'pdx-crumb: ' + e.detail.key;
}
```

**Title only** — No crumbs, no breadcrumb: the header is its title.

```html
<pdx-page-header title="Dashboard" heading-level="3"></pdx-page-header>
```

