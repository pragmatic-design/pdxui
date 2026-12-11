### `<pdx-flag>`

A country's or region's flag, 4:3, drawn as an image from its own SVG: a page loads the flags it
shows, one small module each, not the set. Named by the region in the page's language, or hidden
from assistive technology when `decorative` (the name is said beside it). A region it has no flag
for draws nothing. The drawings are flag-icons' (MIT), taken by `scripts/gen-flags.mjs`.

⚠️ **An app with a Content-Security-Policy allows `blob:` images, or every flag is an empty box.**
Each flag is drawn from a `blob:` URL the component makes (the URL sanitiser admits no SVG data URL),
so `img-src` needs `blob:` beside `'self'`: `img-src 'self' data: blob:`. Without it the browser
refuses the image, the element keeps its size and shows nothing, and only the console says why
(a `securitypolicyviolation` on `img-src`). `pdx-image` needs the same for a picked file's preview.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `region` | `region` | string | `''` | The region, a two-letter subtag in either case: `IT`, `br`, `EU`. |
| `size` | `size` | string | `'md'` | The height: xs (12), sm (16), md (20), lg (24), xl (32), or a number of pixels. |
| `decorative` | `decorative` | boolean | `false` | Said beside it already: no name, and hidden from assistive technology. |
| `label` | `label` | string | `''` | Its name instead of the region's. |
| `locale` | `locale` | string | `''` | The language of the region's name. Empty: the page's (`lang`), then the browser's. |

**Parts:** `[data-part="root"]` — The image of the flag, `--pdx-flag-size` tall and about four thirds of it wide, to a whole number of device pixels three stripes share.

**Tokens:** `--pdx-flag-ring`; `--pdx-flag-size`; `--pdx-flag-width`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Regions** — Each flag is named by its region, in the page's language.

```html
<div class="demo-row">
  <pdx-flag region="IT"></pdx-flag>
  <pdx-flag region="DE"></pdx-flag>
  <pdx-flag region="FR"></pdx-flag>
  <pdx-flag region="ES"></pdx-flag>
  <pdx-flag region="GB"></pdx-flag>
  <pdx-flag region="US"></pdx-flag>
  <pdx-flag region="BR"></pdx-flag>
  <pdx-flag region="JP"></pdx-flag>
  <pdx-flag region="EU"></pdx-flag>
</div>
```

**Sizes** — The size is the height, as for an icon; the width is four thirds of it, rounded so that three vertical stripes are whole and equal on the screen (Italy's, France's).

```html
<div class="demo-row">
  <pdx-flag region="IT" size="xs"></pdx-flag>
  <pdx-flag region="IT" size="sm"></pdx-flag>
  <pdx-flag region="IT" size="md"></pdx-flag>
  <pdx-flag region="IT" size="lg"></pdx-flag>
  <pdx-flag region="IT" size="xl"></pdx-flag>
  <pdx-flag region="IT" size="48"></pdx-flag>
</div>
```

**Beside a name** — When the name is written next to it, the flag is `decorative`: a screen reader reads the name once.

```html
<div class="demo-stack">
  <span class="lang"><pdx-flag region="IT" decorative></pdx-flag> Italiano</span>
  <span class="lang"><pdx-flag region="DE" decorative></pdx-flag> Deutsch</span>
  <span class="lang"><pdx-flag region="BR" decorative></pdx-flag> Português (Brasil)</span>
</div>
```

**Every flag** — Every region `pdx-flag` draws, with the code to write and its name in the page's language. The list is the component's own, so a flag added to it appears here.

```html
<pdx-input class="flag-search" aria-label="Find a flag" placeholder="A code or a name" ::value="query"></pdx-input>
<p class="pdx-txt-small pdx-ink-muted" data-test="flag-count">{{ shown().length }} of {{ regions.length }}</p>
@defer (viewport) {
  <ul class="flag-grid" data-test="every-flag">
    @for (shown() as r; track r.code) {
      <li class="flag-cell">
        <pdx-flag :region="r.code" size="lg" decorative></pdx-flag>
        <code>{{ r.code.toUpperCase() }}</code>
        <span class="pdx-txt-small pdx-ink-muted">{{ r.name }}</span>
      </li>
    }
  </ul>
} @placeholder {
  <p class="pdx-txt-small pdx-ink-muted">The flags load when this section is in view.</p>
}
```

```js
import { flagRegions } from '@pdxui/ui/flag/flag-regions';

let query = $signal('');

// The page's language, else the browser's: the names the flags themselves are given.
// On the server (a page generated with `pdx build --ssg`) there is no page to ask: English, the
// language the pages are written in.
const lang = typeof window === 'undefined' ? 'en' : document.documentElement.lang || navigator.language;
const names = new Intl.DisplayNames([lang], { type: 'region' });
const regions = flagRegions().map((code) => ({ code, name: names.of(code.toUpperCase()) ?? code.toUpperCase() }));

function shown() {
  const q = query.trim().toLowerCase();
  return q ? regions.filter((r) => r.code.includes(q) || r.name.toLowerCase().includes(q)) : regions;
}
```

