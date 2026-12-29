### `<pdx-notification-center>`

An inbox behind a bell: unread count, read and unread, grouped by day, over a provider.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `provider` | — | NotificationProvider \| null | `null` | Where the notifications come from: `list`, `markRead`, `markAllRead`, and `remove` and `subscribe` if it has them. |
| `toast` | `toast` | boolean | `false` | An arrival also shows a toast, in the page's `<pdx-toast>`. |
| `max` | `max` | number | `99` | The badge's largest number; past it, `{max}+`. |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `markAllRead()` | Mark every notification read, as the panel's button does. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-notification-arrive` → `detail: { item: NotificationItem }` — A notification arrived from the provider's `subscribe`.; `pdx-notification-click` → `detail: { item: NotificationItem }` — A notification was clicked: marked read, and followed to its `href` if it has one.

**Renders:** roles `article` · `feed` · `group` · `status`

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="bell"]` — The element reached as `[data-part="bell"]`.; `[data-part="badge"]` — The element reached as `[data-part="badge"]`.; `[data-part="live"]` — The element reached as `[data-part="live"]`.; `[data-part="popover"]` — The element reached as `[data-part="popover"]`.; `[data-part="drawer"]` — The element reached as `[data-part="drawer"]`.; `[data-part="panel"]` — The element reached as `[data-part="panel"]`.; `[data-part="head"]` — The element reached as `[data-part="head"]`.; `[data-part="heading"]` — The element reached as `[data-part="heading"]`.; `[data-part="markAll"]` — The element reached as `[data-part="markAll"]`.; `[data-part="filters"]` — The element reached as `[data-part="filters"]`.; `[data-part="filterAll"]` — The element reached as `[data-part="filterAll"]`.; `[data-part="filterUnread"]` — The element reached as `[data-part="filterUnread"]`.; `[data-part="feed"]` — The element reached as `[data-part="feed"]`.; `[data-part="day"]` — The element reached as `[data-part="day"]`.; `[data-part="notification"]` — The element reached as `[data-part="notification"]`.; `[data-part="itemAction"]` — The element reached as `[data-part="itemAction"]`.; `[data-part="itemIcon"]` — The element reached as `[data-part="itemIcon"]`.; `[data-part="itemTitle"]` — The element reached as `[data-part="itemTitle"]`.; `[data-part="itemBody"]` — The element reached as `[data-part="itemBody"]`.; `[data-part="itemTime"]` — The element reached as `[data-part="itemTime"]`.; `[data-part="itemRemove"]` — The element reached as `[data-part="itemRemove"]`.; `[data-part="empty"]` — The element reached as `[data-part="empty"]`.; `[data-part="loading"]` — The element reached as `[data-part="loading"]`.

**Shapes:** `MemoryNotificationOptions { items?: NotificationItem[]; pageSize?: number }` · `MemoryNotificationProvider { items: readonly NotificationItem[] }` · `NotificationItem { id: string; title: string; body?: string; time: string | number | Date; read: boolean; href?: string; icon?: string; tone?: NotificationTone }` · `NotificationPage { items: NotificationItem[]; next?: string; unread?: number }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**In an app bar** — Twelve notifications over three days, five to a page: scroll the panel to load the next. A click marks one read; "Mark all as read" zeroes the badge. "Send one" plays the server: the badge counts it, the panel puts it on top, a screen reader hears it, and with `toast` a toast shows it.

```html
<div class="bar">
  <strong class="pdx-txt-body">Acme Desk</strong>
  <pdx-notification-center :provider="provider" :toast="withToast" @pdx-notification-click="onClick($event)"></pdx-notification-center>
</div>
<div class="demo-row">
  <pdx-button size="sm" @click="sendOne()">Send one</pdx-button>
  <pdx-checkbox ::checked="withToast" label="Also show a toast"></pdx-checkbox>
  <p class="pdx-txt-small">Last opened: <strong>{{ lastOpened || '—' }}</strong></p>
