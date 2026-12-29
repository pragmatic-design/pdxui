### `<pdx-icon>`

Crisp SVG icons from a shared set.

**A `name` that is not in the set renders nothing** (in development it says so in the console). The
built-in set is `pragmatic`, and `pdx-icon` registers it itself, so it is the default:
`<pdx-icon name="search">` works with no setup. Its names are listed below, generated from
`packages/ui/src/icon/pragmatic-icon-data.ts`.

**A page ships the icons it draws, not the set.** Each icon is its own module,
`@pdxui/ui/icons/<name>`, whose default export is the SVG. The compiler imports the ones it can see:
a literal `<pdx-icon name="check">`, a literal value of an icon prop (`<pdx-fab icon="edit">`,
`<pdx-empty-state icon="inbox">`), and a literal value of an `icon` property in the `.pdx` script
(`actions([{ icon: 'eye', … }])`, menu items). Any other name — computed, or written in a `.ts` module
— loads on demand the first time it is drawn and appears a round trip later. The first such name on
a page also loads the table of where every icon is, so it takes two; the table is not shipped to a
page that draws only names the compiler saw. To have one on the first screen, import it yourself:

```ts
import { defineIcons } from '@pdxui/ui/icon/pdx-icon';
import trash from '@pdxui/ui/icons/trash';
defineIcons({ trash });
```

