### `<pdx-color-picker>`

Choose a color visually.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `format` | `format` | string | `'hex'` | Output format: 'hex', 'rgb' or 'hsl'. |
| `showAlpha` | `showalpha` | boolean | `false` | Shows the opacity (alpha) slider. |
| `presets` | — | unknown[] | `[]` | Preset swatch colours. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `inline` | `inline` | boolean | `false` | Renders the picker inline instead of in a popover. |
| `label` | `label` | string | `''` | Visible label text. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `clearable` | `clearable` | boolean | `false` | Shows a clear button to reset the value. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the swatch's size; with `shape="input"`, the size of an input's. |
| `shape` | `shape` | 'square' \| 'circle' \| 'input' | `'square'` | square (the default), circle, or input: a field as tall as the inputs beside it and as wide as its container, filled with the colour and showing the value in `format`, in black or white. |
| `value` | `value` | string | `'#000000'` | The colour. A form submits it, and an empty entry when it is empty, as a text input does (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Open the popup; open already, or inline, nothing changes. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `getHex()` | The colour as `#rrggbb`, whatever the format. |
| `getRgb()` | The colour as `{ r, g, b, a }`. |
| `getHsl()` | The colour as `{ h, s, l, a }`. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `dialog` · `group` · `slider`

**States:** `:state(open)` — The popup is open.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.

**Parts:** `[data-part="root"]` — The swatch, the button that opens the popup; absent when `inline`.; `[data-part="popup"]` — The panel: a floating `role="dialog"`, or in place when `inline`.; `[data-part="area"]` — The colour area, a two-dimensional `role="slider"`: saturation and brightness.; `[data-part="hue"]` — The hue slider.; `[data-part="alpha"]` — The opacity slider, while `showAlpha`.; `[data-part="input"]` — The text field that reads and writes the colour.; `[data-part="clear"]` — The clear button, while `clearable`.; `[data-part="preset"]` — A preset colour's button.; `[data-part="text"]` — The element reached as `[data-part="text"]`.

**Tokens:** `--pdx-color-picker-preset-ring-active`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic — Hex Color Picker** — Default color picker with a swatch trigger. Click the swatch to open the panel.

```html
<div class="demo-box">
  <pdx-color-picker value="#3b82f6" @change="onColorChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Selected: {{ colorValue }}</p>
</div>
```

```js
// ─── Basic ───
let colorValue = $signal('#3b82f6');

function onColorChange(e) { colorValue = e.currentTarget.value; }
```

**Inline — Always Visible** — With `inline`, the color panel is always visible — no popup trigger needed.

```html
<div class="demo-box">
  <pdx-color-picker value="#10b981" inline @change="onInlineChange" />
  <p class="pdx-txt-small pdx-ink-muted result">Selected: {{ inlineValue }}</p>
</div>
```

```js
// ─── Inline ───
let inlineValue = $signal('#10b981');

function onInlineChange(e) { inlineValue = e.currentTarget.value; }
```

**With Alpha — Opacity Slider** — Enable `show-alpha` to add an opacity slider. The output includes the alpha channel.

```html
<div class="demo-box">
  <pdx-color-picker value="#ef4444" show-alpha @change="onAlphaChange" />
  <p class="pdx-txt-small pdx-ink-muted result">RGBA: {{ alphaValue }}</p>
</div>
```

```js
// ─── Alpha ───
let alphaValue = $signal('rgba(239, 68, 68, 1)');

function onAlphaChange(e) { alphaValue = e.currentTarget.value; }
```

**Presets / Swatches** — A `presets` array adds a grid of colours to pick in one click, under the colour area. Open the swatch: the blue it starts on is one of them.

```html
<div class="demo-box">
  <pdx-color-picker :value="presetValue" :presets="presetColors" label="Brand colour" @value-change="e => presetValue = e.detail.value" />
  <p class="pdx-txt-small result">Selected: <code>{{ presetValue }}</code></p>
</div>
```

```js
const presetColors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b', '#000000', '#ffffff', '#f5f5f4'];

let presetValue = $signal('#3b82f6');
```

**Formats — hex / rgb / hsl** — The `format` prop decides the string the value is written in. The same violet in each: pick another colour in one, and its value below changes in that format.

```html
<div class="demo-box formats-row">
  <div class="format-col">
    <p class="pdx-txt-small"><strong>hex</strong></p>
    <pdx-color-picker :value="hexOutput" format="hex" label="Hex colour" @value-change="e => hexOutput = e.detail.value" />
    <p class="pdx-txt-small result"><code>{{ hexOutput }}</code></p>
  </div>
  <div class="format-col">
    <p class="pdx-txt-small"><strong>rgb</strong></p>
    <pdx-color-picker :value="rgbOutput" format="rgb" label="RGB colour" @value-change="e => rgbOutput = e.detail.value" />
    <p class="pdx-txt-small result"><code>{{ rgbOutput }}</code></p>
  </div>
  <div class="format-col">
    <p class="pdx-txt-small"><strong>hsl</strong></p>
    <pdx-color-picker :value="hslOutput" format="hsl" label="HSL colour" @value-change="e => hslOutput = e.detail.value" />
    <p class="pdx-txt-small result"><code>{{ hslOutput }}</code></p>
  </div>
</div>
```

```js
let hexOutput = $signal('#8b5cf6');
let rgbOutput = $signal('rgb(139, 92, 246)');
let hslOutput = $signal('hsl(258, 90%, 66%)');
```

**Sizes — sm / default / lg** — Control the swatch trigger size with the `size` prop.

```html
<div class="demo-box sizes-row">
  <div class="size-col">
    <p class="pdx-txt-small pdx-ink-muted">sm</p>
    <pdx-color-picker value="#3b82f6" size="sm" />
  </div>
  <div class="size-col">
    <p class="pdx-txt-small pdx-ink-muted">default</p>
    <pdx-color-picker value="#10b981" />
  </div>
  <div class="size-col">
    <p class="pdx-txt-small pdx-ink-muted">lg</p>
    <pdx-color-picker value="#ef4444" size="lg" />
  </div>
</div>
```

**Shapes — square / circle / input** — `shape` chooses the trigger: the square swatch (the default), a round one, or `input` — a field as tall as the inputs beside it, filled with the colour and showing its value in black or white, whichever reads.

```html
<div class="demo-box shapes">
  <div class="shape-row">
    <pdx-color-picker value="#3b82f6" label="Square"></pdx-color-picker>
    <pdx-color-picker value="#10b981" shape="circle" label="Circle"></pdx-color-picker>
  </div>
  <div class="shape-fields">
    <pdx-form-field label="Name">
      <pdx-input value="Northwind"></pdx-input>
    </pdx-form-field>
    <pdx-form-field label="Brand colour">
      <pdx-color-picker value="#1e40af" shape="input"></pdx-color-picker>
    </pdx-form-field>
    <pdx-form-field label="Highlight (rgb)">
      <pdx-color-picker value="#fde68a" shape="input" format="rgb"></pdx-color-picker>
    </pdx-form-field>
  </div>
</div>
```

**Disabled & Readonly** — Non-interactive states. `disabled` greys out the swatch; `readonly` shows the color but prevents changes.

```html
<div class="demo-box states-row">
  <div class="state-col">
    <p class="pdx-txt-small pdx-ink-muted">disabled</p>
    <pdx-color-picker value="#64748b" disabled />
  </div>
  <div class="state-col">
    <p class="pdx-txt-small pdx-ink-muted">readonly</p>
    <pdx-color-picker value="#8b5cf6" readonly />
  </div>
</div>
```