</div>
```

```js
import { createMemoryNotificationProvider } from '@pdxui/ui/notification-center';
import type { NotificationItem, NotificationTone } from '@pdxui/ui/notification-center';

/** `hour` o'clock, `daysAgo` days before today. */
function at(daysAgo: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const seed: NotificationItem[] = [
  { id: 't12', title: 'Ticket #12 assigned to you', body: 'Printer on floor 3 is offline', time: at(0, 10), read: false, href: '#/components/notification-center' },
  { id: 'inv', title: 'Invoice INV-2041 paid', body: 'ACME paid 1,200.00', time: at(0, 9), read: false, tone: 'success' },
  { id: 'bak', title: 'Nightly backup finished', time: at(0, 3), read: true },
  { id: 'c9', title: 'New comment on #9', body: 'Can we move this to Thursday?', time: at(1, 17), read: false, tone: 'warning' },
  { id: 'dep', title: 'Deploy to staging failed', body: 'Step "migrate" exited with 1', time: at(1, 15), read: false, tone: 'danger' },
  { id: 'rev', title: 'Your review was requested', time: at(1, 11), read: true },
  { id: 'w1', title: 'Weekly report ready', time: at(1, 8), read: true },
  { id: 'q3', title: 'Q3 targets updated', time: at(3, 16), read: true, tone: 'info' },
  { id: 'lic', title: 'License renews in 30 days', time: at(3, 12), read: true },
  { id: 'new', title: 'Maria joined the team', time: at(3, 10), read: true },
  { id: 'pw', title: 'Password changed', time: at(3, 9), read: true },
  { id: 'wel', title: 'Welcome to Acme Desk', time: at(3, 8), read: true },
];

const provider = createMemoryNotificationProvider({ items: seed, pageSize: 5 });
let withToast = $signal(true);
let lastOpened = $signal('');
let sent = 0;

const ARRIVALS: { title: string; body: string; tone: NotificationTone }[] = [
  { title: 'Server restarted', body: 'node-3 is back', tone: 'warning' },
  { title: 'Order #5532 shipped', body: 'Arrives on Friday', tone: 'success' },
  { title: 'New sign-in from Milan', body: 'Chrome on Windows', tone: 'info' },
];

function sendOne(): void {
  const next = ARRIVALS[sent % ARRIVALS.length];
  sent++;
  provider.push({ id: `live-${sent}`, time: new Date().toISOString(), read: false, ...next });
}

function onClick(e: CustomEvent<{ item: NotificationItem }>): void {
  lastOpened = e.detail.item.title;
}
```

**A provider** — The bell and a custom inbox can share a provider. Read the first page with `list()`, then call `markAllRead()` and load it again. The provider keeps the change. For a backend, return `next` for pagination and implement `markRead(ids)` for individual rows. Add `remove(id)` for deletion and `subscribe(onItem)` for live updates.

```html
<div class="demo-row">
  <pdx-button size="sm" @click="refresh()">Load inbox</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!unread" @click="clear()">Mark all read</pdx-button>
</div>
<output>{{ unread === null ? 'Load the first page to see the count.' : unread + ' unread' }}</output>
@for (items as item; track item.id) {
  <p>{{ item.title }} · {{ item.read ? 'Read' : 'Unread' }}</p>
}
```

```js
import { createMemoryNotificationProvider } from '@pdxui/ui/notification-center';
import type { NotificationItem } from '@pdxui/ui/notification-center';

const provider = createMemoryNotificationProvider({ items: [
  { id: 'release', title: 'Release notes ready', time: 2, read: false },
  { id: 'review', title: 'Review complete', time: 1, read: true },
] });
let items = $signal<NotificationItem[]>([]);
let unread = $signal<number | null>(null);
async function refresh() {
  const page = await provider.list();
  items = page.items;
  unread = page.unread ?? page.items.filter(item => !item.read).length;
}
async function clear() {
  await provider.markAllRead();
  await refresh();
}
```