`registerPragmaticIcons()` from `@pdxui/ui/icon/pragmatic-icons` puts the whole set on the page up
front. `import '@pdxui/ui'` (every component, for a page with no compiler) does not: an icon it draws
loads by name, as anywhere else (#1566).

`set="lucide"` is **not** a library that ships with it: `@pdxui/ui/icon/lucide-icons` exports
`registerLucideIcons(icons)`, and `icons` is a `{ name: svgString }` map the app provides, for example
a subset extracted from `lucide-static`. Until the app calls it, every `set="lucide"` icon is empty.
Any other set: `registerIconSet(name, resolver)` from `@pdxui/core`, then `set="<name>"`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `set` | `set` | string | `''` | Icon set to draw from (registered sets). |
| `svg` | `svg` | string | `''` | Raw inline SVG markup to render. |
| `src` | `src` | string | `''` | URL of an external SVG to load. |
| `size` | `size` | string | `'md'` | Size of the control (e.g. sm, md, lg). |
| `label` | `label` | string | `''` | Visible label text. |
| `weight` | `weight` | '' \| 'thin' \| 'light' \| 'regular' \| 'bold' | `''` | Weight override: thin(1) light(1.5) regular(2) bold(2.5). Default: inherit from --pdx-icon-weight or 'regular'. |
| `rtl` | `rtl` | 'none' \| 'mirror' | `'none'` | RTL behavior: 'mirror' flips in RTL context, 'none' keeps as-is. Default: 'none'. |
| `spin` | `spin` | boolean | `false` | Spin animation for loading indicators. |

**Renders:** roles `img`

**Built-in names** (367, set `pragmatic`, the default): `arrow-left` `arrow-right` `arrow-up` `arrow-down` `chevron-left` `chevron-right` `chevron-up` `chevron-down` `chevrons-left` `chevrons-right` `home` `menu` `more-horizontal` `more-vertical` `external-link` `check` `check-circle` `x` `x-circle` `plus` `plus-circle` `minus` `minus-circle` `copy` `clipboard` `download` `upload` `refresh` `trash` `edit` `save` `send` `link` `share` `undo` `redo` `mail` `bell` `message-circle` `phone` `search` `filter` `sort-asc` `sort-desc` `list` `type` `text-size` `line-height` `bold` `italic` `underline` `align-left` `align-center` `align-right` `align-justify` `grid` `columns` `table` `file` `file-text` `folder` `image` `eye` `eye-off` `lock` `unlock` `settings` `sliders` `alert-circle` `alert-triangle` `info` `help-circle` `loader` `spinner` `user` `users` `shield` `shield-check` `calendar` `clock` `tag` `bookmark` `star` `heart` `zap` `sun` `moon` `circle-user` `sliders-horizontal` `keyboard` `folder-kanban` `share-2` `rows-3` `group` `database` `server` `cloud` `globe` `terminal` `code` `package` `key` `log-in` `log-out` `activity` `trending-up` `bar-chart` `pie-chart` `alarm-clock` `archive` `arrow-down-left` `arrow-left-right` `arrow-up-right` `at-sign` `award` `badge-alert` `badge-check` `badge-minus` `badge-plus` `badge-x` `banknote` `barcode` `battery` `battery-charging` `bell-off` `bell-ring` `binary` `bluetooth` `book` `book-open` `box` `boxes` `braces` `briefcase` `brush` `bug` `building` `calculator` `calendar-check` `calendar-clock` `calendar-days` `calendar-minus` `calendar-plus` `camera` `chart-area` `chart-bar` `chart-column` `chart-line` `chart-no-axes-column` `chart-pie` `check-square` `chevrons-up-down` `circle` `circle-alert` `circle-check` `circle-dot` `circle-help` `circle-minus` `circle-pause` `circle-play` `circle-plus` `circle-x` `cloud-download` `cloud-off` `cloud-upload` `cog` `coins` `compass` `component` `contact` `corner-down-left` `corner-up-right` `cpu` `credit-card` `crop` `crosshair` `crown` `diamond` `eraser` `expand` `fast-forward` `file-archive` `file-audio` `file-check` `file-code` `file-image` `file-input` `file-json` `file-minus` `file-output` `file-plus` `file-search` `file-spreadsheet` `file-video` `file-x` `files` `film` `fingerprint` `flag` `flip-horizontal` `flip-vertical` `focus` `folder-check` `folder-minus` `folder-open` `folder-plus` `form-input` `forward` `gem` `gift` `git-branch` `git-commit` `git-merge` `git-pull-request` `grab` `graduation-cap` `grip-horizontal` `grip-vertical` `hammer` `hand` `hard-drive` `hash` `heading` `heading-1` `heading-2` `heading-3` `headphones` `highlighter` `history` `hourglass` `id-card` `inbox` `indent-decrease` `indent-increase` `infinity` `key-round` `laptop` `layers` `layout` `layout-dashboard` `layout-grid` `layout-list` `list-checks` `list-filter` `list-minus` `list-ordered` `list-plus` `list-tree` `lock-keyhole` `map` `map-pin` `maximize` `megaphone` `message-square` `message-square-plus` `mic` `mic-off` `minimize` `monitor` `mouse-pointer-click` `move` `music` `navigation` `newspaper` `notebook` `octagon-alert` `omega` `package-check` `package-x` `paintbrush` `palette` `panel-bottom` `panel-left` `panel-right` `panel-top` `pause` `pen-line` `pencil` `pencil-line` `percent` `pi` `pilcrow` `pin` `play` `plug` `pointer` `power` `printer` `qr-code` `quote` `radio` `receipt` `rectangle-horizontal` `rectangle-vertical` `regex` `repeat` `reply` `reply-all` `rewind` `rotate-ccw` `rotate-cw` `route` `rss` `ruler` `satellite` `scan` `scan-barcode` `scan-line` `scissors` `scroll` `shield-alert` `shield-off` `shopping-bag` `shopping-cart` `shrink` `sidebar` `sigma` `signal` `signpost` `skip-back` `skip-forward` `smartphone` `space` `sparkles` `spell-check` `split` `square` `store` `strikethrough` `subscript` `superscript` `tablet` `tags` `target` `test-tube` `text-cursor` `text-cursor-input` `thumbs-down` `thumbs-up` `ticket` `timer` `toggle-left` `toggle-right` `trending-down` `triangle-alert` `trophy` `truck` `usb` `user-check` `user-cog` `user-minus` `user-plus` `user-x` `users-round` `variable` `video` `volume-x` `wallet` `wand-sparkles` `wifi` `wifi-off` `wrench` `dollar-sign` `bar-chart-2` `arrow-down-circle` `gallery-horizontal` `image-off`

**States:** `:state(spin)` — `spin` is set: the icon turns.; `:state(mirror)` — `rtl="mirror"`: in a right-to-left context the icon is drawn flipped.

**Parts:** `[data-part="root"]` — The box the SVG fills, `--pdx-icon-size` square.

**Tokens:** `--pdx-icon-size`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Multiple Icon Sets** — PDX ships the Pragmatic outline set. Choose a set per icon with `set` or change the application default with `setDefaultIconSet` after registration. The Solid example below defines three icons locally. Themes can change stroke weight independently.

```html
<div class="multi-set-demo">
  <div class="set-example">
    <span class="pdx-txt-caption pdx-ink-muted">Default set (pragmatic)</span>
    <div class="set-row">
      <pdx-icon name="home" size="lg"></pdx-icon>
      <pdx-icon name="settings" size="lg"></pdx-icon>
      <pdx-icon name="user" size="lg"></pdx-icon>
    </div>
  </div>
  <div class="set-example">
    <span class="pdx-txt-caption pdx-ink-muted">set="solid", registered on this page</span>
    <div class="set-row">
      <pdx-icon name="home" set="solid" size="lg"></pdx-icon>
      <pdx-icon name="settings" set="solid" size="lg"></pdx-icon>
      <pdx-icon name="user" set="solid" size="lg"></pdx-icon>
    </div>
  </div>
  <div class="set-example">
    <label class="pdx-txt-caption">Icon preference
      <select class="pdx-input" ::value="preference">
        <option value="auto">Match theme</option>
        <option value="pragmatic">Outline</option>
        <option value="solid">Solid</option>
      </select>
    </label>
    <div class="set-row">
      <pdx-icon name="home" :set="chosen" label="Home" size="lg"></pdx-icon>
      <pdx-icon name="settings" :set="chosen" label="Settings" size="lg"></pdx-icon>
      <pdx-icon name="user" :set="chosen" label="Account" size="lg"></pdx-icon>
      <span>{{ chosen }}</span>
    </div>
    <p class="pdx-txt-small pdx-ink-muted">Auto uses Solid in Material. The other rows keep their own sets.</p>
  </div>
</div>
<pre><code>{{ markup }}</code></pre>
<h3 class="pdx-txt-heading">Bring your own Lucide subset</h3>
<p>Supply a map of trusted SVG strings from your app. This adapter registers only your chosen names. You can also register your own set using the resolver in this example’s source.</p>
<pre><code>{{ lucide }}</code></pre>
```

```js
import { currentTheme, registerIconSet } from '@pdxui/core';

let preference = $signal('auto');
const chosen = $derived(preference === 'auto' ? (currentTheme() === 'material' ? 'solid' : 'pragmatic') : preference);
const markup = $derived('<pdx-icon name="home" set="' + chosen + '" />');
const lucide = "import { registerLucideIcons } from '@pdxui/ui/icon/lucide-icons';\nimport { setDefaultIconSet } from '@pdxui/core';\nimport svgMap from './my-icons';\n\nregisterLucideIcons(svgMap);\nsetDefaultIconSet('lucide');";
const S = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"';
const solidIcons = {
  home: `<svg ${S}><path d="M12 3 2 11h3v10h5v-6h4v6h5V11h3z"/></svg>`,
  settings: `<svg ${S}><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.2 1.6 2 3.5 2.5-1a7.6 7.6 0 0 0 1.7 1L11 21h4l.4-2.9a7.6 7.6 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>`,
  user: `<svg ${S}><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg>`,
};
registerIconSet('solid', (name) => solidIcons[name] ?? '');
```

**Built-in Pragmatic Icons**

```html
<pdx-search-input class="icon-search" aria-label="Search the icons" :placeholder="'Search ' + iconCount + ' icons'"
  :value="query" @value-change="e => query = e.detail.value"></pdx-search-input>

@for (groups as g; track g.key) {
  <h3 class="pdx-txt-subheading icon-group" :data-group="g.key">{{ g.key }} <span class="pdx-ink-muted">{{ g.names.length }}</span></h3>
  <div class="icon-grid">
    @for (g.names as name; track name) {
      <button type="button" class="icon-cell" :data-icon="name" :title="name" :aria-label="'Show ' + name" @click="show(name)">
        <pdx-icon :name="name" size="lg"></pdx-icon>
        <span class="pdx-txt-caption icon-name">{{ name }}</span>
      </button>
    }
  </div>
}
@if (groups.length === 0) {
  <p class="pdx-txt-small pdx-ink-muted">No icon's name contains “{{ query }}”.</p>
}

<!-- One icon, explained: its sizes, and the snippets that use it. Closing returns focus to its cell. -->
<pdx-dialog ::open="detailOpen" :title="shown">
  <p class="pdx-txt-small pdx-ink-muted">The five sizes, on the surface and on the primary colour.</p>
  <div class="icon-sizes">
    @for (SIZES as s; track s) {
      <span class="icon-size"><pdx-icon :name="shown" :size="s"></pdx-icon><span class="pdx-txt-caption pdx-ink-muted">{{ s }}</span></span>
    }
  </div>
  <div class="icon-on-primary">
    @for (SIZES as s; track s) {
      <pdx-icon :name="shown" :size="s"></pdx-icon>
    }
  </div>
  <ul class="icon-snippets">
    @for (snippets as snip; track snip.what) {
      <li>
        <div class="icon-snippet-head">
          <span class="pdx-txt-small">{{ snip.what }}</span>
          <pdx-button size="sm" variant="ghost" :aria-label="'Copy ' + snip.what" @click="copy(snip.code)">Copy</pdx-button>
        </div>
        <pre class="icon-snippet"><code>{{ snip.code }}</code></pre>
        @if (snip.note) {
          <p class="pdx-txt-caption pdx-ink-muted">{{ snip.note }}</p>
        }
      </li>
    }
  </ul>
  <p class="pdx-txt-small pdx-ink-muted">A name written in a template is imported by the compiler, so the page ships that icon and no other. A name computed at runtime loads on demand, the first time it is drawn.</p>
</pdx-dialog>
<pdx-toast position="top-right"></pdx-toast>
```

```js
import { getPragmaticIconNames, PRAGMATIC_ICON_COUNT } from '@pdxui/ui/icon/pragmatic-icons';
import { toast } from '@pdxui/ui/toast';

const allNames = getPragmaticIconNames();
let iconCount = $signal(PRAGMATIC_ICON_COUNT);
let query = $signal('');

/**
 * The names grouped by their first word (`arrow-left` in "arrow"); the icon data has no categories.
 * A word only one name starts with goes in "other", at the end.
 */
function grouped(names) {
  const by = new Map();
  for (const n of names) {
    const key = n.split('-')[0];
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(n);
  }
  const out = [];
  const other = [];
  for (const [key, list] of by) {
    if (list.length > 1) out.push({ key, names: list });
    else other.push(...list);
  }
  out.sort((a, b) => a.key.localeCompare(b.key));
  if (other.length) out.push({ key: 'other', names: other.sort() });
  return out;
}

const groups = $derived(grouped(allNames.filter((n) => n.includes(query.trim().toLowerCase()))));

// ─── The icon's dialog ───────────────────────
/** pdx-icon's named sizes, smallest first: 12, 16, 20, 24 and 32px. */
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
let shown = $signal('');
let detailOpen = $signal(false);

/** Open the dialog on one icon. */
function show(name) {
  shown = name;
  detailOpen = true;
}

/** The ways to use the icon shown, each a snippet to copy. */
const snippets = $derived(shown ? [
  { what: 'The icon', code: `<pdx-icon name="${shown}"></pdx-icon>` },
  { what: 'Sized, with a meaning', code: `<pdx-icon name="${shown}" size="lg" label="…"></pdx-icon>`,
    note: 'Without label the icon is decorative: hidden from assistive technology. Give it one when it is the only thing that says what it means.' },
  { what: 'In a button', code: `<pdx-button><pdx-icon name="${shown}"></pdx-icon>Label</pdx-button>` },
  { what: 'Through a component\'s icon prop', code: `<pdx-empty-state icon="${shown}" title="Nothing here yet"></pdx-empty-state>`,
    note: 'Every icon prop takes a name: the compiler imports the icon as it does for pdx-icon.' },
] : []);

/** A snippet on the clipboard, and a toast that says so — or that the browser refused it. */
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Copied ${text}`);
  } catch {
    toast.warning(`The browser did not allow the copy: ${text}`);
  }
}
```

**Sizes** — 5 preset sizes. Optical size compensation adjusts stroke weight for smaller icons.

```html
<div class="size-row">
  <div class="size-demo">
    <pdx-icon name="settings" size="xs"></pdx-icon>
    <span class="pdx-txt-caption">xs · 12px</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="settings" size="sm"></pdx-icon>
    <span class="pdx-txt-caption">sm · 16px</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="settings" size="md"></pdx-icon>
    <span class="pdx-txt-caption">md · 20px</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="settings" size="lg"></pdx-icon>
    <span class="pdx-txt-caption">lg · 24px</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="settings" size="xl"></pdx-icon>
    <span class="pdx-txt-caption">xl · 32px</span>
  </div>
