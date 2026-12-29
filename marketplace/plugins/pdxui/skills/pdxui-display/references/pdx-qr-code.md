### `<pdx-qr-code>`

Create QR codes for links, tickets and text with adjustable error correction and SVG export.

Use `pdx-qr-code` for a string that should be readable by a scanner. The
symbol is generated locally. For a public URL use an ordinary anchor beside
the QR bound to the same address. Give the QR a meaningful `label` and avoid
secrets, especially in a static page. Start with `level="M"`. A higher level
such as Q or H adds redundancy and can make the symbol larger. Empty text
clears it. Oversized or malformed text replaces it with a localized error.
Keep all four sides clear. Use `size` in CSS pixels for a preview and
`module-width` in millimetres for print. The rendered element's `toSvg()`
returns the printable SVG string or null. Check a physical proof.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | string | `''` | Text to encode locally. Supply a public URL for a link and provide a separate accessible anchor. |
| `level` | `level` | 'L' \| 'M' \| 'Q' \| 'H' | `'M'` | Error correction, from low (L) to high (H). Higher correction may increase symbol density. |
| `size` | `size` | number | `192` | Preferred square side in CSS pixels. Print size is independent. |
| `moduleWidth` | `modulewidth` | number | `0.5` | Printed size in millimetres of one square module. |
| `label` | `label` | string | `''` | Accessible description of the destination or purpose. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toSvg()` | Standalone SVG at print scale, or null until a valid symbol is rendered. |

**Renders:** roles `img` · `status`

**States:** `:state(invalid)` — A nonempty input cannot be represented.

**Parts:** `[data-part="symbol"]` — Vector artwork including quiet zones.; `[data-part="error"]` — Localized error for an unsupported value.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**An entry pass** — Switch your arrival time. Each pass has a short reference for the scanner and a printed copy for the front desk.

```html
<div class="choices">
  @for (sessions as item; track item.code) {
    <button type="button" class="pdx-outline" :aria-pressed="item.code === visit.code ? 'true' : 'false'"
            @click="visit = item">{{ item.name }}</button>
  }
</div>
<article>
  <div class="visit-ticket">
    <img src="/demo-images/mountains.svg" alt="" />
    <div class="details">
      <span class="pdx-txt-small pdx-ink-muted">Gallery 02 · General admission</span>
      <strong class="pdx-txt-title">Beyond the ridge</strong>
      <span>Saturday, 12 June · {{ visit.time }}</span>
    </div>
  </div>
  <div class="stub">
    <pdx-qr-code :value="visit.code" :label="visit.name + ' entry pass'" :size="145"></pdx-qr-code>
    <span dir="ltr">{{ visit.code }}</span>
  </div>
</article>
```

```js
const sessions = [
  { name: 'Morning', time: '10:00', code: 'DAY-2027-1524' },
  { name: 'Afternoon', time: '14:30', code: 'DAY-2027-2360' },
  { name: 'Evening', time: '18:00', code: 'DAY-2027-3812' },
];
let visit = $signal(sessions[0]);
```

**A message without a network** — Edit the note, then try a higher correction level. More redundancy can help with damage but leaves less room for text. For a dense code, shorten the message or print it larger.

```html
<div class="author">
  <div class="compose">
    <strong>Text to encode</strong>
    <pdx-textarea rows="4" dir="auto" aria-label="Text to encode" ::value="note"></pdx-textarea>
    <div class="choices" role="group" aria-label="Error correction">
      @for (levels as item; track item.id) {
        <button type="button" class="pdx-outline" :aria-pressed="level === item.id ? 'true' : 'false'"
                @click="level = item.id">{{ item.title }}</button>
      }
    </div>
    <span class="pdx-txt-small pdx-ink-muted">Level {{ level }} · {{ bytes }} UTF-8 bytes</span>
  </div>
  <div class="preview">
    @if (note) {
      <pdx-qr-code :value="note" :level="level" label="Scan to read the note" :size="232"></pdx-qr-code>
    } @else {
      <span class="pdx-ink-muted">Enter a message</span>
    }
  </div>
</div>
```

```js
let note = $signal('Meet at the east entrance · 入口は東側です');
let level = $signal('M');
const levels = [
  { id: 'L', title: 'Low' }, { id: 'M', title: 'Medium' },
  { id: 'Q', title: 'Quartile' }, { id: 'H', title: 'High' },
];
const bytes = $derived(new TextEncoder().encode(note).length);
```

**A guide for the gallery wall** — Use the same address for the QR code and the link. Save the artwork for print with 1.5 mm modules, then check it on a physical proof at the expected viewing distance.

```html
<article>
  <div class="cover">
    <img src="/demo-images/ocean.svg" alt="" />
  </div>
  <div class="copy">
    <span class="pdx-txt-small pdx-ink-muted">Audio guide · 12 min</span>
    <strong class="pdx-txt-title">The changing shore</strong>
    <a :href="address">Open the audio guide</a>
    <pdx-button variant="outline" @click="save()">Save SVG</pdx-button>
  </div>
  <pdx-qr-code :ref="poster" :value="address" level="Q" :module-width="1.5"
               label="Scan for the audio guide"></pdx-qr-code>
</article>
```

```js
import { saveBlob } from '@pdxui/core';
const address = 'https://example.org/guide/shore';
let poster = $signal(null);
function save() {
  const svg = poster?.toSvg();
  if (svg) saveBlob(new Blob([svg], { type: 'image/svg+xml' }), 'shore-guide.svg');
}
```

