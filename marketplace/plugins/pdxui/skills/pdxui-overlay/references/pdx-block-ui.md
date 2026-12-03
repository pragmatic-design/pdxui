### `<pdx-block-ui>`

Block a region while it’s busy.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `blocked` | `blocked` | boolean | `false` | Whether the UI is blocked (shows overlay + spinner) |
| `message` | `message` | string | `''` | Custom message shown below spinner |
| `variant` | `variant` | string | `'spinner'` | Spinner variant: spinner (default), skeleton, none |
| `fullscreen` | `fullscreen` | boolean | `false` | Cover the viewport, not the element, and make the rest of the document inert. |
| `delay` | `delay` | number | `300` | Ms before the overlay is drawn. The input is blocked from the start either way. |
| `minDuration` | `minduration` | number | `200` | Ms the overlay stays drawn once it is, however soon the block ends. |

**Events:** `pdx-block` — The overlay is drawn: past its delay, the moment a person sees it.; `pdx-unblock` — The overlay is taken away and the input given back.

**Renders:** roles `status`

**States:** `:state(blocked)` — The input is blocked: from the moment `blocked` turns on until the overlay is taken away.; `:state(shown)` — The overlay is drawn: past its `delay`, and for at least `min-duration`.

**Parts:** `[data-part="overlay"]` — The overlay over the wrapped content.; `[data-part="spinner"]` — The group in the overlay that holds the spinner and the message.; `[data-part="message"]` — The message, the overlay's live region.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Toggle the blocked state. Content underneath is non-interactive while blocked.

```html
<div class="demo-actions">
  <button class="pdx-primary" size="sm" @click="toggleBlock">Toggle Block</button>
</div>
<div class="demo-wrap">
  <pdx-block-ui :blocked="blocked" id="demo-block">
    <div class="demo-panel">
      <h3>Panel Content</h3>
      <p class="pdx-txt-small pdx-ink-muted">This content is blocked during loading. Buttons are non-clickable.</p>
      <div style="display:flex;gap:8px;margin-top:var(--pdx-space-sm)">
        <button class="pdx-outline" size="sm">Action A</button>
        <button class="pdx-outline" size="sm">Action B</button>
        <button class="pdx-primary" size="sm">Save</button>
      </div>
    </div>
  </pdx-block-ui>
</div>
```

```js
let blocked = $signal(false);

function toggleBlock() { blocked = !blocked; }
```

**With Message** — A custom message is shown below the spinner.

```html
<div class="demo-wrap">
  <pdx-block-ui blocked message="Saving changes...">
    <div class="demo-panel">
      <h3>Form Panel</h3>
      <p class="pdx-txt-small pdx-ink-muted">A custom message is shown below the spinner.</p>
    </div>
  </pdx-block-ui>
</div>
```

**Simulated Fetch** — Click "Load Data" to block for 2 seconds, then unblock.

```html
<div class="demo-actions">
  <button class="pdx-outline" size="sm" @click="simulateFetch">Load Data</button>
</div>
<div class="demo-wrap">
  <pdx-block-ui :blocked="fetchLoading" id="fetch-block">
    <div class="demo-panel">
      <div class="pdx-txt-small" id="fetch-content">{{ fetchContent }}</div>
    </div>
  </pdx-block-ui>
</div>
```

```js
let fetchLoading = $signal(false);
let fetchContent = $signal('Click "Load Data" to simulate a fetch...');

function simulateFetch() {
  fetchLoading = true;
  setTimeout(function() {
    fetchLoading = false;
    fetchContent = 'Data loaded successfully at ' + new Date().toLocaleTimeString();
  }, 2000);
}
```

**Delay and minimum duration** — The input is blocked at once; the overlay is drawn only after `delay` (300 ms), then kept for at least `min-duration` (200 ms). A quick save never flashes a spinner, and a slow one does not blink.

```html
<div class="demo-actions">
  <button class="pdx-outline" size="sm" @click="save(120)">Save in 120 ms</button>
  <button class="pdx-outline" size="sm" @click="save(350)">Save in 350 ms</button>
</div>
<div class="demo-wrap">
  <pdx-block-ui :blocked="saving" message="Saving…">
    <div class="demo-panel">
      <p class="pdx-txt-small pdx-ink-muted">The first button blocks for less than the delay: nothing is drawn. The second is drawn at 300 ms and stays until 500.</p>
    </div>
  </pdx-block-ui>
</div>
```

```js
let saving = $signal(false);

function save(ms) {
  saving = true;
  setTimeout(function() { saving = false; }, ms);
}
```

**Fullscreen** — `fullscreen` covers the viewport, not the element, and makes the rest of the page inert — the rail, the bar, every button.

```html
<div class="demo-actions">
  <button class="pdx-primary" size="sm" @click="blockPage">Block the page for 1.5 s</button>
</div>
<pdx-block-ui :blocked="pageBlocked" fullscreen message="Publishing…"></pdx-block-ui>
```

```js
let pageBlocked = $signal(false);

function blockPage() {
  pageBlocked = true;
  setTimeout(function() { pageBlocked = false; }, 1500);
}
```

