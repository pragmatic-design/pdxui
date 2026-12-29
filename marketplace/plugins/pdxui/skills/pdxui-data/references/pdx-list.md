### `<pdx-list>`

Data-driven list with custom rows.

**Takes a DataSource:** bind one to `:source`, or place the component inside a [`<pdx-data-source>`](../../pdxui-data/references/pdx-data-source.md), which it injects.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `null` | The data items to render. |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | The data source to render from. |
| `idField` | `idfield` | string | `'id'` | Item field used as a unique key. |
| `dividers` | `dividers` | boolean | `false` | Shows dividers between items. |
| `clickable` | `clickable` | boolean | `false` | Whether items are clickable. |
| `bordered` | `bordered` | boolean | `true` | Adds a border. |
| `emptyTitle` | `emptytitle` | string | `''` | The empty state's title. Empty: the list.empty component string, «No items». |
| `emptyDescription` | `emptydescription` | string | `''` | Description shown when the list is empty. |
| `emptyIcon` | `emptyicon` | string | `'inbox'` | Icon shown in the empty state. |
| `ariaLabel` | `arialabel` | string | `''` | The list's accessible name, `aria-label` on the host, written on the `role="list"` element (#1053): the host has no role, so a name left on it alone names nothing. |
| `ariaLabelledby` | `arialabelledby` | string | `''` | The id of the element that names the list, `aria-labelledby` on the host, written the same way. |
| `virtual` | `virtual` | boolean | `false` | Renders only the rows in view, and pages a `source` as the end of the list comes into view (#1705). The list's element scrolls inside `--pdx-list-max-height` (24rem; `none` to fill a host given a height). |
| `itemHeight` | `itemheight` | number \| 'auto' | `'auto'` | The rows' height in px under `virtual`, or `auto` to measure them as they render. |
| `selection` | `selection` | 'none' \| 'single' \| 'multiple' | `'none'` | `single` or `multiple` makes the list a listbox whose options select (#1705): a click or Space selects, Shift extends a range from the last one chosen, Ctrl+A takes every one in `multiple`. |
| `selected` | — | unknown[] | `[]` | The ids (`id-field`) of the selected items. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `refresh()` | Reloads its data: the bound source, or the one a `<pdx-data-source>` around it provides. |

**Events:** `pdx-click` → `detail: { item: T; index: number; id: unknown }` — An item was activated, by a click or Enter/Space, in a `clickable` list: the item, its index, and its `id-field`.; `selected-change` → `detail: { value: unknown[] }` — Fired when the component writes `selected`. Does not bubble.

**Renders:** roles `list` · `listbox` · `listitem` · `option`

**Injects:** `DataSourceContext` (optional)

**Slot:** `item` — Renders one item: a snippet `item(item, index)`.; `empty` — Shown when the list has no items: a snippet `empty()`.; `error` — Shown in place of the error alert's message and Retry when the source's load failed: a snippet `error(err, retry)`, the error and the function that loads it again.

**States:** `:state(bordered)` — `bordered` is set (the default): the list is framed.; `:state(dividers)` — `dividers` is set: a rule between items.; `:state(loading)` — Its source is pending: the host is `aria-busy` too (A4).; `:state(empty)` — It has no items, is not loading, and its load did not fail.; `:state(error)` — Its source's load failed: the error alert says so, with Retry, and the empty state is not shown.; `:state(virtual)` — `virtual` is set: the list element scrolls, and renders the rows in view.

**Parts:** `[data-part="list"]` — The `role="list"` container of the items.; `[data-part="item"]` — An item's row, `role="listitem"`, or `role="option"` with `aria-selected` under a `selection`. A page of a larger source, or a `virtual` list, gives each its `aria-setsize` and `aria-posinset` (A3).; `[data-part="check"]` — The box drawn in each option of `selection="multiple"`, hidden from assistive technology: the option is the control.; `[data-part="empty"]` — The empty state.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, while the source's last load has failed.; `[data-part="overlay"]` — The loading overlay, drawn while the source loads.

**Tokens:** `--pdx-list-max-height` — The most a `virtual` list's element grows before it scrolls (default `24rem`; `none` to fill a host given a height).. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic (Static Array)** — Simple list from a static items array, each item drawn by the `item` snippet.

```html
<div class="demo-container">
  <pdx-list :items="basicItems" clickable dividers @pdx-click="onItemClick">
    @snippet item(item) {
      <div class="basic-row"><strong>{{ item.name }}</strong><span class="basic-role">{{ item.role }}</span></div>
    }
  </pdx-list>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="list-log">{{ listLog }}</div>
```

```js
const basicItems = [
  { id: 1, name: 'Alice Johnson', role: 'Frontend Developer' },
  { id: 2, name: 'Bob Smith', role: 'Backend Developer' },
  { id: 3, name: 'Carol White', role: 'Designer' },
  { id: 4, name: 'David Brown', role: 'Product Manager' },
  { id: 5, name: 'Eve Davis', role: 'DevOps Engineer' },
];

function onItemClick(evt) {
  listLog = 'Clicked: ' + evt.detail.item.name + ' (id: ' + evt.detail.id + ')';
}

let listLog = $signal('Click an item...');
```

**With DataSource + Loading** — Simulates a 1.5s fetch. Shows loading overlay, then data.

```html
<div class="demo-container">
  <pdx-list :source="fakeDS" clickable dividers id="ds-list">
    @snippet item(item) {
      <div class="ds-row">
        <pdx-icon name="user" size="16"></pdx-icon>
        <span>{{ item.name }}</span>
        <span class="ds-email">{{ item.email }}</span>
        <span class="ds-role">{{ item.role }}</span>
      </div>
    }
  </pdx-list>
</div>
<button class="pdx-outline" size="sm" style="margin-top: var(--pdx-space-sm)" @click="reloadDS">Reload</button>
```

```js
import { createDataSource, type DataResponse } from '@pdxui/core';

// Fake DataSource that simulates 1.5s fetch
const fakeUsers = [
  { id: 1, name: 'John Doe', email: 'john@example.com', role: 'Admin' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'Editor' },
  { id: 3, name: 'Mike Wilson', email: 'mike@example.com', role: 'Viewer' },
  { id: 4, name: 'Sara Lee', email: 'sara@example.com', role: 'Editor' },
  { id: 5, name: 'Tom Clark', email: 'tom@example.com', role: 'Admin' },
];

const fakeDS = createDataSource<(typeof fakeUsers)[number]>({
  transport: {
    read: () => new Promise<DataResponse<(typeof fakeUsers)[number]>>(function(resolve) {
      setTimeout(function() {
        resolve({ data: fakeUsers, total: fakeUsers.length });
      }, 1500);
    }),
  },
  pageSize: 0,
  autoLoad: true,
});

function reloadDS() {
  fakeDS.refresh();
}
```

**Empty State** — When items is empty, shows the empty state.

```html
<div class="demo-container">
  <pdx-list :items="emptyItems" empty-title="No users found" empty-description="Try adjusting your search or filters." empty-icon="search"></pdx-list>
</div>
```

```js
const emptyItems = [];
```

**Slot Template (Declarative)** — A snippet — declarative, no render function: `item(item, index)`, called by the list for each row.

```html
<div class="demo-container">
  <pdx-list :items="slotItems" clickable dividers @pdx-click="onSlotItemClick">
    @snippet item(item, index) {
      <div class="slot-user-row">
        <span class="slot-user-idx">{{ index + 1 }}.</span>
        <div class="slot-user-info">
          <strong>{{ item.name }}</strong>
          <span class="pdx-ink-muted">{{ item.email }}</span>
        </div>
        <pdx-chip size="sm">{{ item.dept }}</pdx-chip>
      </div>
    }
  </pdx-list>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="slot-log">{{ slotLog }}</div>
```

```js
const slotItems = [
  { id: 1, name: 'Alice Johnson', email: 'alice@acme.com', dept: 'Engineering' },
  { id: 2, name: 'Bob Smith', email: 'bob@acme.com', dept: 'Design' },
  { id: 3, name: 'Carol White', email: 'carol@acme.com', dept: 'Marketing' },
  { id: 4, name: 'David Brown', email: 'david@acme.com', dept: 'Engineering' },
  { id: 5, name: 'Eve Davis', email: 'eve@acme.com', dept: 'Design' },
];

function onSlotItemClick(evt) {
  slotLog = 'Clicked: ' + evt.detail.item.name + ' (index: ' + evt.detail.index + ')';
}

let slotLog = $signal('Click a slot item...');
```

**Custom Empty State** — Override the empty state with the `empty()` snippet.

```html
<div class="demo-container">
  <pdx-list :items="emptyItems">
    @snippet empty() {
      <div class="custom-empty">
        <pdx-icon name="search" size="32"></pdx-icon>
        <p>Nothing here yet — try adding some items!</p>
      </div>
    }
  </pdx-list>
</div>
```

```js
const emptyItems = [];
```

**Rich Item Template** — Avatar + name + role + badge layout.

```html
<div class="demo-container">
  <pdx-list :items="richItems" dividers>
    @snippet item(item) {
      <div class="rich-row">
        <div class="rich-avatar">{{ item.initials }}</div>
        <div class="rich-who">
          <div class="rich-name">{{ item.name }}</div>
          <div class="rich-role">{{ item.role }}</div>
        </div>
        <span class="rich-status"><span :class="'rich-dot rich-' + item.status.toLowerCase()"></span>{{ item.status }}</span>
      </div>
    }
  </pdx-list>
</div>
```

```js
const richItems = [
  { id: 1, name: 'Alice Johnson', role: 'Frontend', status: 'Active', initials: 'AJ' },
  { id: 2, name: 'Bob Smith', role: 'Backend', status: 'Active', initials: 'BS' },
  { id: 3, name: 'Carol White', role: 'Design', status: 'Away', initials: 'CW' },
  { id: 4, name: 'David Brown', role: 'PM', status: 'Offline', initials: 'DB' },
];
```

**DataSource + Pagination** — List and Pagination share the same DataSource. Page change reloads the list with loading overlay.

```html
<div class="demo-container">
  <pdx-list :source="pagedDS" dividers bordered id="paged-list">
    @snippet item(item) {
      <div class="paged-row">
        <span class="paged-id">#{{ item.id }}</span>
        <strong>{{ item.name }}</strong>
        <span class="paged-email">{{ item.email }}</span>
        <span class="paged-dept">{{ item.dept }}</span>
      </div>
    }
  </pdx-list>
</div>
<div style="display:flex;align-items:center;justify-content:space-between;max-width:600px;margin-top:var(--pdx-space-sm)">
  <span class="pdx-txt-small pdx-ink-muted" id="paged-info">{{ pagedInfo }}</span>
  <pdx-pagination :total="pagedTotal" :pageSize="5" :page="pagedPage" @page-change="onPageChange" id="paged-pagination"></pdx-pagination>
</div>
```

```js
import { createDataSource, type DataRequest, type DataResponse } from '@pdxui/core';

// Paged DataSource — 23 items, 5 per page, simulates server paging
type User = { id: number; name: string; email: string; dept: string };
const allUsers: User[] = [];
for (let _userIdx = 1; _userIdx <= 23; _userIdx++) {
  allUsers.push({ id: _userIdx, name: 'User ' + _userIdx, email: 'user' + _userIdx + '@example.com', dept: _userIdx % 3 === 0 ? 'Engineering' : _userIdx % 3 === 1 ? 'Design' : 'Marketing' });
}

function _fakePagedRead(params: DataRequest) {
  return new Promise<DataResponse<User>>(function(resolve) {
    const _off = ((params.page || 1) - 1) * (params.pageSize || 5);
    const _result = allUsers.slice(_off, _off + (params.pageSize || 5));
    setTimeout(function() { resolve({ data: _result, total: allUsers.length }); }, 800);
  });
}

const pagedDS = createDataSource<User>({
  transport: { read: _fakePagedRead },
  pageSize: 5,
  autoLoad: true,
});

let pagedTotal = $signal(23);
let pagedPage = $signal(1);

// Update info text when data loads
$effect(() => {
  const loading = pagedDS.isLoading();
  const total = pagedDS.total();
  const pageNum = pagedDS.page();
  const dataLen = pagedDS.data().length;
  pagedTotal = total;
  pagedPage = pageNum;
});

const pagedInfo = $derived(pagedDS.isLoading()
  ? 'Loading...'
  : 'Showing ' + pagedDS.data().length + ' of ' + pagedDS.total() + ' items (page ' + pagedDS.page() + ')');

function onPageChange(evt) {
  pagedDS.setPage(evt.detail.value);
}
```

**pdx-data-source Wrapper** — Zero wiring: `pdx-data-source` provides DataSource to both List and Pagination via context. No explicit `:source` needed.

```html
<pdx-data-source :data="people" :pageSize="2">
  <pdx-list dividers>
    @snippet item(person) { <strong>{{ personName(person) }}</strong> }
  </pdx-list>
  <pdx-pagination></pdx-pagination>
</pdx-data-source>
```

```js
const people = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Alan' }, { id: 3, name: 'Grace' }];
// An injected source has no local type argument on the list.
function personName(item: unknown) {
  return item && typeof item === 'object' && 'name' in item ? String(item.name) : 'Unknown';
}
```

**A comment thread** — A composition, not a component (#1022): `pdx-list` draws the comments, `pdx-avatar` and `pdx-relative-time` fill each one, and a form with `pdx-textarea` and `pdx-button` adds to it. Replies go one level deep. Ctrl+Enter (⌘+Enter) sends, Escape closes a reply.

```html
<div class="demo-container thread">
  <pdx-list :items="thread.comments" dividers data-test="comments">
    @snippet item(c) {
      <article class="comment" :aria-label="c.author + ', ' + c.text" data-test="comment">
        <pdx-avatar class="who" :name="c.author" size="sm" decorative></pdx-avatar>
        <div class="body">
          <p class="meta"><strong>{{ c.author }}</strong> <pdx-relative-time :datetime="c.at" class="pdx-ink-muted"></pdx-relative-time></p>
          <p class="text">{{ c.text }}</p>
          <div class="actions">
            <pdx-button variant="ghost" size="sm" @click="openReply(c, $event)" data-test="reply">Reply</pdx-button>
            @if (c.author === ME) {
              <pdx-button variant="ghost" size="sm" @click="remove(c.id)" data-test="delete">Delete</pdx-button>
            }
          </div>
          @if (c.replies.length > 0) {
            <ul class="replies" aria-label="Replies">
              @for (c.replies as r; track r.id) {
                <li>
                  <article class="comment reply" :aria-label="r.author + ', ' + r.text" data-test="reply-item">
                    <pdx-avatar class="who" :name="r.author" size="xs" decorative></pdx-avatar>
                    <div class="body">
                      <p class="meta"><strong>{{ r.author }}</strong> <pdx-relative-time :datetime="r.at" class="pdx-ink-muted"></pdx-relative-time></p>
                      <p class="text">{{ r.text }}</p>
                    </div>
                  </article>
                </li>
              }
            </ul>
          }
          @if (replyTo === c.id) {
            <form class="composer reply-composer" @submit.prevent="sendReply(c.id)" data-test="reply-form">
              <pdx-textarea ::value="replyDraft" :ariaLabel="'Reply to ' + c.author" rows="2" minRows="2" maxRows="6"
                @keydown="onReplyKey($event, c.id)"></pdx-textarea>
              <div class="composer-actions">
                <pdx-button variant="ghost" size="sm" @click="closeReply()">Cancel</pdx-button>
                <pdx-button type="submit" size="sm" :disabled="!replyDraft.trim()" data-test="send-reply">Reply</pdx-button>
              </div>
            </form>
          }
        </div>
      </article>
    }
    @snippet empty() {
      <p class="pdx-ink-muted none">No comments yet. Start the conversation below.</p>
    }
  </pdx-list>

  <form class="composer" @submit.prevent="send()" data-test="composer">
    <pdx-textarea :ref="composer" ::value="draft" arialabel="Add a comment" placeholder="Add a comment…" rows="2" minRows="2" maxRows="8"
      @keydown="onComposerKey($event)" data-test="composer-text"></pdx-textarea>
    <div class="composer-actions">
      <span class="pdx-txt-small pdx-ink-muted hint">Ctrl+Enter to send</span>
      <pdx-button type="submit" size="sm" :disabled="!draft.trim()" data-test="send">Comment</pdx-button>
    </div>
  </form>
  <p class="pdx-sr-only" role="status" data-test="announce">{{ announcement }}</p>
</div>
```

```js
/** The person signed in: their comments can be deleted. */
const ME = 'You';

/** An ISO time `minutes` ago, so the relative times read as a live thread. */
function ago(minutes) { return new Date(Date.now() - minutes * 60_000).toISOString(); }

let nextId = 100;

// A store, not a signal holding an array: a reply is pushed INTO its comment, which keeps its key. A
// list row reused for an unchanged key does not re-render for a replaced object; a store notifies
// the row's own reads instead (core `repeat()`: mutate the item reactively, or give it a new key).
const thread = $store({ comments: [
  { id: 1, author: 'Alice Johnson', at: ago(180), text: 'The export times out on accounts with more than ten thousand rows.', replies: [
    { id: 2, author: 'Bob Smith', at: ago(150), text: 'Reproduced on staging. It is the CSV writer, not the query.' },
  ] },
  { id: 3, author: ME, at: ago(25), text: 'I will page the writer and keep the request open while it streams.', replies: [] },
] });

let draft = $signal('');
let replyDraft = $signal('');
/** The comment a reply is being written to, or null. One reply form at a time. */
let replyTo = $signal(null);
let announcement = $signal('');
let root = $signal(null);
let composer = $signal(null);
/** The Reply button that opened the form: Escape and Cancel give it focus back. */
let replyOpener = null;

function send() {
  const text = draft.trim();
  if (!text) return;
  thread.comments.push({ id: nextId++, author: ME, at: new Date().toISOString(), text, replies: [] });
  draft = '';
  announcement = 'Comment added.';
}

function onComposerKey(e) {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
}

function openReply(c, e) {
  // The native button inside pdx-button, which is what takes focus — not the host.
  replyOpener = e.target.closest('button');
  replyDraft = '';
  replyTo = c.id;
  // The form renders on this change: its field takes focus once it is in the page.
  requestAnimationFrame(() => {
    const field = root && root.querySelector('[data-test="reply-form"] pdx-textarea');
    if (field) field.focus();
  });
}

function closeReply() {
  replyTo = null;
  if (replyOpener) replyOpener.focus();
}

function sendReply(id) {
  const text = replyDraft.trim();
  if (!text) return;
  const parent = thread.comments.find((c) => c.id === id);
  if (parent) parent.replies.push({ id: nextId++, author: ME, at: new Date().toISOString(), text });
  replyDraft = '';
  announcement = 'Reply added.';
  closeReply();
}

function onReplyKey(e, id) {
  if (e.key === 'Escape') { e.preventDefault(); closeReply(); }
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendReply(id); }
}

function remove(id) {
  const at = thread.comments.findIndex((c) => c.id === id);
  if (at >= 0) thread.comments.splice(at, 1);
  if (replyTo === id) replyTo = null;
  announcement = 'Comment deleted.';
  // The deleted comment held the focus: it goes to the composer, not to the top of the page.
  if (composer) composer.focus();
}
```

**Selection** — `selection="multiple"` makes the list a listbox: a click or Space toggles an option, Shift+click or Shift+Space takes the range from the last one chosen, Ctrl+A takes them all. `selected` holds the ids. `single` keeps one.

```html
<div class="demo-row">
  <pdx-list :items="people" selection="multiple" ::selected="chosen" aria-label="Team members" dividers>
    @snippet item(item) {
      <div class="person-row">{{ item.name }}<span class="person-role">{{ item.role }}</span></div>
    }
  </pdx-list>
  <pdx-list :items="people" selection="single" ::selected="lead" aria-label="Team lead" dividers>
    @snippet item(item) {
      <div class="person-row">{{ item.name }}<span class="person-role">{{ item.role }}</span></div>
    }
  </pdx-list>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="list-selection-log">Selected: {{ chosen.join(', ') || 'none' }} · Lead: {{ lead.join(', ') || 'none' }}</div>
```

```js
const people = [
  { id: 'ada', name: 'Ada Lovelace', role: 'Analyst' },
  { id: 'alan', name: 'Alan Turing', role: 'Researcher' },
  { id: 'grace', name: 'Grace Hopper', role: 'Engineer' },
  { id: 'edsger', name: 'Edsger Dijkstra', role: 'Architect' },
  { id: 'barbara', name: 'Barbara Liskov', role: 'Engineer' },
];

let chosen = $signal(['alan']);
let lead = $signal([]);
```

**Virtual rows** — 5,000 contacts with `virtual`: only the rows in view are in the page, and each still says its place in the whole set. The list scrolls inside `--pdx-list-max-height` (24rem).

```html
<div class="demo-container">
  <pdx-list :items="contacts" virtual item-height="48" selection="multiple" ::selected="picked" aria-label="Contacts" dividers>
    @snippet item(item) {
      <div class="contact-row"><strong>{{ item.name }}</strong><span class="contact-mail">{{ item.email }}</span></div>
    }
  </pdx-list>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="list-virtual-log">{{ picked.length }} of {{ contacts.length }} selected</div>
```

```js
const first = ['Ada', 'Alan', 'Grace', 'Edsger', 'Barbara', 'Ken', 'Margaret', 'Linus', 'Frances', 'Donald'];
const last = ['Lovelace', 'Turing', 'Hopper', 'Dijkstra', 'Liskov', 'Thompson', 'Hamilton', 'Torvalds', 'Allen', 'Knuth'];
const contacts = Array.from({ length: 5000 }, (_, i) => {
  const name = first[i % 10] + ' ' + last[Math.floor(i / 10) % 10] + ' ' + (i + 1);
  return { id: i + 1, name, email: name.toLowerCase().replace(/ /g, '.') + '@example.com' };
});

let picked = $signal([]);
```

