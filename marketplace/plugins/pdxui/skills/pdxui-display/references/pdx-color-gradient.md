### `<pdx-color-gradient>`

Edit a linear gradient with draggable color stops, opacity and angle, then save its CSS value.

Use `pdx-color-gradient` for a linear CSS background. For a solid color
use the smaller `pdx-color-picker`. Bind `::value` to one CSS string, e.g.
`linear-gradient(90deg, #155e75 0%, #2dd4bf80 100%)`. Supply 2–16 ordered
hex stops with explicit percentages. Equal positions make a hard edge.
Use a name for FormData. Save on change and restore by assigning value.
For a custom toolbar call selectStop(index), addStop(percent), removeStop()
or reverseGradient(). Avoid passing arbitrary CSS into a page style.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `label` | `label` | string | `''` | Visible label text. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `value` | `value` | string | `'linear-gradient(90deg, #2563eb 0%, #9333ea 100%)'` | CSS linear-gradient in degrees with 2–16 hex colors and percentage positions in ascending order. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `addStop(at?)` | Insert at a percentage or halfway across the largest gap. |
| `removeStop()` | Remove the active stop. At least two remain. |
| `reverseGradient()` | Mirror positions and keep the same color selected. |
| `selectStop(i)` | Select by zero-based index. |

**Events:** `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `alert` · `group` · `slider`

**Parts:** `[data-part="editor"]` — The editor group.; `[data-part="preview"]` — Live preview over a transparency grid.; `[data-part="rail"]` — The physical left-to-right stop axis.; `[data-part="track"]` — The horizontal gradient. Click to insert a stop.; `[data-part="handle"]` — A draggable, keyboard-accessible stop.; `[data-part="tools"]` — Color palette and commands.; `[data-part="commands"]` — Add, remove and reverse buttons.; `[data-part="palette"]` — Color choices, including stops at identical positions.; `[data-part="swatch"]` — Select a stop by color.; `[data-part="add"]` — Insert in the largest gap.; `[data-part="remove"]` — Remove the active stop.; `[data-part="reverse"]` — Reverse color order and positions.; `[data-part="settings"]` — Active color, position, opacity and angle.; `[data-part="field"]` — A labeled setting.; `[data-part="position"]` — Active stop position.; `[data-part="opacity"]` — Active stop opacity.; `[data-part="angle"]` — Gradient angle.; `[data-part="reset"]` — Restore an editable default after invalid input.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Save a brand gradient** — Drag a handle or use arrows to move it. Shift moves ten points. Tap an empty part of the strip to add a color. Save the result, change the angle, then restore the saved version.

```html
<form @submit.prevent="save($event)">
  <pdx-color-gradient name="background" label="Brand background" ::value="brand"></pdx-color-gradient>
  <output dir="ltr">{{ brand }}</output>
  <div class="actions">
    <button type="submit" class="pdx-primary">Save gradient</button>
    <button type="button" class="pdx-outline" :disabled="!saved || brand === saved" @click="brand = saved">Restore saved</button>
    <span role="status">{{ !saved ? '' : saved === brand ? 'Saved for this session' : 'Unsaved changes' }}</span>
  </div>
</form>
```

```js
let brand = $signal('linear-gradient(115deg, #155e75 0%, #2dd4bf 55%, #fef08a 100%)');
let saved = $signal('');
function save(event: SubmitEvent) {
  const data = new FormData(event.currentTarget as HTMLFormElement);
  saved = String(data.get('background') ?? '');
}
```

**Make a sharp color break** — Two colors meet at 50%. Choose either circle below the strip to edit that side of the boundary. Move the third stop to 65% to turn the edge into a blend.

```html
<pdx-color-gradient label="Split background" ::value="split"></pdx-color-gradient>
<output dir="ltr">{{ split }}</output>
```

```js
let split = $signal('linear-gradient(105deg, #312e81 0%, #818cf8 50%, #fb7185 50%, #ffedd5 100%)');
```

**Design a collection cover** — Start with a palette and fine-tune its opacity. The pattern below the gradient shows through transparent colors. The title keeps its own reading surface.

```html
<article :style="'--cover:' + background">
  <div>
    <span>Field notes · 04</span>
    <strong>Shorelines</strong>
  </div>
</article>
<div class="choices" role="group" aria-label="Cover presets">
  @for (palettes as option; track option.name) {
    <button type="button" class="pdx-outline" :aria-pressed="String(background === option.css)" @click="background = option.css">{{ option.name }}</button>
  }
</div>
<pdx-color-gradient label="Collection cover" ::value="background"></pdx-color-gradient>
```

```js
const palettes = [
  { name: 'Surf', css: 'linear-gradient(65deg, #075985 0%, #06b6d480 60%, #a7f3d0 100%)' },
  { name: 'Dusk', css: 'linear-gradient(135deg, #311253 0%, #ec489998 65%, #fde68a 100%)' },
  { name: 'Ember', css: 'linear-gradient(25deg, #7c2d12 0%, #ea580c99 50%, #ffedd5 100%)' },
];
let background = $signal(palettes[0].css);
```

