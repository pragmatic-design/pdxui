### `<pdx-overlay-outlet>`

A mount point for overlays.

_No public props._

**Renders:** roles `alertdialog` · `dialog`

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="backdrop"]` — The element reached as `[data-part="backdrop"]`.; `[data-part="panel"]` — The element reached as `[data-part="panel"]`.; `[data-part="header"]` — The element reached as `[data-part="header"]`.; `[data-part="title"]` — The element reached as `[data-part="title"]`.; `[data-part="close"]` — The element reached as `[data-part="close"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="message"]` — The element reached as `[data-part="message"]`.; `[data-part="confirm-input"]` — The element reached as `[data-part="confirm-input"]`.; `[data-part="footer"]` — The element reached as `[data-part="footer"]`.; `[data-part="cancel"]` — The element reached as `[data-part="cancel"]`.; `[data-part="confirm"]` — The element reached as `[data-part="confirm"]`.; `[data-part="ok"]` — The element reached as `[data-part="ok"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Why an app needs one** — A `<pdx-dialog>` lives in your template, next to the state that opens it. A question asked from a function — "discard changes?" in a save handler, a confirmation before a delete — has no template to live in. The service puts it in the queue, and the outlet is the one place in the page that renders it. Mount it once, in the app shell, as the last child of the layout:

```html
<pre class="pdx-txt-mono shell"><code>&lt;!-- app.pdx --&gt;
&lt;pdx-app-layout&gt;
  …
  &lt;pdx-router-outlet&gt;&lt;/pdx-router-outlet&gt;
&lt;/pdx-app-layout&gt;
&lt;pdx-overlay-outlet&gt;&lt;/pdx-overlay-outlet&gt;</code></pre>
    <p class="pdx-txt-small pdx-ink-muted">
      A form's <code>warnUnsaved</code> guard asks through the same queue, and mounts an outlet itself when the page has none.
    </p>
```

**Confirm** — `await dialog.confirm({…})` resolves `true` on confirm, `false` on cancel or Escape. Focus starts on Cancel, the safe answer.

```html
<div class="demo-row">
  <pdx-button variant="danger" @click="askDelete">Delete project…</pdx-button>
  <pdx-button variant="outline" @click="askTyped">Delete with type-to-confirm…</pdx-button>
  <pdx-button variant="outline" @click="askDelayed">Confirm after 3 seconds…</pdx-button>
</div>
<p class="pdx-txt-small result" aria-live="polite">Last answer: <strong>{{ answer }}</strong></p>
```

```js
import { useOutletAnswer } from './state.pdx';

// The stacking section writes the same answer (state.pdx.ts).
const outletAnswer = useOutletAnswer();
const answer = $derived(outletAnswer.answer());
function askDelete() { outletAnswer.askDelete(); }
function askTyped() { outletAnswer.askTyped(); }
function askDelayed() { outletAnswer.askDelayed(); }
```

**Alert and message dialog** — `dialog.alert()` has one OK button; `dialog.open()` a close button and a `size`. Both resolve when closed.

```html
<div class="demo-row">
  <pdx-button @click="showAlert">Show alert</pdx-button>
  <pdx-button @click="showMessage">Open message dialog</pdx-button>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

function showAlert() {
  dialog.alert({ title: 'Export ready', message: 'report-2026-09.csv has been downloaded.' });
}

function showMessage() {
  dialog.open({ title: 'What is new in 2.4', message: 'Saved layouts, CSV export and a faster data grid.', size: 'md' });
}
```

**Stacking** — A dialog opened while another is showing goes on top of it. Escape closes only the top one; the one below gets its focus back.

```html
<div class="demo-row">
  <pdx-button @click="stack">Open two, one over the other</pdx-button>
</div>
```

```js
import { useOutletAnswer } from './state.pdx';

// Its answer shows in the confirm section (state.pdx.ts).
const outletAnswer = useOutletAnswer();
function stack() { outletAnswer.stack(); }
```

