### `<pdx-spinner>`

A lightweight loading indicator.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `variant` | `variant` | string | `''` | The shape, over the theme's: spinner (a ring), dots, bar, pulse, bars, orbit or arc. Unset, the theme's `--pdx-spinner-shape` decides, as it does for every spinner the library draws (#1618). A prop, not a `@variants` axis: an axis has a default, and the default here is "the theme's". |
| `label` | `label` | string | `''` | The accessible name. Empty means "use the translated default" — a prop default cannot be a literal here, because the spinners the LIBRARY builds have no author to pass one: a pdx-list puts a pdx-block-ui over itself while its source loads, and nothing on that path reaches the spinner inside it. An app in Italian would be left with an English "Loading" it could not override. |
| `showLabel` | `showlabel` | boolean | `false` | Shows a text label beside the spinner. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs (12px), sm (16px), md (24px, the default), lg (32px) or xl (48px). |

**Renders:** roles `status`

**Parts:** `[data-part="root"]` — The status (`role="status"`), named by the label.; `[data-part="indicator"]` — The shape: three pieces the stylesheet draws.; `[data-part="label"]` — The visible label, with `show-label`.

**Tokens:** `--pdx-spinner-color`; `--pdx-spinner-size`; `--pdx-spinner-speed`; `--pdx-spinner-thickness`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Shapes** — Seven shapes, all drawn by CSS over one DOM. With no `variant` a spinner takes the theme's shape, `--pdx-spinner-shape`: switch the theme and the first one, like every spinner the library draws for itself, changes with it. `variant` gives one spinner a shape of its own.

```html
<div class="demo-row">
  <div class="demo-item"><pdx-spinner></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">The theme's</span></div>
  <div class="demo-item"><pdx-spinner variant="spinner"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">spinner</span></div>
  <div class="demo-item"><pdx-spinner variant="arc"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">arc</span></div>
  <div class="demo-item"><pdx-spinner variant="dots"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">dots</span></div>
  <div class="demo-item"><pdx-spinner variant="pulse"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">pulse</span></div>
  <div class="demo-item"><pdx-spinner variant="bars"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">bars</span></div>
  <div class="demo-item"><pdx-spinner variant="orbit"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">orbit</span></div>
  <div class="demo-item"><pdx-spinner variant="bar"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">bar</span></div>
</div>
```

**Sizes** — 5 sizes: xs (12px), sm (16px), md (24px), lg (32px), xl (48px).

```html
<div class="demo-row">
  <div class="demo-item"><pdx-spinner size="xs"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">xs</span></div>
  <div class="demo-item"><pdx-spinner size="sm"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">sm</span></div>
  <div class="demo-item"><pdx-spinner size="md"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">md</span></div>
  <div class="demo-item"><pdx-spinner size="lg"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">lg</span></div>
  <div class="demo-item"><pdx-spinner size="xl"></pdx-spinner><span class="pdx-txt-caption pdx-ink-muted">xl</span></div>
</div>
```

**Color Inheritance** — Spinner inherits `color` from parent via `currentColor`.

```html
<div class="demo-row">
  <span style="color:var(--pdx-color-primary)"><pdx-spinner size="lg"></pdx-spinner></span>
  <span style="color:var(--pdx-color-danger)"><pdx-spinner size="lg"></pdx-spinner></span>
  <span style="color:var(--pdx-color-success)"><pdx-spinner size="lg"></pdx-spinner></span>
  <span style="color:var(--pdx-color-warning)"><pdx-spinner size="lg"></pdx-spinner></span>
  <span style="color:var(--pdx-color-accent)"><pdx-spinner size="lg"></pdx-spinner></span>
</div>
```

**With Visible Label** — `showLabel` renders the label text below the spinner. Without it, label is aria-only.

```html
<div class="demo-row">
  <pdx-spinner label="Loading..." showLabel></pdx-spinner>
  <pdx-spinner label="Saving..." showLabel size="lg"></pdx-spinner>
  <pdx-spinner variant="dots" label="Processing..." showLabel></pdx-spinner>
</div>
```

**Custom Speed & Thickness** — CSS variables: `--pdx-spinner-speed` and `--pdx-spinner-thickness`.

```html
<div class="demo-row">
  <div class="demo-item">
    <span style="--pdx-spinner-speed:0.5s"><pdx-spinner size="lg"></pdx-spinner></span>
    <span class="pdx-txt-caption pdx-ink-muted">Fast (0.5s)</span>
  </div>
  <div class="demo-item">
    <pdx-spinner size="lg"></pdx-spinner>
    <span class="pdx-txt-caption pdx-ink-muted">Default (1s)</span>
  </div>
  <div class="demo-item">
    <span style="--pdx-spinner-speed:2s"><pdx-spinner size="lg"></pdx-spinner></span>
    <span class="pdx-txt-caption pdx-ink-muted">Slow (2s)</span>
  </div>
  <div class="demo-item">
    <span style="--pdx-spinner-thickness:1"><pdx-spinner size="lg"></pdx-spinner></span>
    <span class="pdx-txt-caption pdx-ink-muted">Thin (1)</span>
  </div>
  <div class="demo-item">
    <span style="--pdx-spinner-thickness:5"><pdx-spinner size="lg"></pdx-spinner></span>
    <span class="pdx-txt-caption pdx-ink-muted">Thick (5)</span>
  </div>
</div>
```

**Inline with Text**

```html
<div class="demo-col">
  <p class="pdx-txt-body">Processing <pdx-spinner size="sm"></pdx-spinner> please wait...</p>
  <p class="pdx-txt-body">Saving your changes <pdx-spinner size="xs"></pdx-spinner></p>
</div>
```

**Loading Overlay (CSS)** — Keep the last result in place during a refresh. Toggle the request to inspect both states.

```html
<div role="region" data-pdx-busy="own" aria-label="Dashboard" :aria-busy="loading ? 'true' : 'false'"
  :class="loading ? 'comp-card pdx-loading-overlay' : 'comp-card'" style="min-height:120px">
  <h3 class="pdx-txt-subheading">Open tickets</h3>
  <p class="pdx-txt-body">{{ tickets }} waiting for review</p>
</div>
<pdx-button variant="outline" @click="toggleRefresh">{{ loading ? 'Finish loading' : 'Start loading' }}</pdx-button>
```

```js
let loading = $signal(false);
let tickets = $signal(12);

function toggleRefresh() {
  if (loading) tickets += 1;
  loading = !loading;
}
```

**Composition** — Spinner inside a button for async actions.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Loading State</h3>
  <div class="loading-center">
    <pdx-spinner size="xl" label="Loading dashboard..." showLabel></pdx-spinner>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Button Loading</h3>
  <p class="pdx-txt-small pdx-ink-muted">Spinner inside a button for async actions.</p>
  <div class="demo-row" style="margin-top:var(--pdx-space-sm)">
    <pdx-button variant="primary" loading>Saving...</pdx-button>
    <pdx-button variant="outline"><pdx-spinner size="sm"></pdx-spinner> Loading</pdx-button>
  </div>
</div>
```