</div>
```

**Weight** — Override stroke weight. Thin (1px), light (1.5), regular (2), bold (2.5).

```html
<div class="size-row">
  <div class="size-demo">
    <pdx-icon name="heart" size="xl" weight="thin"></pdx-icon>
    <span class="pdx-txt-caption">thin</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="heart" size="xl" weight="light"></pdx-icon>
    <span class="pdx-txt-caption">light</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="heart" size="xl" weight="regular"></pdx-icon>
    <span class="pdx-txt-caption">regular</span>
  </div>
  <div class="size-demo">
    <pdx-icon name="heart" size="xl" weight="bold"></pdx-icon>
    <span class="pdx-txt-caption">bold</span>
  </div>
</div>
```

**Color Inheritance** — Icons use `currentColor` — wrap in an ink class or set color on parent.

```html
<div class="color-row">
  <span class="pdx-ink-primary"><pdx-icon name="check-circle" size="lg"></pdx-icon></span>
  <span class="pdx-ink-danger"><pdx-icon name="alert-circle" size="lg"></pdx-icon></span>
  <span class="pdx-ink-success"><pdx-icon name="shield-check" size="lg"></pdx-icon></span>
  <span class="pdx-ink-warning"><pdx-icon name="alert-triangle" size="lg"></pdx-icon></span>
  <span class="pdx-ink-info"><pdx-icon name="info" size="lg"></pdx-icon></span>
  <span class="pdx-ink-muted"><pdx-icon name="help-circle" size="lg"></pdx-icon></span>
