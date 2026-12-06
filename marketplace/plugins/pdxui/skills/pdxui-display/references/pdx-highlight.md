### `<pdx-highlight>`

Mark the matches of a query in a text, case- and accent-insensitive.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `text` | `text` | string | `''` | The text to show. |
| `query` | `query` | string \| string[] | `''` | What to mark: one term, or several. |
| `matchAll` | `matchall` | boolean | `true` | Mark every occurrence; false marks the first only. |
| `ignoreCase` | `ignorecase` | boolean | `true` | Ignore case; accents are ignored either way. |
| `locale` | `locale` | string | `''` | The locale whose collation folds the letters; empty is the app's, then the page's `lang`, then the browser's. |

**Parts:** `[data-part="root"]` — The text.; `[data-part="mark"]` — One matched part, a `<mark>`.

**Tokens:** `--pdx-highlight-mark-bg`; `--pdx-highlight-mark-text`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Search results** — Type to mark the query in each result. Case and accents fold by the locale's collation: «cafe» marks «Café» and «CAFÉ». Several words, separated by spaces, are each marked.

```html
<div class="demo-stack">
  <input class="pdx-input search" type="search" placeholder="Search…" aria-label="Search the places" ::value="query" />
  <ul class="results">
    @for (places as place; track place) {
      <li><pdx-highlight :text="place" :query="terms"></pdx-highlight></li>
    }
  </ul>
</div>
```

```js
const places = [
  'Café de Flore, Paris',
  'CAFÉ CENTRAL, Vienna',
  'Caffè Florian, Venice',
  'The Crème de la Crème bakery',
  'Cafeteria of the Museo del Prado',
];
let query = $signal('cafe creme');
const terms = $derived(query.split(/\s+/).filter((t) => t.length > 0));
```

**First match, and case** — `match-all="false"` marks the first occurrence only; `ignore-case="false"` keeps case apart, and still folds accents.

```html
<div class="demo-stack">
  <p class="pdx-txt-small">Every match: <pdx-highlight text="Milan, Milano and the Milanese" query="milan"></pdx-highlight></p>
  <p class="pdx-txt-small">First only: <pdx-highlight text="Milan, Milano and the Milanese" query="milan" match-all="false"></pdx-highlight></p>
  <p class="pdx-txt-small">Case kept: <pdx-highlight text="Rome, rome and ROME" query="rome" ignore-case="false"></pdx-highlight></p>
</div>
```

