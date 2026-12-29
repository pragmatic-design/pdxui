### `<pdx-barcode>`

Print Code 128, EAN and UPC labels with check digits and adjustable module width.

Use `pdx-barcode` for linear labels. Bind a string to `value` to keep leading zeros.
Default `code128` accepts 1–128 printable ASCII characters. For retail identifiers
pick `ean8`, `ean13` or `upca` and supply 7, 12 or 11 digits respectively to
compute the last digit, or include it for verification. Invalid data clears the
bars and displays an error. Empty input clears both. Keep the white margins.
Bind `:module-width="0.4"` for a 0.4 mm narrow bar on paper. Use `toSvg()`
on the mounted element for standalone artwork, checking for null. A reduced
preview cannot predict physical scan quality. Check a printed sample.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | string | `''` | Up to 128 printable ASCII characters for Code 128. For retail formats omit the check digit to calculate it, or supply it to verify it. |
| `format` | `format` | 'code128' \| 'ean13' \| 'ean8' \| 'upca' | `'code128'` | Choose Code 128 for internal labels or the matching retail format for a product identifier. |
| `showText` | `showtext` | boolean | `true` | Include the human-readable identifier below the bars. |
| `moduleWidth` | `modulewidth` | number | `0` | Printed width in millimetres of one module. Zero uses 0.33 mm. |
| `label` | `label` | string | `''` | Accessible name. Defaults to the complete identifier including the retail check digit. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toSvg()` | Return standalone SVG at the requested print size, or null until a valid label is rendered. |

**Renders:** roles `img` · `status`

**States:** `:state(invalid)` — A nonempty value cannot be represented in the selected format.

**Parts:** `[data-part="symbol"]` — Vector label including quiet zones.; `[data-part="caption"]` — Human-readable identifier below the bars.; `[data-part="error"]` — Message for an invalid identifier.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Pick a storage bin** — Choose a location on the packing list. Code 128 keeps the letters, punctuation and leading zeros of your internal reference.

```html
<div class="station">
  <div class="choices">
    <strong class="pdx-txt-small pdx-ink-muted">West depot · Packing list</strong>
    @for (bins as bin; track bin.id) {
      <button type="button" class="pdx-outline" :aria-pressed="current.id === bin.id ? 'true' : 'false'"
              @click="current = bin">
        <span dir="ltr">{{ bin.id }}</span><span>{{ bin.name }}</span>
      </button>
    }
  </div>
  <article>
    <div><span class="pdx-txt-small pdx-ink-muted">Aisle {{ current.id[0] }}</span><strong>{{ current.name }}</strong></div>
    <pdx-barcode :value="current.id"></pdx-barcode>
    <small class="pdx-ink-muted">Bin label · Code 128</small>
  </article>
</div>
```

```js
const bins = [
  { id: 'A-07-14', name: 'Stoneware cups' },
  { id: 'B-12-03', name: 'Linen towels' },
  { id: 'C-04-28', name: 'Glass bottles' },
];
let current = $signal(bins[0]);
```

**Check a retail number** — Enter the body to calculate the last digit, or paste a complete number to verify it. Try adding an incorrect digit to see the label disappear.

```html
<div class="formats">
  @for (options as option; track option.kind) {
    <button type="button" class="pdx-outline" :aria-pressed="choice.kind === option.kind ? 'true' : 'false'"
            @click="pick(option)">{{ option.title }}</button>
  }
</div>
<div class="counter">
  <label>
    <span>{{ choice.title }} · {{ choice.body.length }} or {{ choice.body.length + 1 }} digits</span>
    <input class="pdx-input" inputmode="numeric" dir="ltr" type="text" ::value="number" />
  </label>
  <pdx-barcode :value="number" :format="choice.kind"></pdx-barcode>
</div>
```

```js
const options = [
  { kind: 'ean13', title: 'EAN-13', body: '400638133393' },
  { kind: 'ean8', title: 'EAN-8', body: '9638507' },
  { kind: 'upca', title: 'UPC-A', body: '03600029145' },
];
let choice = $signal(options[0]);
let number = $signal(options[0].body);
function pick(option) {
  choice = option;
  number = option.body;
}
```

**Prepare a print run** — The narrowest bar sets the print scale. This EAN-8 label is 81 modules wide with its clear margins. Save the vector artwork and print at actual size, then check a sample with your scanner.

```html
<div class="batch">
  <pdx-barcode :ref="ticket" format="ean8" value="96385074" :module-width="scale"></pdx-barcode>
  <div>
    <strong>Print width · {{ (81 * scale).toFixed(2) }} mm</strong>
    <div class="sizes">
      @for (sizes as size; track size) {
        <button type="button" class="pdx-outline" :aria-pressed="size === scale ? 'true' : 'false'"
                @click="scale = size">{{ size.toFixed(2) }} mm</button>
      }
    </div>
    <pdx-button @click="download()">Save SVG</pdx-button>
  </div>
</div>
```

```js
import { saveBlob } from '@pdxui/core';
let scale = $signal(0.33);
const sizes = [0.33, 0.4, 0.5];
let ticket = $signal(null);
function download() {
  const svg = ticket?.toSvg();
  if (svg) saveBlob(new Blob([svg], { type: 'image/svg+xml' }), 'label-96385074.svg');
}
```

