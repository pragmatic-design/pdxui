### `<pdx-scroll-spy>`

Highlight the section you’re viewing.

**Keep each reader together.** Put the navigation and its sections inside one
`pdx-scroll-spy`. The component discovers sections added under its host after
mount. For a separate navigation or article, provide a unique selector for
the external elements. Avoid matching sections owned by another reader.

```html
<pdx-scroll-spy :offset="0">
  <nav aria-label="Recipe"><a data-spy-link href="#serve">Serve</a></nav>
  <article id="serve" data-section="serve">Serve while warm.</article>
</pdx-scroll-spy>
```

Use a fragment matching the section id. A link without an address can use
`data-spy-target` instead. Read the active key from
`@section-change` via `$event.detail.value`. The active link gains
`aria-current="page"`.

The nearest shared vertical scroll container is the observation root.
Without one, the viewport is used. Set `offset` to the height covered by
a sticky heading, or zero for an uncovered reader. There is no `target`
prop. Link clicks respect reduced motion.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `sectionSelector` | `sectionselector` | string | `'[data-section]'` | CSS selector for sections to observe |
| `linkSelector` | `linkselector` | string | `'[data-spy-link]'` | CSS selector for nav links to highlight |
| `offset` | `offset` | number | `100` | Offset from top for activation threshold (px) |
| `strategy` | `strategy` | 'visible' \| 'start' | `'visible'` | Use start for ordered headings. The last one above the offset stays active until the next. |
| `smoothScroll` | `smoothscroll` | boolean | `true` | Smooth scroll to section on link click |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getActiveSection()` | The id of the section marked active, or '' before the first measurement. |

**Events:** `section-change` → `detail: { value: string }` — The section in view changed: its `data-section`, or its id.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Live Demo** — Scroll the content below. The nav links highlight automatically.

```html
<div class="spy-layout">
  <pdx-scroll-spy :offset="0">
    <nav class="spy-nav">
      <a href="#spy-intro" data-spy-link data-spy-target="spy-intro" class="spy-link">Introduction</a>
      <a href="#spy-install" data-spy-link data-spy-target="spy-install" class="spy-link">Installation</a>
      <a href="#spy-usage" data-spy-link data-spy-target="spy-usage" class="spy-link">Usage</a>
      <a href="#spy-api" data-spy-link data-spy-target="spy-api" class="spy-link">API Reference</a>
      <a href="#spy-faq" data-spy-link data-spy-target="spy-faq" class="spy-link">FAQ</a>
    </nav>
    <div class="spy-content" role="region" aria-label="Documentation" tabindex="0">
      <div data-section="spy-intro" id="spy-intro" class="spy-section">
        <h3>Introduction</h3>
        <p>ScrollSpy observes which section is currently in the viewport and highlights the corresponding navigation link. This is useful for long documentation pages, landing pages, and single-page navigation.</p>
        <p>The component uses IntersectionObserver for efficient, performant section detection — no scroll event polling.</p>
      </div>
      <div data-section="spy-install" id="spy-install" class="spy-section">
        <h3>Installation</h3>
        <p>Import the component from <code>@pdxui/ui</code>. It auto-registers as <code>&lt;pdx-scroll-spy&gt;</code>.</p>
        <p>Wrap your navigation links and content sections inside the component. Add <code>data-spy-link</code> to nav links and <code>data-section</code> to content sections.</p>
      </div>
      <div data-section="spy-usage" id="spy-usage" class="spy-section">
        <h3>Usage</h3>
        <p>Place <code>data-spy-target="sectionId"</code> on each link to match the section's <code>data-section</code> value. The component marks the currently visible section's link <code>aria-current="page"</code>; style that.</p>
        <p>Clicking a link scrolls smoothly to the target section (configurable via <code>smoothscroll</code> prop).</p>
      </div>
      <div data-section="spy-api" id="spy-api" class="spy-section">
        <h3>API Reference</h3>
        <p>Configure the observation threshold with the <code>offset</code> prop. Customize selectors with <code>sectionselector</code> and <code>linkselector</code> props.</p>
        <p>The component emits a <code>section-change</code> event when the active section changes, with the section key as <code>detail.value</code>, and marks its link <code>aria-current="page"</code>.</p>
      </div>
      <div data-section="spy-faq" id="spy-faq" class="spy-section">
        <h3>FAQ</h3>
        <p><strong>Q: Does it work with dynamic content?</strong><br/>A: Yes, the observer watches for DOM mutations and re-initializes automatically.</p>
        <p><strong>Q: Can I use custom selectors?</strong><br/>A: Yes, use the <code>sectionselector</code> and <code>linkselector</code> props.</p>
      </div>
    </div>
  </pdx-scroll-spy>
</div>
```

**Follow a recipe** — Jump to a step or scroll with the keyboard. Add a serving note after the recipe is mounted. The two readers on this page keep independent navigation.

```html
<div class="demo-row">
  <pdx-switch label="Add serving note" ::checked="serving" />
  <output aria-live="polite">{{ active || 'Choose a step' }}</output>
</div>
<pdx-scroll-spy :offset="0" @section-change="event => active = event.detail.value">
  <nav aria-label="Recipe steps">
    @for (step as item; track item.id) {
      <a data-spy-link :href="'#' + item.id">{{ item.title }}</a>
    }
  </nav>
  <div class="directions" tabindex="0" role="region" aria-label="Recipe directions">
    @for (step as item; track item.id) {
      <article :id="item.id" :data-section="item.id"><h3>{{ item.title }}</h3><p>{{ item.text }}</p></article>
    }
  </div>
</pdx-scroll-spy>
```

```js
const steps = [
  { id: 'prepare', title: 'Prep', text: 'Slice two ripe tomatoes. Tear fresh basil leaves and cut a small loaf into thick slices.' },
  { id: 'toast', title: 'Toast', text: 'Toast both sides of the bread. Rub each slice with the cut side of a garlic clove.' },
  { id: 'finish', title: 'Finish', text: 'Top the bread with tomatoes, basil, a pinch of salt and extra virgin olive oil.' },
  { id: 'serve', title: 'Serve', text: 'Serve while the toast is warm and crisp. Add the tomatoes at the table for a large group.' },
];
let serving = $signal(false);
let active = $signal('');
const step = $derived(serving ? steps : steps.slice(0, 3));
```
