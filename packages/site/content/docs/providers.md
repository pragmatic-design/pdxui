---
title: Providers
description: How a component that shows a backend's data talks to it — through an object you hand it, never a URL — with the notification center as the first.
order: 9.5
---

# Providers

Some components show data that lives on a server and changes there: notifications, files, comments.
They do not fetch it. You give them a **provider**, a plain object with the methods the component
needs, and the component calls those methods. Where the data comes from, how it is authenticated, how
errors are retried and what the payload looks like stay in your code, in one place.

The pattern has three parts, the same for every component that uses it:

- **An interface**, exported by the component's module: the methods it calls and the shapes it expects.
  Optional methods turn features on: a component offers what its provider can do and nothing else.
- **An in-memory provider**, shipped beside it, for tests, demos and a screen built before its backend.
- **Your adapter**, which maps your backend's payload onto those shapes. It is the only part that knows
  your API.

A provider is a property, not an attribute: set it from a script, or bind it with `:provider`.

```html
<pdx-notification-center :provider="notifications" toast></pdx-notification-center>
```

Changing the property swaps the source: the component drops what it loaded, reads the first page
from the new provider and, if it subscribed to the old one, stops listening to it. Removing the
element stops listening too.

## Notifications

`pdx-notification-center` is an inbox behind a bell. Its provider, `NotificationProvider`, comes from
`@pdxui/ui/notification-center`:

| Method | Required | What the component does with it |
|---|---|---|
| `list(cursor?)` | yes | The first page when the provider is set, then each `next` when the list is scrolled to its end. Returns `{ items, next?, unread? }`, newest first. |
| `markRead(ids)` | yes | A notification was opened. |
| `markAllRead()` | yes | "Mark all as read". |
| `remove(id)` | no | Each notification gets a remove button. |
| `subscribe(onItem)` | no | Notifications arrive live: each counts in the badge, goes to the top of the list, is announced to a screen reader and, with `toast`, shows a toast. Returns the function that stops it. |

A notification is `{ id, title, body?, time, read, href?, icon?, tone? }`. `time` is an ISO string, a
timestamp or a `Date`. `href` makes the notification a link. `tone` (`info`, `success`, `warning`,
`danger`) colours its unread mark.

The badge counts what the page says is unread. When `list` returns `unread`, that is the count at the
source, across every page. Without it, the badge counts the unread notifications loaded so far.

### An adapter

```ts
const notifications: NotificationProvider = {
  async list(cursor) {
    const res = await api.get('/notifications', { after: cursor });
    return { items: res.rows.map(toItem), next: res.nextCursor, unread: res.unreadTotal };
  },
  markRead: (ids) => api.post('/notifications/read', { ids }),
  markAllRead: () => api.post('/notifications/read-all'),
  subscribe(onItem) {
    const stream = new EventSource('/notifications/stream');
    stream.onmessage = (e) => onItem(toItem(JSON.parse(e.data)));
    return () => stream.close();
  },
};
```

`toItem` is the one function that knows your payload. Every component that takes a provider works
this way, so an adapter is all you write to put a new backend behind it.

### In tests and demos

```ts
import { createMemoryNotificationProvider } from '@pdxui/ui/notification-center';

const provider = createMemoryNotificationProvider({ items: seed, pageSize: 20 });
provider.push({ id: 'n1', title: 'Server restarted', time: new Date().toISOString(), read: false });
```

`push` plays the part of the server: the notification is added and sent to every subscriber. The
provider keeps its state in memory, so a test reads `provider.items` to see what was marked read.
