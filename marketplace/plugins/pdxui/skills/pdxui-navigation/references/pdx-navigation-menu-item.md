### `<pdx-navigation-menu-item>`

One entry of a navigation menu: a link, or a trigger with its panel.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `label` | `label` | string | `''` | What the entry reads. |
| `href` | `href` | string | `''` | Where a plain entry leads; ignored when it has a `panel`. |
| `value` | `value` | string | `''` | Its key in the menu's `value`; the label when empty. |
| `expanded` | `expanded` | boolean | `false` | Whether its panel is open. The `<pdx-navigation-menu>` around it writes it: read it, do not set it. |

**Renders:** roles `listitem`

**Slot:** `panel` — The content the trigger opens: any markup, a block's layout of links.

**States:** `:state(expanded)` — Matched with `:state(expanded)`.; `:state(current)` — Matched with `:state(current)`.

**Parts:** `[data-part="trigger"]` — The element reached as `[data-part="trigger"]`.; `[data-part="chevron"]` — The element reached as `[data-part="chevron"]`.; `[data-part="content"]` — The element reached as `[data-part="content"]`.; `[data-part="link"]` — The element reached as `[data-part="link"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A product site's bar** — Rest the pointer on Products: its panel opens after a moment. Move along the bar and the next one takes its place at once; head down to the panel across Solutions and Products stays open. Tab through the bar, Enter or ↓ to go into a panel, Escape to come back. Pricing is a plain link.

```html
<div class="bar">
  <strong class="pdx-txt-body brand">Acme Cloud</strong>
  <pdx-navigation-menu label="Main" ::value="open">
    <pdx-navigation-menu-item label="Products">
      @snippet panel() {
        <div class="columns">
          @for (products as group; track group.title) {
            <div>
              <p class="pdx-txt-small pdx-ink-muted group">{{ group.title }}</p>
              <ul class="links">
                @for (group.links as link; track link.name) {
                  <li>
                    <a :href="link.href"><strong>{{ link.name }}</strong></a>
                    <span class="pdx-txt-small pdx-ink-muted">{{ link.line }}</span>
                  </li>
                }
              </ul>
            </div>
          }
        </div>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Solutions">
      @snippet panel() {
        <ul class="links narrow">
          @for (solutions as link; track link.name) {
            <li><a :href="link.href">{{ link.name }}</a></li>
          }
        </ul>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Pricing" href="#/components/navigation-menu"></pdx-navigation-menu-item>
  </pdx-navigation-menu>
</div>
<p class="pdx-txt-small">Open: <strong>{{ open || '—' }}</strong></p>
```

```js
let open = $signal('');

const products = [
  { title: 'Build', links: [
    { name: 'Functions', line: 'Code that runs on a request', href: '#/components/navigation-menu' },
    { name: 'Databases', line: 'Postgres, managed', href: '#/components/navigation-menu' },
    { name: 'Storage', line: 'Files and images at the edge', href: '#/components/navigation-menu' },
  ]},
  { title: 'Run', links: [
    { name: 'Monitoring', line: 'Logs, traces and alerts', href: '#/components/navigation-menu' },
    { name: 'Billing', line: 'Usage and invoices', href: '#/components/navigation-menu' },
  ]},
];

const solutions = [
  { name: 'Retail', href: '#/components/navigation-menu' },
  { name: 'Healthcare', href: '#/components/navigation-menu' },
  { name: 'Public sector', href: '#/components/navigation-menu' },
  { name: 'Startups', href: '#/components/navigation-menu' },
];
```

**A featured card beside the links** — A panel is any markup: here a highlighted card and a list. The viewport follows each panel's size; under reduced motion it does not animate. The buttons below drive the menu through its `value` model.

```html
<div class="bar">
  <pdx-navigation-menu label="Documentation" ::value="open">
    <pdx-navigation-menu-item label="Learn" value="learn">
      @snippet panel() {
        <div class="featured">
          <a class="card" href="#/components/navigation-menu">
            <strong class="pdx-txt-body">Getting started</strong>
            <span class="pdx-txt-small">Your first app in ten minutes, from install to deploy.</span>
          </a>
          <ul class="links">
            <li><a href="#/components/navigation-menu">Components</a></li>
            <li><a href="#/components/navigation-menu">Routing</a></li>
            <li><a href="#/components/navigation-menu">Forms</a></li>
            <li><a href="#/components/navigation-menu">Theming</a></li>
          </ul>
        </div>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Community" value="community">
      @snippet panel() {
        <ul class="links">
          <li><a href="#/components/navigation-menu">Discussions</a></li>
          <li><a href="#/components/navigation-menu">Showcase</a></li>
        </ul>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Blog" href="#/components/navigation-menu"></pdx-navigation-menu-item>
  </pdx-navigation-menu>
</div>
<div class="demo-row">
  <pdx-button size="sm" variant="outline" @click="open = 'learn'">Open Learn</pdx-button>
  <pdx-button size="sm" variant="outline" @click="open = 'community'">Open Community</pdx-button>
  <pdx-button size="sm" variant="ghost" @click="open = ''">Close</pdx-button>
</div>
```

```js
let open = $signal('');
```

**A full-width panel for a travel journal** — Open Routes to load the forest illustration. The panel spans the navigation bar. On a phone the same links expand below the button. Scroll past the cover or share the coast walk.

```html
<div class="paper">
  <header>
    <strong class="pdx-txt-heading">Daybreak</strong>
    <span class="pdx-txt-small pdx-ink-muted">Field journal · Issue 08</span>
  </header>
  <pdx-navigation-menu label="Field journal" panel-width="full" ::value="open">
    <pdx-navigation-menu-item label="Latest" href="#coast-walk"></pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Routes" value="routes">
      @snippet panel() {
        <div class="shelf">
          <div>
            <strong>By the water</strong>
            <a class="pdx-txt-body" href="#coast-walk">Coast walk</a>
            <a class="pdx-txt-body" href="#ferry-notes">Ferry notes</a>
          </div>
          <div>
            <strong>In the woods</strong>
            <a class="pdx-txt-body" href="#pine-trail">Pine trail</a>
            <a class="pdx-txt-body" href="#field-kit">Field kit</a>
          </div>
          <a class="pdx-txt-body feature" href="#pine-trail">
            @if (open === 'routes') {
              <img src="/demo-images/forest.svg" width="160" height="90" alt="" />
            }
            Explore the forest
          </a>
        </div>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Field kit" href="#field-kit"></pdx-navigation-menu-item>
  </pdx-navigation-menu>
  <article id="coast-walk">
    <div class="cover"><img src="/demo-images/ocean.svg" alt="" attach:parallax="48" /></div>
    <h3 class="pdx-txt-title">Coast walk</h3>
    <p>Follow the sea wall from the old lighthouse to the ferry landing. Allow two hours for the round trip.</p>
    <pdx-share url="https://example.org/journal/coast" subject="Coast walk" label="Share Coast walk"></pdx-share>
    <h4 id="ferry-notes">Ferry notes</h4>
    <p>The morning ferry calls at the island first. Bring a bike to explore the far shore.</p>
    <h4 id="pine-trail">Pine trail</h4>
    <p>The trail starts behind the harbour and winds through a grove of umbrella pines.</p>
    <h4 id="field-kit">Field kit</h4>
    <p>Pack a windbreaker, water and a notebook for sketching the boats.</p>
  </article>
</div>
```

```js
import { parallax } from '@pdxui/core/motion';
let open = $signal('');
```

