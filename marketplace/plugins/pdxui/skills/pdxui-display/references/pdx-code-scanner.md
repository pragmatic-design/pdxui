### `<pdx-code-scanner>`

Read barcodes and QR codes from a photo or camera, with one-shot and continuous capture.

Use `pdx-code-scanner` to read photos or camera frames and `createCodeReader`
for custom controls. Use `pdx-barcode` and `pdx-qr-code` to generate symbols.
Restrict `formats` to the required names, e.g. `qr_code` or `code_128,ean_13`.
Use `source="file"` to omit the camera. Start only after a gesture.
Clear stale state on `pdx-scan-start`. Handle `pdx-scan` via
`event.detail.codes` (an array of format and rawValue pairs). Show text,
validate before use, and never follow a decoded link automatically.
Use `continuous` for repeated scans and `stop()` to cancel. Deduplicate IDs
at the order level. Keep manual entry available on `pdx-scan-error`.
Native support varies. For missing formats supply an app-owned `:fallback`
that loads a local detector on demand and releases resources on abort.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `formats` | `formats` | string | `''` | Comma-separated BarcodeDetector formats, such as qr_code or code_128,ean_13. Empty selects all available formats. |
| `source` | `source` | 'both' \| 'camera' \| 'file' | `'both'` | Allow both inputs, just a local photo or just live video. |
| `continuous` | `continuous` | boolean | `false` | Keep the camera open and report newly visible codes until stopped. |
| `facingMode` | `facingmode` | 'environment' \| 'user' | `'environment'` |  |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `fallback` | — | import('@pdxui/core').CodeFallback \| null | `null` | Load a decoder on demand if the browser lacks a requested format. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `stop()` | Cancel a pending photo or camera request without publishing a result. |

**Events:** `pdx-scan` → `detail: { source: 'camera' | 'file'; codes: import('@pdxui/core').ScannedCode[] }` — Distinct codes from a photo or frame. Treat rawValue as untrusted text.; `pdx-scan-error` → `detail: { source: 'camera' | 'file'; code: string }` — Fired on `pdx-scan-error`.; `pdx-scan-start` → `detail: { source: 'camera' | 'file' }` — A new request has started. Clear any results from a previous scan.

**Renders:** roles `status`

**Parts:** `[data-part="actions"]` — Camera and image controls.; `[data-part="camera"]` — Start or stop the camera.; `[data-part="file"]` — Pick an image or cancel detection.; `[data-part="preview"]` — Live video, only visible during camera capture.; `[data-part="status"]` — Announcements without the scanned data.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Check an entry pass** — Scan a QR pass from another screen or choose a saved image. The camera stops at the first match. To try the same check without a camera, type the reference on the ticket.

```html
<div class="desk">
  <article>
    <span class="pdx-txt-small pdx-ink-muted">Gallery 02 · General admission</span>
    <strong>Beyond the ridge</strong>
    <pdx-qr-code value="DAY-2027-1524" label="Sample gallery pass" :size="145"></pdx-qr-code>
    <bdi dir="ltr">DAY-2027-1524</bdi>
  </article>
  <div class="check">
    <pdx-code-scanner formats="qr_code" @pdx-scan-start="clear()" @pdx-scan="scan"></pdx-code-scanner>
    <div class="row">
      <label>
        Pass reference
        <pdx-input dir="ltr" aria-label="Pass reference" autocomplete="off" ::value="reference"
                   @input="result = ''" @keydown.enter="check()"></pdx-input>
      </label>
      <button type="button" class="pdx-outline" @click="check()">Check pass</button>
    </div>
    <output>{{ result }}</output>
  </div>
</div>
```

```js
let reference = $signal('');
let result = $signal('');
function clear() {
  reference = '';
  result = '';
}
function check() {
  result = reference.trim().toUpperCase() === 'DAY-2027-1524' ? 'Morning · 10:00 · Gallery 02' : 'Pass not found';
}
function scan(e: CustomEvent) {
  const codes = e.detail.codes;
  if (codes.length !== 1) {
    reference = '';
    result = 'Show one ticket at a time';
    return;
  }
  reference = codes[0].rawValue;
  check();
}
```

**Pick a shipment** — Keep the camera open for Code 128 labels. Tick a bin by scanning it or tapping its row. Revisiting a bin never counts it twice. Stop the camera with Escape or Stop.

```html
<div class="shipment">
  <div class="capture">
    <strong>West depot · Packing list</strong>
    <pdx-code-scanner source="camera" formats="code_128" continuous @pdx-scan="receive"></pdx-code-scanner>
    <output dir="ltr">{{ seen.length }} of 3 bins · {{ notice }}</output>
  </div>
  <div class="bins">
    @for (bins as bin; track bin.id) {
      <button type="button" class="pdx-outline" :aria-pressed="seen.includes(bin.id) ? 'true' : 'false'"
              @click="mark(bin.id)">
        <bdi dir="ltr">{{ bin.id }}</bdi><strong>{{ bin.name }}</strong>
        <span aria-hidden="true">{{ seen.includes(bin.id) ? '✓' : '○' }}</span>
      </button>
    }
    <button type="button" class="pdx-ghost" @click="reset()">Reset list</button>
  </div>
</div>
```

```js
const bins = [
  { id: 'A-07-14', name: 'Stoneware cups' },
  { id: 'B-12-03', name: 'Linen towels' },
  { id: 'C-04-28', name: 'Glass bottles' },
];
let seen = $signal<string[]>([]);
let notice = $signal('Ready');
function mark(id: string) {
  const bin = bins.find(item => item.id === id);
  if (!bin) { notice = 'Unknown bin'; return; }
  if (!seen.includes(id)) seen = [...seen, id];
  notice = seen.length === bins.length ? 'Ready to pack' : bin.name;
}
function receive(e: CustomEvent) {
  for (const code of e.detail.codes) mark(code.rawValue);
}
function reset() {
  seen = [];
  notice = 'Ready';
}
```

**Review a QR photo** — Select a photo to inspect the text without opening a website. Only the exact public address of the gallery guide gets a link. Try both examples to compare.

```html
<pdx-code-scanner source="file" formats="qr_code" @pdx-scan="review" @pdx-scan-start="values = []"></pdx-code-scanner>
<div class="choices">
  <button type="button" class="pdx-outline" @click="values = [guide]">Guide example</button>
  <button type="button" class="pdx-outline" @click="values = ['https://example.org/other']">Unknown address</button>
</div>
<div class="results" aria-live="polite">
  @for (values as value; track value) {
    <bdi>{{ value }}</bdi>
    @if (value === guide) {
      <a :href="guide" target="_blank" rel="noopener noreferrer">Open the gallery guide</a>
    } @else {
      <span class="pdx-ink-muted">Unverified text</span>
    }
  } @empty {
    <span class="pdx-ink-muted">No results to review</span>
  }
</div>
```

```js
const guide = 'https://example.org/guide/shore';
let values = $signal<string[]>([]);
function review(e: CustomEvent) {
  values = e.detail.codes.map(code => code.rawValue);
}
```