</div>
```

**Accessibility** — Without `label`: decorative (`aria-hidden`). With `label`: semantic (`role="img"`).

```html
<div class="a11y-demo">
  <div class="a11y-row">
    <pdx-icon name="trash" size="lg"></pdx-icon>
    <code class="pdx-txt-caption">aria-hidden="true" (decorative)</code>
  </div>
  <div class="a11y-row">
    <pdx-icon name="trash" size="lg" label="Delete item"></pdx-icon>
    <code class="pdx-txt-caption">role="img" aria-label="Delete item"</code>
  </div>
</div>
```

**Inline SVG & URL** — Use `svg` for inline markup or `src` for a file the app serves. No icon set needed; both take the text colour and the size like any other icon. The markup is sanitised before it is drawn.

```html
<div class="demo-row">
  <span class="sample"><pdx-icon :svg="heart" size="xl" label="Heart, from inline markup"></pdx-icon><span class="pdx-txt-caption pdx-ink-muted">svg</span></span>
  <span class="sample"><pdx-icon src="/demo-images/icon-sparkle.svg" size="xl" label="Sparkle, from a URL"></pdx-icon><span class="pdx-txt-caption pdx-ink-muted">src</span></span>
  <span class="sample tinted"><pdx-icon src="/demo-images/icon-sparkle.svg" size="xl"></pdx-icon><span class="pdx-txt-caption pdx-ink-muted">src, in the primary ink</span></span>
