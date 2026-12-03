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

**Basic (100 items, 10 per page)** — Scroll down inside the container to load more. Uses DataSource with `loadMore()`.

```html
<div class="demo-container scroll-box" id="basic-scroll-box">
  <pdx-infinite-scroll :source="scrollDS" :threshold="200" id="basic-inf-scroll">
    <div id="basic-items" :ref="basicItems"></div>
  </pdx-infinite-scroll>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="basic-log">{{ basicLog }}</div>
```

```js
import { createDataSource, type DataResponse } from '@pdxui/core';

// --- Basic demo: 100 items, 10 per page ---
type Item = { id: number; title: string; description: string };
const allItems: Item[] = [];
for (let _idx = 1; _idx <= 100; _idx++) {
    allItems.push({ id: _idx, title: 'Item ' + _idx, description: 'Description for item ' + _idx });
}

const scrollDS = createDataSource<Item>({
    transport: {
        read: function(params) {
            return new Promise<DataResponse<Item>>(function(resolve) {
                const _off = ((params.page || 1) - 1) * (params.pageSize || 10);
                const _result = allItems.slice(_off, _off + (params.pageSize || 10));
                setTimeout(function() { resolve({ data: _result, total: allItems.length }); }, 500);
            });
        },
    },
    pageSize: 10,
    autoLoad: true,
});

let basicItems = $signal(null);
let basicLog = $signal('Loaded items: 0');

// Render items into containers when data changes
$effect(() => {
    const _data = scrollDS.data();
    const _container = basicItems;
    if (_container && _data) {
        _container.innerHTML = '';
        for (let _ri = 0; _ri < _data.length; _ri++) {
            const _item = _data[_ri];
            const _div = document.createElement('div');
            _div.className = 'scroll-item';
            _div.innerHTML = '<strong>' + _item.title + '</strong><span class="pdx-ink-muted" style="font-size:var(--pdx-text-xs)">' + _item.description + '</span>';
            _container.appendChild(_div);
        }
        basicLog = 'Loaded items: ' + _data.length + ' of ' + scrollDS.total();
    }
});
```

**With End Message (20 items total)** — Only 20 items. After 2 pages, shows "No more data".

```html
<div class="demo-container scroll-box" id="end-scroll-box">
  <pdx-infinite-scroll :source="endDS" :threshold="100" end-message="All items loaded!" show-end-message id="end-inf-scroll">
    <div id="end-items" :ref="endItems"></div>
  </pdx-infinite-scroll>
</div>
```

```js
import { createDataSource, type DataResponse } from '@pdxui/core';

type Item = { id: number; title: string };

// --- End message demo: 20 items ---
const endAllItems: Item[] = [];
for (let _eidx = 1; _eidx <= 20; _eidx++) {
    endAllItems.push({ id: _eidx, title: 'Short Item ' + _eidx });
}

const endDS = createDataSource<Item>({
    transport: {
        read: function(params) {
            return new Promise<DataResponse<Item>>(function(resolve) {
                const _off = ((params.page || 1) - 1) * (params.pageSize || 10);
                const _result = endAllItems.slice(_off, _off + (params.pageSize || 10));
                setTimeout(function() { resolve({ data: _result, total: endAllItems.length }); }, 400);
            });
        },
    },
    pageSize: 10,
    autoLoad: true,
});

let endItems = $signal(null);

$effect(() => {
    const _data = endDS.data();
    const _container = endItems;
    if (_container && _data) {
        _container.innerHTML = '';
        for (let _ri = 0; _ri < _data.length; _ri++) {
            const _item = _data[_ri];
            const _div = document.createElement('div');
            _div.className = 'scroll-item';
            _div.textContent = _item.title;
            _container.appendChild(_div);
        }
    }
});
```

**Manual Trigger (Disabled auto-scroll)** — Auto-scroll disabled. "Load More" button inside the list at the bottom.

```html
<div class="demo-container scroll-box" id="manual-scroll-box">
  <div id="manual-items" :ref="manualItems"></div>
  <div class="load-more-wrap" id="manual-load-more" :ref="manualLoadMore">
    <button class="pdx-outline" size="sm" @click="onManualLoad">Load More</button>
  </div>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="manual-log">{{ manualLog }}</div>
```

```js
import { createDataSource, type DataResponse } from '@pdxui/core';

// --- Manual demo: 50 items ---
type Item = { id: number; title: string };
const manualAllItems: Item[] = [];
for (let _midx = 1; _midx <= 50; _midx++) {
    manualAllItems.push({ id: _midx, title: 'Manual Item ' + _midx });
}

const manualDS = createDataSource<Item>({
    transport: {
        read: function(params) {
            return new Promise<DataResponse<Item>>(function(resolve) {
                const _off = ((params.page || 1) - 1) * (params.pageSize || 10);
                const _result = manualAllItems.slice(_off, _off + (params.pageSize || 10));
                setTimeout(function() { resolve({ data: _result, total: manualAllItems.length }); }, 300);
            });
        },
    },
    pageSize: 10,
    autoLoad: true,
});

let manualItems = $signal(null);
let manualLoadMore = $signal(null);
let manualLog = $signal('Click "Load More" to fetch...');

function onManualLoad() {
    manualDS.loadMore();
    manualLog = 'Loading more...';
    // Hide button when no more data after load
    setTimeout(function() {
        if (manualLoadMore && !manualDS.hasMore()) manualLoadMore.style.display = 'none';
    }, 500);
}

$effect(() => {
    const _data = manualDS.data();
    const _container = manualItems;
    if (_container && _data) {
        _container.innerHTML = '';
        for (let _ri = 0; _ri < _data.length; _ri++) {
            const _item = _data[_ri];
            const _div = document.createElement('div');
            _div.className = 'scroll-item';
            _div.textContent = _item.title;
            _container.appendChild(_div);
        }
        manualLog = 'Showing ' + _data.length + ' of ' + manualDS.total() + ' items';
    }
});
```

