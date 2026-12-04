### `<pdx-pagination>`

Page through long results.

**Takes a DataSource:** bind one to `:source`, or place the component inside a [`<pdx-data-source>`](../../pdxui-data/references/pdx-data-source.md), which it injects.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | Record<string, unknown> \| null | `null` | DataSource instance — auto-binds total, page, pageSize |
| `total` | `total` | number | `-1` | Total number of items (overrides DataSource) |
| `showEdges` | `showedges` | boolean | `true` | Show first/last buttons. Ignored when `layout` is set: the layout names what is drawn. |
| `showPageSize` | `showpagesize` | boolean | `false` | Show page size selector. Ignored when `layout` is set: the layout names what is drawn. |
| `pageSizes` | — | unknown[] | `[10, 20, 50, 100]` | Page size options |
| `simple` | `simple` | boolean | `false` | Simple mode (prev/next only, no page numbers). Ignored when `layout` is set: the layout names what is drawn. |
| `showTotal` | `showtotal` | boolean | `false` | Show total info text. Ignored when `layout` is set: the layout names what is drawn. |
| `layout` | `layout` | string | `''` | Which parts to draw, in what order: `total` (or `range`, the same «1–10 of 47» text), `first`, `prev`, `pages`, `next`, `last`, `position` («3 / 10») and `size`, separated by spaces. One `\|` splits a start group from an end group, pushed to the nav's two ends: `layout="size \| prev pages next"`. A part the layout does not name is not drawn, and an unknown name draws nothing (a dev warning says so). Unset, the boolean props above decide, as before. |
| `page` | `page` | number | `-1` | Current page 1-based (overrides DataSource) |
| `pageSize` | `pagesize` | number | `-1` | Items per page (overrides DataSource) |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `goTo(p)` | Go to a page, clamped to 1..total. Writes `page`, and moves the bound DataSource with it. |
| `next()` | Advances to the next item. |
| `prev()` | Goes to the previous item. |
| `first()` | The first page, through the same path as `goTo`. |
| `last()` | The last page, through the same path as `goTo`. |

**Events:** `page-change` → `detail: { value: number }` — Fired when the component writes `page`. Does not bubble.; `page-size-change` → `detail: { value: number }` — Fired when the component writes `pageSize`. Does not bubble.

**Renders:** roles `navigation`

**Injects:** `DataSourceContext` (optional)

**Slot:** `item` — Renders one page button, as a snippet `item(page, active)`: named apart from the `page` prop.

**Parts:** `[data-part="nav"]` — The `role="navigation"` element that holds the controls (`.pdx-pagination`).; `[data-part="page"]` — A page button; the current one is `aria-current="page"`.; `[data-part="first"]` — The button to the first page.; `[data-part="prev"]` — The button to the previous page.; `[data-part="next"]` — The button to the next page.; `[data-part="last"]` — The button to the last page.; `[data-part="ellipsis"]` — The gap drawn for the pages left out of a long range.; `[data-part="range"]` — The "1–10 of 47" text, with `show-total`.; `[data-part="position"]` — The "3 / 10" text of `simple`.; `[data-part="size"]` — The rows-per-page select, with `show-page-size`.; `[data-part="start"]` — With `layout`, the group of the parts before its `\|` (all of them, without one).; `[data-part="end"]` — With a `\|` in `layout`, the group of the parts after it, pushed to the nav's far end.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — 10 pages. Click page numbers or arrows to navigate: `::page` follows them.

```html
<div class="demo-row">
  <pdx-pagination :total="100" :pageSize="10" ::page="current"></pdx-pagination>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="page-event-log">page {{ current }}</div>
```

```js
let current = $signal(1);
```

**Many Pages (50)** — Ellipsis appears for large ranges. Current page surrounded by neighbors.

```html
<div class="demo-row">
  <pdx-pagination :total="500" :pageSize="10" :page="25"></pdx-pagination>
</div>
```

**At Start & End**

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Page 1 (prev disabled):</span>
    <pdx-pagination :total="200" :pageSize="10" :page="1"></pdx-pagination>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Last page (next disabled):</span>
    <pdx-pagination :total="200" :pageSize="10" :page="20"></pdx-pagination>
  </div>
</div>
```

**Simple Mode** — Prev/Next only with page indicator. No numbered buttons.

```html
<div class="demo-row">
  <pdx-pagination :total="100" :pageSize="10" :page="3" simple></pdx-pagination>
</div>
```

**With Total Info** — Shows "X–Y of Z" before the page buttons.

```html
<div class="demo-row">
  <pdx-pagination :total="247" :pageSize="20" :page="2" showtotal></pdx-pagination>
</div>
```

**Without First/Last Buttons**

```html
<div class="demo-row">
  <pdx-pagination :total="100" :pageSize="10" :page="5" :showEdges="false"></pdx-pagination>
</div>
```

**Few Pages (3)** — No ellipsis when all pages fit.

```html
<div class="demo-row">
  <pdx-pagination :total="30" :pageSize="10" :page="2"></pdx-pagination>
</div>
```

**Layout** — `layout` names the parts to draw, in order: `total`, `first`, `prev`, `pages`, `next`, `last`, `position` and `size`. One `|` splits them into a group at the start and a group at the end. A part the layout does not name is not drawn; without `layout`, the boolean props decide.

```html
<div class="demo-stack">
  <div class="demo-box">
    <pdx-pagination :total="247" :pageSize="20" :page="2" layout="total size | prev pages next"></pdx-pagination>
  </div>
  <div class="demo-box">
    <pdx-pagination :total="247" :pageSize="20" :page="2" layout="first prev position next last | size"></pdx-pagination>
  </div>
</div>
```

**Snippets**

```html
<div class="options-table">
  <table>
    <thead><tr><th>Snippet</th><th>Arguments</th><th>Description</th></tr></thead>
    <tbody>
      <tr><td><code>item</code></td><td><code>(page, active)</code></td><td>Custom page button content; named apart from the <code>page</code> prop</td></tr>
    </tbody>
  </table>
</div>
```