</div>
```

```js
const heart = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
```

**Right-to-left** — An icon that points somewhere — back, forward, a reply — should point the other way in a right-to-left language. `rtl="mirror"` flips it when its context is right-to-left; an icon that is a picture of something (a clock, a search glass) keeps the default, `none`. Both boxes below hold the same two icons; the second box is `dir="rtl"`.

```html
<div class="rtl-demo">
  <div class="rtl-box" dir="ltr">
    <span class="pdx-txt-caption pdx-ink-muted">dir="ltr"</span>
    <span class="pair"><pdx-icon name="arrow-left" size="lg" rtl="mirror"></pdx-icon><code>mirror</code></span>
    <span class="pair"><pdx-icon name="arrow-left" size="lg"></pdx-icon><code>none</code></span>
  </div>
  <div class="rtl-box" dir="rtl">
    <span class="pdx-txt-caption pdx-ink-muted" dir="ltr">dir="rtl"</span>
    <span class="pair"><pdx-icon name="arrow-left" size="lg" rtl="mirror"></pdx-icon><code>mirror</code></span>
    <span class="pair"><pdx-icon name="arrow-left" size="lg"></pdx-icon><code>none</code></span>
  </div>
</div>
```

**Spin** — `spin` turns the icon, for a loading indicator made of an icon of the set. It stops when the reader asks for reduced motion. A label says what is loading; without one the icon is decoration.

```html
<div class="demo-row">
  <pdx-icon name="loader" size="lg" spin label="Loading"></pdx-icon>
  <pdx-icon name="refresh" size="lg" spin></pdx-icon>
  <span class="pdx-txt-small syncing"><pdx-icon name="refresh" size="sm" spin></pdx-icon> Syncing…</span>
