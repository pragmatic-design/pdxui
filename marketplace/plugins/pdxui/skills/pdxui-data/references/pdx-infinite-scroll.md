### `<pdx-infinite-scroll>`

Load more as you scroll.

**Takes a DataSource:** bind one to `:source`, or place the component inside a [`<pdx-data-source>`](../../pdxui-data/references/pdx-data-source.md), which it injects.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | Record<string, unknown> \| null | `null` | DataSource instance for auto-paging |
| `threshold` | `threshold` | number | `200` | Pixels from bottom to trigger load |
| `disabled` | `disabled` | boolean | `false` | Disable loading more |
| `loading` | `loading` | boolean | `false` | External loading state override |
| `endMessage` | `endmessage` | string | `''` | Message when all data loaded. Empty: the infinite-scroll.end component string, «No more data». |
| `loadingMessage` | `loadingmessage` | string | `''` | Loading indicator text. Empty: the infinite-scroll.loading component string, «Loading...». |
| `showEndMessage` | `showendmessage` | boolean | `true` | Show end message when all data loaded |

**Events:** `pdx-load-more` → `detail: {}` — The sentinel came into view and more can be loaded: after the source's own `loadMore()`, if it has one.

**Renders:** roles `status`

**Injects:** `DataSourceContext` (optional)

**States:** `:state(loading)` — The source is pending, or `loading` is set: the host is `aria-busy` too (A4).; `:state(ended)` — The source has nothing more to load.; `:state(disabled)` — `disabled` is set: nothing more is loaded.

**Parts:** `[data-part="sentinel"]` — The invisible line whose coming into view loads more.; `[data-part="loading"]` — The «loading» status, with its spinner; it says something only while loading.; `[data-part="end"]` — The «no more data» status; it says something only at the end of the source.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Load on scroll** — Scroll through 100 articles. The next ten load when the end is within 200 pixels.

```html
<div class="scroll-box" id="basic-scroll-box" tabindex="0" role="region" aria-label="Load on scroll">
  <div id="basic-items">
    @for (articles.data() as article; track article.id) {
      <div class="scroll-item">{{ article.title }}</div>
    }
  </div>
  <pdx-infinite-scroll :source="articles" threshold="200"></pdx-infinite-scroll>
</div>
<output class="event-log pdx-txt-small" id="basic-log">Showing {{ articles.data().length }} of {{ articles.total() }} articles</output>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const articles = createDataSource<{ id: number; title: string }>({
  pageSize: 10,
  transport: {
    async read({ page = 1, pageSize = 10 }) {
      const total = 100;
      const start = (page - 1) * pageSize;
      const data = Array.from({ length: Math.min(pageSize, total - start) }, (_, index) => {
        const id = start + index + 1;
        return { id, title: 'Field notes · Issue ' + id };
      });
      return { data, total };
    },
  },
});
onDestroy(() => articles.dispose());
```

**End of the feed** — Reach the last article to see a custom completion message.

```html
<div class="scroll-box" id="end-scroll-box" tabindex="0" role="region" aria-label="End of the feed">
  <div id="end-items">
    @for (articles.data() as article; track article.id) {
      <div class="scroll-item">{{ article.title }}</div>
    }
  </div>
  <pdx-infinite-scroll :source="articles" threshold="100" show-end-message end-message="All items loaded!"></pdx-infinite-scroll>
</div>
<output class="event-log pdx-txt-small" id="end-log">Showing {{ articles.data().length }} of {{ articles.total() }} articles</output>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const articles = createDataSource<{ id: number; title: string }>({
  pageSize: 10,
  transport: {
    async read({ page = 1, pageSize = 10 }) {
      const total = 20;
      const start = (page - 1) * pageSize;
      const data = Array.from({ length: Math.min(pageSize, total - start) }, (_, index) => {
        const id = start + index + 1;
        return { id, title: 'Field notes · Issue ' + id };
      });
      return { data, total };
    },
  },
});
onDestroy(() => articles.dispose());
```

**Load on demand** — Let readers decide when to fetch another page. Each request appends ten articles.

```html
<div class="scroll-box" id="manual-scroll-box" tabindex="0" role="region" aria-label="Load on demand">
  <div id="manual-items">
    @for (articles.data() as article; track article.id) {
      <div class="scroll-item">{{ article.title }}</div>
    }
  </div>
  @if (articles.hasMore()) {
    <button type="button" class="pdx-outline" :disabled="articles.isLoading()" @click="articles.loadMore()">Load More</button>
  }
</div>
<output class="event-log pdx-txt-small" id="manual-log">Showing {{ articles.data().length }} of {{ articles.total() }} articles</output>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const articles = createDataSource<{ id: number; title: string }>({
  pageSize: 10,
  transport: {
    async read({ page = 1, pageSize = 10 }) {
      const total = 50;
      const start = (page - 1) * pageSize;
      const data = Array.from({ length: Math.min(pageSize, total - start) }, (_, index) => {
        const id = start + index + 1;
        return { id, title: 'Field notes · Issue ' + id };
      });
      return { data, total };
    },
  },
});
onDestroy(() => articles.dispose());
```

