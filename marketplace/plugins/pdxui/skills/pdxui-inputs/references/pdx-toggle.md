### `<pdx-toggle>`

A pressable on/off button.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `value` | `value` | string | `''` | The current value. |
| `size` | `size` | string | `''` | Size of the control (e.g. sm, md, lg). |
| `ariaLabel` | `arialabel` | string | `''` | The toggle's name when its content does not say it ("B" is Bold), forwarded to the inner `<button>`: `aria-label` on the host has no role to name. |
| `radio` | `radio` | boolean | `false` | Set by a `pdx-toggle-group type="single"` on its toggles: the button is a `radio` with `aria-checked` in the group's `radiogroup`, instead of a toggle button with `aria-pressed`. Not for a toggle on its own: a radio belongs in a radiogroup. |
| `variant` | `variant` | 'outline' \| 'ghost' \| 'solid' | `'outline'` | outline (the default), ghost or solid. |
| `pressed` | `pressed` | boolean | `false` |  |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `click()` | Press the native toggle and update pressed when enabled. |
| `focus(options?)` | Move keyboard focus to the native button. |
| `blur()` | Release focus from the native button. |
| `clear()` | Clears the value. |

**Events:** `pressed-change` → `detail: { value: boolean }` — Fired when the component writes `pressed`. Does not bubble.

**Renders:** roles `radio`

**States:** `:state(pressed)` — It is pressed.; `:state(disabled)` — `disabled` is set.

**Parts:** `[data-part="root"]` — The native `<button>`, aria-pressed (aria-checked as a group's radio); the pressed look keys by that attribute.

**Tokens:** `--pdx-toggle-height` (default `1.5rem`); `--pdx-toggle-pressed-bg`; `--pdx-toggle-pressed-text`; `--pdx-toggle-width` (default `2.75rem`). Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Standalone Toggle** — Click to toggle on/off.

```html
<div class="demo-row">
  <pdx-toggle :pressed="bold" @pressed-change="onBold" aria-label="Bold"><strong>B</strong></pdx-toggle>
  <pdx-toggle :pressed="italic" @pressed-change="onItalic" aria-label="Italic"><em>I</em></pdx-toggle>
</div>
```

```js
let bold = $signal(false);
let italic = $signal(false);

function onBold(e) {
  bold = e.detail.value;
}

function onItalic(e) {
  italic = e.detail.value;
}
```

**Toggle Group — Multiple** — Multiple toggles can be active simultaneously.

```html
<div class="demo-row">
  <pdx-toggle-group type="multiple" :value="formatting" @value-change="onFormatting" label="Formatting">
    <pdx-toggle value="bold" aria-label="Bold"><strong>B</strong></pdx-toggle>
    <pdx-toggle value="italic" aria-label="Italic"><em>I</em></pdx-toggle>
    <pdx-toggle value="underline" aria-label="Underline"><u>U</u></pdx-toggle>
    <pdx-toggle value="strike" aria-label="Strikethrough"><s>S</s></pdx-toggle>
  </pdx-toggle-group>
</div>
```

```js
let formatting = $signal('');

function onFormatting(e) {
  formatting = e.detail.value;
}
```

**Toggle Group — Single** — Only one can be active (exclusive).

```html
<div class="demo-row">
  <pdx-toggle-group type="single" :value="align" @value-change="onAlign" label="Alignment">
    <pdx-toggle value="left">Left</pdx-toggle>
    <pdx-toggle value="center">Center</pdx-toggle>
    <pdx-toggle value="right">Right</pdx-toggle>
    <pdx-toggle value="justify">Justify</pdx-toggle>
  </pdx-toggle-group>
</div>
```

```js
let align = $signal('left');

function onAlign(e) {
  align = e.detail.value;
}
```

**Variants**

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Outline:</span>
    <pdx-toggle-group type="single" value="a" variant="outline">
      <pdx-toggle value="a">A</pdx-toggle><pdx-toggle value="b">B</pdx-toggle><pdx-toggle value="c">C</pdx-toggle>
    </pdx-toggle-group>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Ghost:</span>
    <pdx-toggle-group type="single" value="a" variant="ghost">
      <pdx-toggle value="a">A</pdx-toggle><pdx-toggle value="b">B</pdx-toggle><pdx-toggle value="c">C</pdx-toggle>
    </pdx-toggle-group>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Solid:</span>
    <pdx-toggle-group type="single" value="a" variant="solid">
      <pdx-toggle value="a">A</pdx-toggle><pdx-toggle value="b">B</pdx-toggle><pdx-toggle value="c">C</pdx-toggle>
    </pdx-toggle-group>
  </div>
</div>
```

**Disabled**

```html
<div class="demo-row">
  <pdx-toggle-group type="single" value="a" disabled>
    <pdx-toggle value="a">A</pdx-toggle><pdx-toggle value="b">B</pdx-toggle>
  </pdx-toggle-group>
</div>
```