</div>
```

**Composition** — Icons in realistic UI contexts.

```html
<div class="comp-demos">
  <div class="comp-row">
    <button class="pdx-primary"><pdx-icon name="plus" size="sm"></pdx-icon> New Project</button>
    <button class="pdx-secondary"><pdx-icon name="download" size="sm"></pdx-icon> Export</button>
    <button class="pdx-danger"><pdx-icon name="trash" size="sm"></pdx-icon> Delete</button>
    <button class="pdx-ghost" aria-label="Settings"><pdx-icon name="settings" size="sm"></pdx-icon></button>
  </div>

  <div class="comp-card">
    <div class="comp-card-row">
      <span class="pdx-ink-success"><pdx-icon name="check-circle" size="md"></pdx-icon></span>
      <div>
        <span class="pdx-txt-small">Deployment successful</span>
        <span class="pdx-txt-caption pdx-ink-muted">Production v2.4.1 · 2 min ago</span>
      </div>
    </div>
    <div class="comp-card-row">
      <span class="pdx-ink-warning"><pdx-icon name="alert-triangle" size="md"></pdx-icon></span>
      <div>
        <span class="pdx-txt-small">High memory usage</span>
        <span class="pdx-txt-caption pdx-ink-muted">Server node-3 · 89% used</span>
      </div>
    </div>
    <div class="comp-card-row">
      <span class="pdx-ink-danger"><pdx-icon name="x-circle" size="md"></pdx-icon></span>
      <div>
        <span class="pdx-txt-small">Build failed</span>
        <span class="pdx-txt-caption pdx-ink-muted">Branch feature/auth · 5 min ago</span>
      </div>
    </div>
  </div>
</div>
```

