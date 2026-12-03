### `<pdx-scroll-spy>`

Highlight the section you’re viewing.

**No `target`, unlike `pdx-affix`.** `pdx-scroll-spy` watches the sections with an
`IntersectionObserver` whose root is the viewport (`offset` trims its top edge), so it does not read
which element scrolls; a `target` attribute on it does nothing.

```html
<pdx-scroll-spy link-selector="[data-spy-link]">…</pdx-scroll-spy>
```

A link's `href="#id"` works as the target selector as well as `data-spy-target`, which the prop
table does not say: `updateLinks()` reads `href` first and falls back to `data-spy-target`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `sectionSelector` | `sectionselector` | string | `'[data-section]'` | CSS selector for sections to observe |
| `linkSelector` | `linkselector` | string | `'[data-spy-link]'` | CSS selector for nav links to highlight |
| `offset` | `offset` | number | `100` | Offset from top for activation threshold (px) |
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
  <pdx-scroll-spy>
    <nav class="spy-nav">
      <a href="#spy-intro" data-spy-link data-spy-target="spy-intro" class="spy-link">Introduction</a>
      <a href="#spy-install" data-spy-link data-spy-target="spy-install" class="spy-link">Installation</a>
      <a href="#spy-usage" data-spy-link data-spy-target="spy-usage" class="spy-link">Usage</a>
      <a href="#spy-api" data-spy-link data-spy-target="spy-api" class="spy-link">API Reference</a>
      <a href="#spy-faq" data-spy-link data-spy-target="spy-faq" class="spy-link">FAQ</a>
    </nav>
    <div class="spy-content">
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

