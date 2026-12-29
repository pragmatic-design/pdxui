### `<pdx-affix>`

Pin an element while scrolling.

⚠️ **`target` is not optional in an app with `pdx-app-layout`.** The default scroll root is the
window, and in that shell the window never scrolls: `pdx-app-layout` is `overflow: hidden` and
`main.pdx-app-main` is `overflow-y: auto`. Without `target=".pdx-app-main"` the affix watches a
scroll that does not happen and never sticks — with no error and nothing in the console.

```html
<pdx-affix target=".pdx-app-main" :offset-top="16">…</pdx-affix>
```

Measured in `skill-claims.spec.ts` (case `who-scrolls`).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `offsetTop` | `offsettop` | number | `0` | Offset from top when affixed (px) |
| `offsetBottom` | `offsetbottom` | number | `-1` | Offset from bottom when affixed (px) |
| `target` | `target` | string | `''` | Target scroll container selector (default: window) |

**Events:** `affixed-change` → `detail: { value: boolean }` — It started or stopped sticking: `true` while stuck.

**States:** `:state(affixed)` — The element is stuck: fixed to the window, or sticking in its `target`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Live Demo** — Scroll the box below. The toolbar sticks to the top of the scroll container, and `affixed-change` says so.

```html
<p class="pdx-txt-small affix-state" aria-live="polite">Affixed: <strong>{{ affixed ? 'yes' : 'no' }}</strong></p>
<div class="scroll-container" role="region" aria-label="Filter results" tabindex="0" id="affix-container">
  <div class="scroll-spacer">
    <p class="pdx-txt-small pdx-ink-muted">Scroll down to see the toolbar become sticky.</p>
  </div>
  <pdx-affix :offsetTop="0" target="#affix-container" @affixed-change="e => affixed = e.detail.value">
    <div class="sticky-bar">
      <pdx-icon name="filter" size="16"></pdx-icon>
      <strong>Sticky Toolbar</strong>
      <span class="pdx-ink-muted">— scrolls with content, then sticks</span>
    </div>
  </pdx-affix>
  <div class="scroll-content">
    <p>This content scrolls normally beneath the sticky toolbar.</p>
    <p>The <code>pdx-affix</code> component wraps any element and makes it stick to the top (or bottom) of the scroll container when the user scrolls past it.</p>
    <p>Here, inside a scroll container, it is CSS sticky: it keeps its own place in the flow, so nothing jumps.</p>
    <p>You can configure the offset from top/bottom and target a specific scroll container.</p>
    <p class="pdx-ink-muted">Keep scrolling...</p>
    <p>The state is reported by an IntersectionObserver rooted at the container — no scroll listener in this mode.</p>
    <p>When the user scrolls back up, the element returns to its normal flow position.</p>
    <p class="pdx-ink-muted">Almost there...</p>
    <p>End of scrollable content.</p>
  </div>
</div>
```

```js
let affixed = $signal(false);
```

**Keep the order total in reach** — Scroll through the items. The action stays at the bottom of this box until its natural position comes into view. Change a quantity and submit without losing your place.

```html
<div id="order-lines" tabindex="0" role="region" aria-label="Order lines">
  @for (lines as line; track line.id) {
    <div class="line">
      <span>{{ line.name }} · €{{ line.price }} × {{ line.quantity }}</span>
      <pdx-button variant="outline" size="sm" @click="add(line.id)">Add one</pdx-button>
    </div>
  }
  <pdx-affix target="#order-lines" :offset-bottom="0" @affixed-change="e => pinned = e.detail.value">
    <div class="checkout">
      <strong>€{{ total }}</strong>
      <pdx-button variant="primary" size="sm" @click="submitted = total">Place order</pdx-button>
    </div>
  </pdx-affix>
</div>
<output aria-live="polite">{{ submitted ? 'Order placed for €' + submitted : pinned ? 'Total pinned' : 'End of order' }}</output>
```

```js
let lines = $signal(['Map', 'Compass', 'Lamp', 'Bottle', 'Jacket', 'Gloves', 'Bag', 'Notebook']
  .map((name, id) => ({ id, name, price: id + 5, quantity: 1 })));
const total = $derived(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
let pinned = $signal(false);
let submitted = $signal(0);
function add(id) {
  lines = lines.map(line => line.id === id ? { ...line, quantity: line.quantity + 1 } : line);
  submitted = 0;
}
```

