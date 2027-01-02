<!-- Copied from packages/site/content/docs/data.md by gen-topics.mjs: edit it there. -->

# Data layer

> **Formal reference:** [docs/language/data.md](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/data.md) defines the grammar of what this page teaches: what each construct accepts, what it generates, which diagnostic it raises.

Loading data from an API seems simple until you count everything you actually need: the loading
state, error handling, refetching when params change, caching to avoid repeating the same call,
invalidation when you write. Doing it by hand in every component is repetitive and fragile. `@fetch`
declares it once.

## @fetch: the declaration

```pdx
@fetch users: 'GET /api/users';
```

The **method is part of the string** — `'GET /api/users'`, not `'/api/users'`. Without it the
declaration is not recognised, and an unrecognised declaration is **dropped**: no `resource`, and
every read of `users` below finds nothing. You get `PDX_FETCH_INVALID` for it, which is the
diagnostic to look for when a page that reads `users.data()` renders nothing at all.

`@fetch` **reads**, so the method is `GET`: a `POST` or a `DELETE` here is the error
`PDX_FETCH_METHOD`. A write is a `mutation()` (below).

From this one line the compiler generates a typed `resource()` you use directly in the template. It
speaks the **async vocabulary** every source in PDX shares — a resource, `useQuery`, a mutation, a
route loader:

| Member | Meaning |
|---|---|
| `data()` | the last successful value, `undefined` until there is one (`null`, `0`, `false` are values) |
| `error()` | the last error, `null` when there is none; only a new success clears it |
| `state()` | `'idle'`, `'pending'` (the first load), `'success'` or `'error'` |
| `pending()` | a request in flight: the first load, a refresh, a retry |
| `stale()` | the value shown is no longer known to be current: older than `staleTime`, invalidated, or kept after a failed refresh |

Each is a signal, so it is read with a call — `users.pending()`, not `users.pending`, which is the
function itself and always true:

```pdx
<template>
  @if (users.state() === 'pending') { <pdx-spinner /> }
  @if (users.state() === 'error')   { <p class="err" role="alert">{{ users.error()?.message }}</p> }
  @for (users.data() ?? [] as u; track u.id) { <li>{{ u.name }}</li> }
</template>
<script>
interface User { id: number; name: string }
@fetch users: 'GET /api/users' as User[];
</script>
```

A refresh keeps what is on screen: `state()` stays `'success'` while `pending()` is true. A refresh
that fails keeps it too — `state()` becomes `'error'`, `data()` is the last value, `stale()` is
true — so the list stays and the error goes beside it.

The three branches have a block of their own, `@await`, which reads those states for you and binds
the data with `as`:

```pdx
<template>
  @await (users as list) {
    @for (list as u; track u.id) { <li>{{ u.name }}</li> }
    @if (users.error()) { <p role="alert">Could not refresh: showing the last list.</p> }
  } @loading {
    <pdx-spinner />
  } @error (err, retry) {
    <p role="alert">Could not load the users.</p> <button @click="retry()">Retry</button>
  }
</template>
<script>
interface User { id: number; name: string }
@fetch users: 'GET /api/users' as User[];
</script>
```

`@loading` shows while there is no data yet; `@error` when the first load fails, and `retry` calls
`users.refetch()`; the body otherwise, with `list` typed `User[]` — through a refresh, and through a
refresh that failed. `{ minMs: 200, maxMs: 8000 }` after the parentheses holds `@loading` back for a
fast answer and gives up after 8 s with an `AwaitTimeoutError` in `@error`. The full rules are in
[Template syntax](https://pdxui.com/docs/template#waiting-for-data-await).

In the editor and in `pdx check --types`, `users` is that resource with the type after `as`:
`@fetch users: 'GET /api/users' as User[]` makes `users.data()` a `User[] | undefined`, and a
misspelt field is an error. Without `as`, the data is `unknown`. The error is an `Error | null`.

You didn't write a `useState`/`useEffect`, didn't hand-manage `try/catch`, don't have an `isLoading`
flag to remember to turn off. You declared *which data you want*, and the state is modeled for you.

## Reactive params

Often the URL depends on some state (the selected id, a query). Put it in with `${...}`:

```pdx
@prop id: string = '';
@fetch user: 'GET /api/users/${id}' as User;
```

When `id` changes, the resource **re-runs itself** with the new value — same principle as signals:
you declared the dependency by writing it, not by managing it. The trailing `as User` is the result
type; written `: User` it is the error `PDX_FETCH_TYPE_COLON`, whose fix rewrites it.

## Cache: don't repeat the same call

Two components asking for `/api/users` shouldn't make two requests. The resource caches by key; you
can control how long data stays "fresh" and group it with tags for invalidation:

```pdx
@fetch users: 'GET /api/users' { staleTime: 60000, tags: ['users'] };
```

`staleTime` avoids needless refetches within the window; the `tags` serve the next step. The block
takes `resource()`'s options — `key`, `staleTime`, `retry`, `tags`, `enabled`, `transform`,
`onSuccess`, `onError`, `cache`, and `stale`, an old boolean accepted for compatibility that does
nothing (`staleTime` is the option) — and any other key is the error `PDX_FETCH_UNKNOWN_OPTION`: a
misspelled option would otherwise do nothing.

**Readers of one key share one request and one value.** A list and a counter that both declare
`@fetch users: 'GET /api/users'` make one request on load and both get its answer. The request goes
on while any of them still waits for it, and is aborted when the last one goes. A `refetch()` from
either replaces it for both; a `mutate(value)` from either writes the key for both, without a
request. The same holds for any `resource()`, `httpResource` or `useQuery` on one key and one cache.

**A read source owns its retries.** `retry` on a `@fetch` (0 by default) is the only retry its
requests get: it turns the HTTP client's own retry off for them, so `retry: 2` is three requests at
most, not twelve. It retries what retrying can fix — a network error, a 5xx, 408, 429 — never a 4xx,
with the client's backoff and jitter. The same holds for `resource()` and `useQuery` (3 by default);
a `useQuery` whose query function calls the client itself decides that client call's retry.

**A `@fetch` lives as long as its component.** When the component goes, so does the resource: a
request in flight is aborted, a retry waiting in its backoff does not fire, and it lets go of its
cache entry, which is then collected after the cache's `gcTime` like any entry no one reads. The same
holds for a `resource()` you create in a component's setup; one created at module level belongs to no
component, and `dispose()` is what stops it.

## Mutations: write and keep everything consistent

After a POST/PUT/DELETE, the lists that showed that data are stale. Instead of updating them by hand
one by one, a mutation **invalidates tags** and the linked resources refetch:

```ts
import { mutation, getDefaultClient } from '@pdxui/core';

const http = getDefaultClient();
const addUser = mutation({
  fn: (dto) => http.post('/api/users', dto),
  invalidate: ['users'],   // every @fetch tagged 'users' refreshes itself
});

await addUser.execute(dto);
```

The mental model is the same as reactivity: you declare the relationships (this resource has these
tags), and the update propagates.

**Every `@fetch` is also tagged with its own cache key**, which is `METHOD:url` —
`'GET:/api/users'` for `@fetch users: 'GET /api/users'`, the URL as it resolves for one that reads a
signal. So a mutation can name one fetch by its key, in the same array, with no tag written on it:

```ts
invalidate: ['GET:/api/users']   // the @fetch whose key it is
invalidate: ['users']            // every @fetch tagged 'users'
```

Tags are for invalidating several fetches at once; the key is for one.

A DataSource behind a grid takes the same tags: `createDataSource({ transport, tags: ['users'] })`
reads its current page again when `users` is invalidated, so the grid follows the save without a
`refresh()` written after it. On a frozen keep-alive page the read waits for the page to come back,
and happens once.

**The button that sends it.** Give the mutation to `<pdx-button>` as its `action`, and the button
does the rest:

```html
<pdx-button :action="addUser" :action-arg="dto">Add</pdx-button>
```

A click calls `addUser.execute(dto)`. The button is disabled whenever `addUser.enabled()`
is false. While the write is pending, the button is busy and blocks further clicks under
`queue` and `drop`. It accepts further clicks under `coalesce` and `parallel`.
A failed write stays on `addUser.error()`, where the form can read it.
An omitted argument defaults to `null`. If the action requires a number, bind it with
`:action-arg="7"`. Omitting the binding or passing a boolean such as
`:action-arg="true"` raises `PDX_ACTION_ARG_TYPE` for a directly bound local `@action`.
The editor and `pdx check --types` also check object shapes and row fields against
the action’s `execute` parameter, including typed imports and aliases. If a button
needs an object and the argument is missing, the error points to the action.
A button with `:ref` may receive its argument before the click through that reference.
A custom element can also supply the argument to a button in its named or
default slot. A direct child may therefore omit the binding. An explicit
argument is still checked. If the wrapper does not provide a value, bind it
yourself to avoid sending `null`.
The compiler also recognises local assignments through `getElementById`, `closest`,
`querySelector`, `querySelectorAll(...).forEach(...)` and a `for…of` over
`querySelectorAll(...)`. The regular build checks
primitive types. A missing required object argument is an editor and
`pdx check --types` error (TypeScript 2345).

**In a `.pdx`, declare it.** `@action` is the write's declaration, as `@fetch` is the read's: the
compiler writes the `mutation()`.

```pdx
<template>
  <pdx-button :action="addUser" :action-arg="draft">Add</pdx-button>
</template>

<script>
interface UserDto { name: string }

let draft = $signal<UserDto>({ name: '' });
const canAdd = $derived(draft.name.length > 0);

@action addUser(dto: UserDto, { signal }) when canAdd with { invalidate: ['GET:/api/users'], concurrency: 'drop' } {
  await fetch('/api/users', { method: 'POST', body: JSON.stringify(dto), signal });
}
</script>
```

The first parameter is what `execute(arg)` passes; `{ signal }`, when you write it, is the call's
own, aborted by `addUser.cancel()`. `when` is `addUser.enabled()`, and `with` takes `mutation()`'s
options — `invalidate`, `optimistic`, `onSuccess`, `onError`, `concurrency` — and `agent` and
`consequential`, which describe the action for agent tooling ([the CLI](../../pdxui-setup/references/cli.md)). Any other option is
`PDX_ACTION_UNKNOWN_OPTION`. In the editor `addUser` is typed by its parameter and by what the body
returns, so `addUser.execute(1)` is an error where it is written.

Bind an agent action to a control with `:action="save"` or call `save.execute(draft)` from its
handler. The checker follows inline callbacks in objects and arrays passed to a call, such as
`askUser({ onOk: () => save.execute(draft) })`. It stops at a local variable declaration.
If `askUser(options)` triggers `PDX_AGENT_ACTION_UNBOUND`, pass the callback inline.
The declaration records metadata for analysis. Availability in a browser also depends on
the app's WebMCP integration.

## Writing before the server agrees

Invalidating after the response is honest and slow: the user waits a round trip to see their own
click. An **optimistic** write puts the new value in the cache immediately and undoes it if the
server refuses.

```ts
import { mutation, getDefaultClient } from '@pdxui/core';

const http = getDefaultClient();
const rename = mutation({
    fn: (input) => http.put(`/api/users/${input.id}`, input),
    optimistic: {
        // The key @fetch users: 'GET /api/users' caches under: the method, a colon, the URL.
        key: 'GET:/api/users',
        update: (current, input) => (current as User[]).map(u => u.id === input.id ? { ...u, ...input } : u),
    },
    invalidate: ['users'],
});

await rename.execute({ id: 7, name: 'Ada' });   // the list shows Ada before the request lands
```

What happens, in order: when the call **starts** (not when it is queued), the cache entry's value is
kept as the **base**, the optimistic value is written, the request goes out. On success the cache is
invalidated by tag and the real data arrives. On failure that call's optimistic value is removed —
and `execute` rejects, so the `catch` is yours to write. Each running call's value is an overlay on
the base: when one of two parallel calls fails, the key goes back to the base with the other call's
value still applied. Keep `update` pure. Each new call applies it to the latest
cache value once. A rollback may reapply surviving updates in their original
order. A newer external cache write takes precedence over that rollback.

**The rollback is the half that makes this safe**, and it has one behaviour worth knowing: if the
key had **no entry** before the write, the rollback **removes** it rather than restoring
`undefined`. An entry holding `undefined` is a cache hit, and a later read would trust it instead
of fetching.

Three more things the type does not say:

- **`update` throwing is not fatal.** If your update function raises, the optimistic step is
  skipped and the mutation proceeds as a normal write — you do not get a half-applied cache.
- **`execute()` calls queue, unless you choose otherwise.** `concurrency` says what a call made
  while another is pending does, and no policy aborts the running write:

  | `concurrency` | a call while one is pending |
  | --- | --- |
  | `'queue'` (default) | runs after it, in call order; a failed call does not stop the next |
  | `'drop'` | is ignored: `execute()` returns the pending call's promise |
  | `'coalesce'` | replaces the call *waiting* behind the running one; the replaced call's promise settles with its replacement |
  | `'parallel'` | runs at once; `data()` and `error()` are the last call to settle |

  `pending()` stays true while a call runs or waits. The double-submit guard is the button's —
  `<pdx-button :action="save">` refuses clicks while `save.pending()` under `'queue'` and `'drop'`,
  and stays clickable (showing loading) under `'coalesce'` and `'parallel'`.
- **A call has its own `signal`.** `fn(input, { signal })`: pass it to `fetch`. `save.cancel()`
  aborts the running call's signal and drops every waiting call; their promises reject with an
  `AbortError`, and none of them becomes `error()`.
- **`enabled: () => boolean`** (read as `save.enabled()`) guards a waiting call: if it is false when
  the call's turn comes, the call does not run and rejects with `ActionDisabledError`.
- **`state()` is `idle | pending | success | error`**, and `pending()` is the one to disable a
  button with.

Optimistic is for writes whose outcome you can predict — renames, toggles, adding a row. For a
write whose result the server computes (a total, an invoice number, a generated id), show the
pending state and wait: guessing produces a number that changes under the reader.

## Keeping data fresh

For changes pushed by a server, keep the transport in a page or session adapter.
For example, an EventSource can announce a monotonically increasing revision for
one ticket feed. Give the ticket queries the tag `tickets`. Start the connection
on mount and close it on teardown or sign-out. The browser reconnects and sends
the last event ID. The server must support that cursor or send a fresh revision.

```ts
import { createRevisionFeed, invalidate, onMount, onDestroy } from '@pdxui/core';

const tickets = createRevisionFeed(0, null);
onMount(() => {
  tickets.connect(accept => {
    const events = new EventSource('/api/tickets/changes');
    events.onmessage = event => {
      if (accept(Number(event.lastEventId), null)) invalidate(['tickets']);
    };
    return () => events.close();
  });
});
onDestroy(() => tickets.dispose());
```

Use a separate `createRevisionFeed(initialRevision, value)` per record or ordered
topic. Read `feed.current()` for the latest pair of revision and value.
Call `feed.accept(revision, value)` for HTTP responses too. It returns true only for
a newer safe integer. This works for complete snapshots or invalidation events.
If a delta depends on a missing revision, fetch a fresh snapshot first.

`connect` replaces the previous subscription and returns its disconnect function.
Pass the supplied `accept` callback to the transport so delayed messages from a
replaced connection are ignored. Close the transport in the returned cleanup.
After `dispose()` even a late HTTP response cannot update this feed.

For data fetched on demand, start with the following options.

### Sharing a search between a list and a detail panel

[Open the catalogue](https://pdxui.com/infra/search?find=lamp). The URL owns the submitted
filter so a shared link and the Back button work. A local `store` owns the
basket and current selection. Each part of the screen reads the same query
key and cache. Mounting a second reader does not send a second request.
Forward the signal to the transport so it can stop after the last reader
leaves. Use the same key only for equivalent results.

```ts
import { createCache, useQuery } from '@pdxui/core';
import { currentQuery, setQueryParam } from '@pdxui/router';

const cache = createCache({ gcInterval: 0 });
const key = () => '/api/products?find=' + encodeURIComponent(currentQuery().find ?? '');
function readProducts() {
  return useQuery(async ({ signal }) => {
    const response = await fetch(key(), { signal });
    if (!response.ok) throw new Error('Could not load products');
    return response.json();
  }, { cache, key });
}
function search(term: string) {
  setQueryParam('find', term.trim() || null, 'push');
}
```

Create the cache once per page or request. Call `readProducts()` in each
reader's scope. Dispose the cache when its owner leaves. Use `pending()`
to show activity, `data()` to keep the last results visible and `stale()`
to label them during a change. Keep an error and retry button near the
affected panel. A cart elsewhere on the page should stay usable.
The demo lets you hold a reply and fail a search without a real endpoint.

For edits to the same collection, use `mutation` with the same cache and
a pure `optimistic.update` function. In the demo two lamp saves can run
in parallel. Rejecting one removes only that change. A second edit to the
same lamp waits for its first reply. Use the default serial policy when
the server requires ordering across all edits.

**Sharing a request within a session.** The default cache is process-wide.
For SSR, allocate a cache per request and pass it to every query that should
share results. In the browser you can use the same pattern for a signed-in
session. Give each distinct filter or representation its own key.

```ts
import { createCache, useQuery } from '@pdxui/core';

function openCatalogue(load: (signal: AbortSignal) => Promise<string[]>) {
  const cache = createCache({ gcInterval: 0 });
  const read = () => useQuery(({ signal }) => load(signal), { cache, key: 'catalogue' });
  const list = read();
  const detail = read();
  return {
    list, detail,
    dispose() {
      list.dispose();
      detail.dispose();
      cache.dispose();
    },
  };
}
```

Call `dispose()` at the end of each request or session. Readers on the same
cache and key share work until the last reader leaves. Polling, focus and
reconnect check that same cache for pending work. Use `cache.invalidate()`
with a key or matcher to target the instance. Avoid swapping the global
default while other requests are running.

**When the window comes back.** This is `useQuery`'s, and on by default there:

```ts
import { useQuery, getDefaultClient } from '@pdxui/core';

const http = getDefaultClient();
const users = useQuery(({ signal }) => http.get('/api/users', { signal }));   // refetchOnFocus and refetchOnReconnect: on
```

A user who alt-tabs away for ten minutes gets fresh data on return, and an app that was offline
refetches when the network comes back. This is the one that costs nothing.

`@fetch` does **not** do it: it compiles to `resource()`, which has no focus or reconnect listener.
A screen that must refresh on return uses `useQuery`, or refetches its resource itself.

**Polling**, when the data changes without you and there is no push:

```ts
import { useQuery } from '@pdxui/core';

// The first argument is the FETCHER, not a URL: useQuery(queryFn, options).
const jobs = useQuery(({ signal }) => http.get('/api/jobs', { signal }), { refetchInterval: 5000 });   // every 5s
jobs.dispose();                                                                   // stops it
```

**A hidden tab is not polled.** The interval pauses while `document.visibilityState` is `hidden`
and resumes when the tab comes back, whatever `refetchOnFocus` says. With the focus refetch on (the
default) the data is refreshed the moment the user looks; with it off, on the next tick after. Either
way a tab nobody looks at makes no requests.

**No trigger starts a request while one is in flight for the key.** A polling tick, coming back to
the tab and going back online all skip when a request is already running — the first load, a
refetch, or another reader's request for the same key. Polling every second means asking every
second, not starting a request every second regardless of the one before; and switching tab and back
during a slow first load does not abort it and start it again.

**`dispose()` is for a query you created outside a component.** Inside one, the query is torn down
with the component — the interval and both listeners — because it registers with the same ownership
scope that disposes the component's effects. A query created at module level has no scope to belong
to, and there `dispose()` is the only thing that stops it.

Both behaviours above are pinned in `packages/core/tests/use-query-interval.test.ts`.

**A push from the server** is the right answer for most of what polling gets used for — see
[Live data](#live-data-a-push-from-the-server) below. Polling is what you use when the source
cannot push: a third-party API, a job queue you only own the read side of.

## Direct HttpClient

Under `@fetch` there's a typed `HttpClient` with a middleware pipeline and consistent error handling.
For imperative calls outside the declarative pattern (e.g. inside a handler) you use it directly,
with the same baseline behaviour.

```ts
import { getDefaultClient } from '@pdxui/core';

const user = await getDefaultClient().get<User>('/api/users/1');
```

## Middleware

Two are on by default, because an application that has neither is worse off and nobody asks for it:

| | |
|---|---|
| **timeout** | 30 s. A request with no deadline never fails: `pending()` stays true and `error()` stays `null`. A request that runs out of time fails with an `HttpTimeoutError` — not an `AbortError`, which is what your own cancel produces — so a page can say «the server did not answer». Set `timeout: 0` to disable it. |
| **retry** | Reads only — GET, HEAD, OPTIONS — on network errors, 5xx, 408 and 429, with backoff and jitter, honouring `Retry-After`. A write (POST, PUT, PATCH, DELETE) is never replayed unasked, nor a request that timed out or was cancelled. One request asks for its own: `api.put(url, dto, { retry: 2 })` retries a write the server makes idempotent, `{ retry: false }` turns it off for that request. Set `retry: false` on the client to disable it everywhere. |

The rest are opt-in. You install them once, at startup, with `configureClient`:

```ts
import { configureClient, authMiddleware, csrfMiddleware, offlineMiddleware } from '@pdxui/core';

configureClient({
  baseUrl: '/api',
  middleware: [
    authMiddleware({ getToken: () => auth.getToken() }),
    csrfMiddleware(),
    offlineMiddleware(),
  ],
});
```

Order matters: the first entry is the outermost, so it sees the request first and the response last.
The two defaults run outside whatever you list here.

| Middleware | What it does |
|---|---|
| `authMiddleware({ getToken })` | Adds `Authorization: Bearer <token>` per request. `getToken` may be async and may return `null` to skip. `header` and `prefix` are configurable. `auth` above is a [`createAuthStore`](../../pdxui-testing/references/permissions.md) — it owns the token, so nothing here reads storage by hand. |
| `csrfMiddleware()` | See below. |
| `offlineMiddleware()` | See *Offline*. |
| `logMiddleware()` | Request/response logging for development. |
| `retryMiddleware({ … })` | The default one, if you want to tune `maxRetries`, `baseDelay` or `retryStatuses`. Pass it through `retry: { … }` rather than listing it twice. |
| `timeoutMiddleware(ms)` | A per-chain deadline. Prefer the `timeout` config field; this exists for the case where one client needs different deadlines per branch of its chain. |

### Where a credential goes

The client takes an absolute URL as well as a path, and a URL can come from data: a link in a
record, a `next` parameter. So the token of `authMiddleware` and the header of `csrfMiddleware` are
attached only to a request for the page's origin, for the origin of the client's `baseUrl`, or for
one that `credentialOrigins` names. A request to any other origin still goes out, without them.

```ts
configureClient({
    baseUrl: 'https://api.example.com',
    credentialOrigins: ['https://files.example.com'],
    middleware: [authMiddleware({ getToken: () => auth.getToken() })],
});
```

### CSRF

`csrfMiddleware()` reads the `XSRF-TOKEN` cookie and sends it back as the `X-XSRF-TOKEN` header on
every method that is not GET, HEAD or OPTIONS. Both names are configurable:

```ts
csrfMiddleware({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' })
```

If the cookie is absent the request goes out without the header. That is deliberate — the client
cannot invent a token, and the server is the authority on whether to accept the request. Installing
this middleware does not make an app CSRF-safe on its own; it satisfies the browser half of the
double-submit pattern.

## Offline

### When a write can wait

A bookmark button and a badge can share one outbox. The button learns whether
a write was queued or confirmed. The badge reads `bookmarks.pending().length`.
Neither control needs an online listener or its own retry loop.

```ts
import { createOutbox } from '@pdxui/core';

const bookmarks = createOutbox();

async function bookmark(id: number) {
  const receipt = await bookmarks.send('PUT', '/reading-list/' + id, { saved: true });
  return receipt.queued ? 'Waiting for connection' : 'Saved';
}
```

[Try the bookmark, delivery feed and ticket](https://pdxui.com/infra/network). The bookmark
simulates the network so you can test both states without disconnecting.
The delivery feed addresses a separate problem, late events. The ticket
combines both with a simulated server, reload, two tabs and rejected edits.
Most apps only need a subset.

| Need | Use |
| --- | --- |
| Submit once and show errors immediately | Your HTTP client |
| Send edits offline and show a count or pending rows | One `createOutbox()` per owner, shared by its controls |
| Apply a queue to an existing HTTP client and middleware chain | `offlineMiddleware()` on that client |
| Ignore older snapshots from HTTP and a live subscription | `createRevisionFeed` per record with increasing server revisions |

The outbox sends JSON to the given URL by default. It uses its own HTTP
transport. For authentication or a custom pipeline, pass a `transport` that
accepts an HTTP request, honors its signal and rejects failed writes. Apply
any current credentials at send time. Avoid installing a second queue on
that transport.

Offline means the browser reports a disconnect or your `isOnline` check
returns false. An online failure still rejects the immediate call. A queued
receipt means only local acceptance. Use `onReplay(request, result)` to
handle later success or refusal. Replay consumes a refused edit, so keep a
recoverable copy if needed. The default queue holds 50 writes in memory
and evicts the oldest when full.

For persistence, supply `persist: true` and a separate `dbName` per account.
Call `await bookmarks.sync()` on startup to read or replay that queue and
after restoring a custom connection. Browser reconnect is automatic.
The pending signal is a local snapshot, not a cross-tab subscription.
Use idempotent writes and avoid storing sensitive data in the queue.
Component scopes dispose automatically. Outside a scope call
`bookmarks.dispose()` at the end of the session. That drops in-memory
writes and leaves persisted ones for the next owner of that database.

### Adding a queue to an existing client

For apps that must survive intermittent connectivity, `offlineMiddleware` queues mutations while the
network is down and **replays** them on reconnect, so a user action isn't lost just because there was
no signal at that moment. It is opt-in — install it and it works:

```ts
import { configureClient, offlineMiddleware } from '@pdxui/core';

configureClient({ middleware: [offlineMiddleware({ maxQueueSize: 50 })] });
```

GET requests pass straight through in both directions: only mutations are queued. A queued request
rejects with `OfflineError` so the caller knows it has not happened yet, and the queue drops its
oldest entry once `maxQueueSize` is reached.

**Limit a queue to one session.** Pass an `AbortController` signal when installing
the middleware. Abort it on logout, then create a fresh controller and middleware
for the next session. This removes the reconnect listener, drops the in-memory
backlog and asks the transport to cancel an active replay. It also stops further
queue callbacks and rejects new uses of that instance with `AbortError`. Requests
already sent may have reached the server. Use an idempotency key for writes that
might be retried.

For a persistent queue, a replay cancelled by the owner's signal with `AbortError`
stays at the front of the queue. The next session with the same `dbName` resumes
there. A response that arrives despite cancellation consumes the entry. Ordinary
replay errors still go to `onReplay` and leave the queue.

`maxAgeMs` is optional. When replay reaches a write at least that old, it skips the
send and calls `onReplay` with an error so the app can roll back an optimistic edit.
Without a limit, queued writes do not expire.

Aborting does **not** clear IndexedDB. If you enable persistence, give each account
its own opaque `dbName` and reuse that name only for the same account. The default
database is shared by clients on the same origin. A queued request includes its
headers and body. Leave persistence off for data that must not survive logout.

**The replay is sequential, in the order the calls were made** — FIFO, one at a time, waiting for
each before sending the next. That is not an implementation detail to optimise away: two writes to
the same record replayed out of order leave the wrong value, and a create replayed after the update
that depends on it fails outright.

**A mutation made while the queue is draining waits for it too.** The device reconnects, three
queued writes start going out, the user saves a fourth — and the fourth is behind the other three,
not racing them. It is the same rule as the reload case below and for the same reason: FIFO is a
guarantee about the order the calls were MADE, and a write that goes straight out because the
device happens to be online again can reach the server first. What it costs is latency on that one
call, and only while there is a backlog in front of it; what the caller sees is unchanged — its own
result, at the call site, not an `OfflineError` and not an `onReplay` callback.

**Across a reload the queue is gone, unless you ask for it.** By default it lives in memory — and
that is measured, not assumed: with the default, nothing at all is written to IndexedDB, so a
refresh, a crash or the tab closing loses whatever had not been sent. `persist: true` keeps it in
IndexedDB:

```ts
offlineMiddleware({ maxQueueSize: 50, persist: true });
```

With Web Locks, tabs on the same origin take turns draining the same IndexedDB queue.
Each completed attempt is removed before the next one starts. A tab can still close after
the server accepted a write and before IndexedDB recorded completion. Use a stable
idempotency key and deduplicate on the server for operations that must run once.
Without Web Locks, simultaneous tabs may replay the same entry. Keep queues separate
across accounts with a distinct `dbName` per account and stop the old client on sign-out.
Only persist requests whose contents can safely remain in this browser.

Which one is right depends on what the queued write means. A draft the user can retype is fine in
memory; a signed timesheet is not.

**When the restored queue goes out** is worth stating exactly, because "on the next load" is not
quite it. A middleware has no way to send anything until a request gives it the rest of the chain,
so the backlog leaves on the **first call the app makes through that client** — a list being read,
a lookup, anything. Apps do that within a frame of loading, but if yours genuinely makes no request
until the user clicks something, the backlog waits for that click. It also goes out on the next
`online` event, whichever comes first.

That first call **waits for the backlog**, deliberately. The restored writes are older than it, and
FIFO across a reload is only a guarantee if the new request queues behind them rather than racing
past. So the first read after a reload costs whatever the user's offline stretch accumulated — and
only then.

Two things that will bite, and neither is a bug to be fixed:

- **a replay meets a server that has moved on.** The requests were built minutes or hours ago, and
  the record may have changed since — or may no longer exist. `onReplay` is the callback where you
  find out what the server said, and it is the place to decide whether a 409 is a conflict to show
  or a write to drop. **A replayed request that fails is not re-queued** — it is handed to
  `onReplay` and dropped, so retrying is a decision you make rather than one the queue makes for
  you;
- **a queued call has already returned.** It rejected with `OfflineError` at the time, so whatever
  the caller did with that rejection has happened: the eventual success arrives with nobody
  awaiting it. Treat `OfflineError` as *accepted, not yet sent*, rather than as a failure.

All of the above is measured against a real network drop rather than a redefined `navigator.onLine`:
`packages/responsive/tests/integration/ui-components/offline-queue.spec.ts` takes the network away
at the transport layer with Playwright and then asks the *server* what it received.

### Showing queued edits

Keep the middleware instance. `await queue.pending()` reads the current queue in
replay order, including records from an earlier page load with the same database.
It returns detached copies with `method`, `url`, `body` and `timestamp`. Headers,
metadata and abort signals stay out of the result. URLs and bodies can still
contain private data. Render only fields that belong in the current user's view.

```ts
import { createHttpClient, offlineMiddleware } from '@pdxui/core';

const session = new AbortController();
const queue = offlineMiddleware({
  persist: true,
  dbName: 'sample-ticket-outbox',
  signal: session.signal,
});
const client = createHttpClient({ middleware: [queue] });
async function pendingTitles() {
  const edits = await queue.pending();
  return edits.map(edit => (edit.body as { title: string }).title);
}
```

Refresh the list after an edit or replay. It is a point-in-time read. A write in
flight can still appear until its acknowledgement commits. If storage is blocked
the in-memory queue is lost on reload. Stop the session with `session.abort()`.

An optional `isOnline` callback can additionally pause mutation delivery when
your backend is unreachable. The browser's offline state still takes precedence.
After the callback starts returning true, issue a request through the same client
to resume the queue. Reads always go to the next handler, which can serve a cache.
In [Offline and live data](https://pdxui.com/infra/network), try queuing two different titles,
reloading and reconnecting. This example simulates a shared server with local storage.

## Files: upload and download

A file is not a JSON body. It is large enough that the user wants to watch it move, and long enough
that they may want to stop it. `uploadFile` and `downloadFile` are the two that handle it, and both
return the same thing — a **`TransferHandle`**, whose progress is signals like everything else:

```ts
import { uploadFile } from '@pdxui/core';

const handle = uploadFile('/api/tickets/42/attachments', file, { fieldName: 'file' });
// handle.progress()  0-100      handle.loaded() / handle.total()  bytes
// handle.status()    'uploading' | 'done' | 'error'
// handle.abort()     stops it   handle.result                     a promise
```

```pdx
<template>
  <pdx-progress :value="handle.progress()" />
  <pdx-button @click="handle.abort()">Cancel</pdx-button>
</template>
<script>
import type { TransferHandle } from '@pdxui/core';
@prop handle: TransferHandle;
</script>
```

Because they are signals, a progress bar bound to `handle.progress()` just moves — you are not writing
a callback that pokes at the DOM. `abort()` is a real cancel: the upload's request is aborted, not
merely ignored.

For the user-facing end of picking files — the drop zone, a paste from the clipboard, a whole
folder (`directory`), an image cropped or turned before it is added (`edit`), the file list, the size and type rules — use [`<pdx-file-upload>`](https://pdxui.com/docs/components). It does **not** drive `uploadFile`: given an
`action` it uploads through an `XMLHttpRequest` of its own and hands you `pdx-progress` events, and
it never exposes a handle. So when you want the handle — a bar bound to a signal, a real `abort()`,
the bytes — leave `action` off and let the component do what it is best at (the picking and the
refusals, through `pdx-select` and `pdx-error`), then call `uploadFile` yourself:

```pdx
<template>
  <pdx-file-upload accept=".pdf,.png" @pdx-select="onSelect" @pdx-error="onRejected" />
</template>
<script>
import { uploadFile, type TransferHandle } from '@pdxui/core';

// One row per transfer, each with its handle: the template reads the handle's signals,
// `@for (transfers as t; track t.key) { <pdx-progress :value="t.handle.progress()"> … }`.
let transfers = $signal<{ key: number; name: string; handle: TransferHandle }[]>([]);
let nextKey = 0;

function onRejected(e: CustomEvent) { console.error(e.detail); }
async function onSelect(e: CustomEvent<{ files: File[] }>) {
  await Promise.all(e.detail.files.map(async (file) => {
    const handle = uploadFile(`/api/attachments?name=${encodeURIComponent(file.name)}`, file);
    const key = nextKey++;
    transfers = [...transfers, { key, name: file.name, handle }];
    try { await handle.result; } finally { transfers = transfers.filter((t) => t.key !== key); }
  }));
}
</script>
```

With `directory`, `e.detail.relativePaths[i]` is the path of `files[i]` in the folder it came in
(`''` for a loose file): send it as the name, and the server can rebuild the folder.

When the component's own list is the one you want — a row per file with its progress, its check and
its failure — but the transfer is yours, give it an `uploader` instead of an `action`. It is called
with each file and `{ relativePath, onProgress, signal }`, and returns a promise. Removing the file
aborts `signal`. A rejection with an `Error` shows its `message` on the row, so write it for the user:

```ts
import { createHttpFileProvider } from '@pdxui/ui/file-provider/http';

const files = createHttpFileProvider({ baseUrl: '/api/files' });

upload.uploader = (file, { onProgress, signal }) =>
  files.upload('/attachments', file, {
    signal,
    onProgress: ({ loaded, total }) => onProgress(total ? Math.round((loaded / total) * 100) : 0),
  }).catch((error) => {
    // A FileProviderError's code says why; the row shows the message.
    throw new Error(error.code === 'conflict' ? $t('attachments.taken') : $t('attachments.failed'));
  });
```

Call `upload.retryFile(index)` to retry one failed row with its original file and
relative path. Calling again while it runs, or retrying a successful upload,
does nothing. `uploadAll()` continues to start only pending files. Replacing the
file list aborts removed transfers and preserves the others. A custom uploader
should stop sending when its signal is aborted.

The file provider and its REST contract are on the [Providers](https://pdxui.com/docs/providers) page.

A provider that can overwrite a file has `replace`; over HTTP it is asked for, because the server must
have `POST /replace`: `createHttpFileProvider({ baseUrl: '/api/files', replace: true })`. That is what
lets `<pdx-image-editor :provider="files" path="/images/photo.jpg">` save an edit back where the file
came from. Without `replace`, when the file is read-only, or when the export changes the type, the
editor saves a copy beside it, `photo (edited).jpg`, and never a different type under the same name.

`uploader` is a property, not an attribute; with `auto`, each file uploads as it arrives.

That panel, with the list the server holds, Download and a confirmed Delete, is a block:
`npx pdx add attachments-panel`. The showcase's ticket page uses it, end to end — progress, cancel,
a refused file, a delete, and the download below.

### Saving what you downloaded

`downloadFile` resolves with a **`Blob`**, which is not yet a file on anyone's disk. `saveBlob` is
that last step, and it exists because the browser has no API for it — it takes an object URL, an
anchor that has to be *in* the document to work in Firefox, a click, the removal, and
`URL.revokeObjectURL`. Skip the last one and the blob is held for as long as the page is open.

```ts
import { downloadFile, saveBlob } from '@pdxui/core';

const handle = downloadFile('/api/tickets/42/attachments/7');
const blob = await handle.result;
saveBlob(blob, handle.filename() ?? 'attachment');
```

For a download, `loaded()` counts decoded bytes. When the length is unknown or the
response declares compression, `total()` stays zero. Use indeterminate progress
until the download finishes. Cancelling an upload or download sets `status()` to
`error` and rejects `result` with an `AbortError`. Handle that case separately
from a transport failure.

`handle.filename()` is **the name the server sent** — parsed from `Content-Disposition`, including
the `filename*=UTF-8''…` form, with any path stripped off. When the server names nothing it falls
back to the `filename` you passed in the options, and when nobody named it, it is `null`.

It is deliberately never the last segment of the URL. `/attachments/7` would save a file called `7`,
and a download named after a primary key is the kind of thing that looks fine in development and is
reported as a bug in the first week.

### Concurrency and resuming a file

[Try the file transfers](https://pdxui.com/infra/transfers). Both `pdx-file-upload` and `pdx-file-manager`
start up to three uploads per control. Set `concurrency="1"` for serial sends or
choose another positive integer. An invalid limit falls back to three. A failed
file releases its slot. File Upload fires `pdx-upload` when a send starts.
Removing a row cancels that send or removes it from the queue. `clear()` cancels
the entire list. File Manager finishes the other files before reporting a failure.
Replacing its provider or leaving the view cancels queued and active work.
Forward the supplied signal to your transport.

A plain multipart POST or `downloadFile` starts again from zero. For a server
that supports offsets, keep one `createChunkTransfer` per file version. Its
`loaded()` signal counts confirmed bytes. In this example the server accepts
idempotent PUTs to a unique upload session and returns the next byte offset in
`Upload-Offset`. Adapt this part to your protocol.

```ts
import { createChunkTransfer } from '@pdxui/core';

function uploadSession(file: File, url: string, offset = 0) {
  const job = createChunkTransfer(file.size, { offset });
  return (owner: AbortSignal) => job.run(async ({ start, end, signal }) => {
    const reply = await fetch(url, {
      method: 'PUT', signal, body: file.slice(start, end),
      headers: { 'Upload-Offset': String(start) },
    });
    if (!reply.ok) throw new Error('Upload refused');
    return Number(reply.headers.get('Upload-Offset'));
  }, owner);
}
```

Keep the returned function for the row. Call it from `uploader` with its signal.
After a failure, `retryFile(index)` invokes the uploader again. Abort the owner
and await settlement before running again with a fresh signal. The last write
may have reached the server even when its reply was lost. After a reload, ask
the server for the confirmed offset and verify file identity before restoring it.
Empty files need a separate create operation because they have no chunks.

For a resumable download, get the size and strong quoted ETag from the same
representation. Keep the destination and the job together. The callback
confirms each block only after the destination has accepted it.

```ts
import { createChunkTransfer, readByteRange } from '@pdxui/core';

function downloadSession(url: string, size: number, etag: string) {
  const job = createChunkTransfer(size);
  const parts: Blob[] = [];
  return async (owner: AbortSignal) => {
    await job.run(async range => {
      const block = await readByteRange(url, range, etag);
      range.signal.throwIfAborted();
      parts.push(block);
      return range.end;
    }, owner);
    return new Blob(parts);
  };
}
```

`readByteRange` requires a 206 response with the matching ETag, exact
`Content-Range` and uncompressed bytes. Cross-origin servers must allow
`If-Range` and expose the relevant response headers. A full response or
a version change requires new metadata and a fresh destination. For large
files write at the given offset to a streaming destination instead of
accumulating the whole file in memory. Drop references when finished.

## Exporting a grid to PDF

Use PDF when a reader needs the same headings and a stable print layout across
pages. Use CSV or Excel for further calculations. Install `@pdxui/pdf` for the
print helper. Neither printing nor creating a PDF needs the viewer or `pdfjs-dist`.

```pdx
<template>
  <pdx-data-grid :data="rows" :columns="columns" :pdf-export="pdf"
    show-toolbar selection="multiple" label="Bookings"></pdx-data-grid>
</template>
<script>
import { gridPdf } from '@pdxui/pdf/export';
const rows = [{ id: 1, code: 'BK-109', customer: 'Juniper' }];
const columns = [{ field: 'code', header: 'Code' }, { field: 'customer', header: 'Customer' }];
const pdf = gridPdf({ title: 'Bookings', paper: 'A4', orientation: 'landscape' });
</script>
```

Choose **Export → PDF** or call `await grid.exportPdf()` from your own toolbar.
The default opens the browser's print dialog. Choose **Save as PDF** where available.
A completed action means the adapter ran. The browser does not report whether the user saved.
[Try the invoice register](https://pdxui.com/components/pdx-data-grid) to preview a selection across pages.

The grid captures the visible data columns, their order, formatting functions and selected
IDs at the click. It requests all matching rows from `source.getAllRows(signal)` and
keeps the selected IDs if any. Remote transports must handle `all: true`, respect the
filter and sort, and check access on the server. Use a column's `format` to represent
a custom cell as text. Buttons and rendered HTML stay out of the report.
A large report materialises the matching rows in memory. For very large sources,
use a separate server action with the authorised query and IDs.

To control how the file is delivered, pass a second argument to `gridPdf`.
It receives the report and an abort signal. Return a PDF Blob for a download,
or handle preview or printing yourself. A grid disconnect cancels outstanding work.
An error from the toolbar fires `pdx-load-error`. A direct method call rejects.

```ts
import { gridPdf } from '@pdxui/pdf/export';
const download = gridPdf({ title: 'Bookings' }, async (report, signal) => {
  const response = await fetch('/reports/bookings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report), signal,
  });
  if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'application/pdf') {
    throw new Error('Booking report unavailable');
  }
  return response.blob();
});
```

On the server, validate and bound input and authorise the records before rendering.
Rebuild official reports from trusted data. See the [PDF package](https://github.com/pragmatic-design/pdxui/tree/main/packages/pdf)
for the optional Chromium renderer, table layout, local fonts and right-to-left printing.

## Resizing grid columns

By default, `<pdx-data-grid>` uses `resize-mode="fit"`. Resize the last column
by dragging the divider immediately before it.
A divider moves space between adjacent visible columns, stopping at either
column's minimum or maximum. Only a pair of resizable columns gets a divider.
There is no handle outside the last column. Drag left to grow the first
column of a pair in RTL. Release commits both widths in one
`pdx-column-resize` event. Use its `columnWidths` to read both values.

Choose widths by purpose. For example, try these definitions in the
[interactive grid](https://pdxui.com/components/pdx-data-grid).

```ts
const columns = [
  { field: 'name', width: '*' },
  { field: 'email', width: '2*' },
  { field: 'role', width: 'content' },
  { field: 'salary', type: 'currency' },
] as const;
```

A star divides the remaining space by weight, subject to minimums, maximums
and cell padding. Content fits the header and the widest rendered text value
measured so far. It does not scan unloaded pages. Dragging can narrow a fitted
column below its text width, down to its declared or type minimum. Double-click
to restore the automatic fit. A number supplies a pixel
basis. Omit the width for the type default. If the combined minima exceed
the viewport, the grid scrolls horizontally. Frozen columns stay at their
assigned edge while the other columns scroll. Set `frozen: 'left'` or
`frozen: 'right'` on adjacent columns at that edge to keep them together.
Leave room for at least one scrolling column at your narrowest grid width.

Automatic sizing reserves space for the heading, sort indicator and filter
button together, including when the button is hidden until hover or focus.
Set `filterable: false` on a column that does not need a filter. A manual
resize or an explicit maximum can still truncate a long heading with an ellipsis.

Right-click a divider or tap it on a touchscreen to open **Column widths**.
Focus the header and press **Alt+Shift+Left** or **Alt+Shift+Right** to move
the divider ten pixels. This respects the same fit, frozen and RTL rules as dragging.
To reset widths from the keyboard, focus the header and press Shift+F10
or the context menu key. Choose **Reset these two columns** or **Reset all
column widths**. Double-clicking a divider restores just that pair.
Escape closes the menu without changing the table.

Call
`element.grid.resetWidths()` after the grid is ready to restore every width
while keeping filters, sorting and order. The grid model also accepts a list
of field names. Save and load the complete grid state to persist manual
widths alongside the set of resized fields.

For a wide table, try **Frozen Columns** in the [grid gallery](https://pdxui.com/components/pdx-data-grid).
Use `resize-mode="flex"` to set the width of one column at a time. When the
columns already fill the viewport, widening a fixed column can extend the
horizontal scroll range. Flexible columns share any remaining space at release.
Double-click a handle to restore that column alone.

In this mode, drag a frozen column by its edge facing the scrolling area.
The left group grows to the right and the right group grows to the left,
including in RTL. When dragging, the grid leaves room for the first scrolling
column, up to a third of the viewport. For narrow layouts, reduce the number
of frozen columns as the gallery does. Setting widths in code or shrinking
the viewport can still leave too little room for the centre.

## Driving a grid from a chart

The [funnel example](https://pdxui.com/components/pdx-chart) binds `::selection` and filters a
grid from the selected records. A mark identifies a series and the original
row index. Supply a unique `key-field` such as an order ID to keep the same
records selected when a source publishes a new order, even when it reuses
the same array. Bind a DataSource directly with `:source="orders"`. Initial
selection indices apply to the first nonempty batch. A row absent from
the new data leaves the selection. If you also replace the selection, that
new selection wins. Sankey nodes and treemap paths have their own identities.

Listen for `pdx-point-hover` and `pdx-point-focus` to preview a point.
The detail includes the series, index, value and datum. A null detail clears
the preview. Click or Enter emits `pdx-point-click`. To show a custom menu,
handle `pdx-point-context`, read its `point` and viewport coordinates
`x` and `y`, and call `preventDefault()`. Shift+F10 and the Menu key
work on a point reached with the arrow keys.

| Type | Point interaction | Multiple selection | Legend | Viewport |
|---|---|---|---|---|
| Line, area, bar, scatter | Point or bar | Yes | Series | Wheel and pan with `zoom="inside"` |
| Pie, doughnut | Slice | Yes | Categories | Full circle |
| Funnel | Stage | Yes | Single series | All stages |
| Bullet | Measure | Yes | Single series | All measures |
| Sankey | Node | Yes | No series toggle | Whole graph |
| Radar | Vertex | No | Series | Whole plot |
| Candlestick | Candle | No | Use the table | Whole plot |
| Heatmap | Populated cell | Yes | Colour scale | Whole matrix |
| Treemap | Rectangle | No | Use the path | Drill down and back |
| Gauge | Named reading | No | None | Fixed range |

Use `histogram` and `pareto` from `@pdxui/core` when you have observations
instead of precomputed bars. The [resource report](https://pdxui.com/components/pdx-chart) samples
the browser's resource timing buffer on mount and on request. The buffer may
omit earlier requests. The report keeps only durations and initiator types.

```ts
import { histogram, pareto } from '@pdxui/core';

const bins = histogram([12, 49, 50, 201], [50, 100, 200]);
// Counts are 2, 1, 0, 1. The value 50 belongs to [50, 100).
const causes = pareto(
    [{ kind: 'script', ms: 90 }, { kind: 'style', ms: 10 }],
    request => request.kind,
    request => request.ms,
);
```

Histogram boundaries must be finite and strictly increasing. Empty bins stay
in place and a null endpoint denotes an open end. Missing and nonfinite
observations are skipped. Round labels after grouping to preserve boundaries.

Pareto counts each row once unless you supply a weight. Weights must be finite
and nonnegative. Invalid boundaries, weights or an overflowing total throw a
`RangeError`. Ties follow the order of first appearance. The cumulative share stays at zero if all weights are zero.

Pass the results directly to `pdx-chart`. Use `type="histogram"` for
`HistogramBin[]` and `type="pareto"` for `ParetoRow[]`. The presets set
the fields, series and axes. Set `series-names` for the legend, tooltips
and accessible table. A click or Enter returns the bin or ranking row in
`pdx-point-click.detail.datum`, including the exact boundaries or share.

```pdx
<template>
  <pdx-chart type="histogram" title="Duration (ms)" :data="bins" series-names="Requests"></pdx-chart>
  <pdx-chart type="pareto" title="Time by resource type" :data="ranking" series-names="Time (ms),Share"></pdx-chart>
</template>
<script>
import { histogram, pareto } from '@pdxui/core';

const requests = [{ kind: 'script', ms: 90 }, { kind: 'style', ms: 10 }];
const bins = histogram(requests, [25, 50, 75], row => row.ms);
const ranking = pareto(requests, row => row.kind, row => row.ms);
</script>
```

The histogram reads the selected field in one pass. Columns have equal
width and show counts, even when intervals differ in duration. Use equal
steps to compare frequency per unit. `[25, 50)` includes 25 and excludes 50.
Supply `x-field` for custom labels on enriched bins.

Pareto preserves rank even for numeric or date-like keys. The right axis
stays at 0–100% when you zoom or hide the bars. Labels round shares to the
nearest percent. Read `datum.cumulative` for calculations. To show a shared
DataSource, bind `:source` to a source of bins or ranked rows instead of
`:data`. Group the whole population before paging. A raw page of records
describes just that page.

For a funnel, pass stages in process order. Width follows the largest count. The percentage
in the tooltip compares the stage with the first available count. If that
count is zero, the chart shows counts alone. A missing count skips a stage.
A confirmed zero stays selectable as an empty circle. On small screens the
chart shortens long labels or values to fit. Focus the chart and use Up and
Down to read the full label and value, then Space to toggle the stage.

Bind `::selection` with `selectable="multiple"` and give every stage a
stable `key-field`. Filter a second view by the selected marks' indices in
the current data. Compute step conversion **before** filtering that view,
so hiding a row leaves the denominator intact. In **Conversion pipeline**,
2,100 trials represent 50% of 4,200 sign-ups and 21% of 10,000 visitors.

For a heatmap, set `x-field` and `y-field` to the column and row keys.
Set `value-field` explicitly when you also have a numeric ID. Coordinates
use the first appearance of each label. A finite reading of zero is a value.
Missing, blank and invalid readings leave gaps. At repeated coordinates the
last finite reading wins. The data table retains the original records.
Arrows follow rows and columns, skipping gaps. Home and End reach the first
and last populated cells. Enter or a tap reports the original record in
`pdx-point-click`. Set `selectable="single"` to pin one reading or
`selectable="multiple"` to compare cells. Click, Enter and Space toggle a
cell. Each mark uses the value field as its series and the original row
index. The outline preserves the colour scale. Use `before-selection` to
veto a change. See **Visits by day and hour** under Specialized.

For more than 500 rows, **View chart data** opens a table with 100 rows
per page. Close it to release the table rows. Arrow keys, Home and End on the
figure still cover the whole plot. The pager is loaded only for large data.
Smaller charts keep the full table as the figure's accessible description.

For selectable charts use Space to toggle a point. Call `preventDefault()`
on `before-selection`, `before-legend`, `before-zoom` or `before-drill` to
decline a proposed change. Use `pdx-range-change` to read the accepted row
range, from `start` inclusive to `end` exclusive. A zoom narrows the keyboard
walk and keeps the full accessible table available. A treemap reports the
accepted path in `pdx-drill`. Use stable business keys when filtering a
different dataset with these events.

## Choosing filter values

Use `filter-mode="row"` for a few simple comparisons. A narrow column
stacks the operator above the editor. The accessible name and tooltip keep
the full operator. Use `show-toolbar` for a panel with room for ranges,
multiple values and dates. It also keeps filters reachable when a grid
switches to cards. Choose one mode for the lifetime of a query.

Declare a reference such as `00123` as `type: "text"` to preserve leading zeros. Use
`number` or `currency` for arithmetic comparisons. A boolean presents All, Yes and No.
Choosing All clears the condition. A relative date such as Today needs no value.
The grid and the filter builder share this editor. Open it from the keyboard
to start editing or tap to inspect the filter before focusing a field.
Escape discards the draft. After Apply in the builder, Enter edits the chip
again and Tab reaches its remove button. Add condition opens a second rule.
Choose AND or OR and review the combined rule before applying it. Removing
the second condition discards its draft. For an open range, leave one end
empty. For example, a maximum of 100 produces `[null, 100]`.

Use the same `FieldDefinition[]` for the builder's `fields` and the grid's
`toColumnDefs(fields)`. The two panels share operator overrides, named
formats and currency labels. The query keeps the original keys and numbers.
For a list, set `searchable: true` to offer search even for a few options,
or `multiple: false` to allow a single choice. The corresponding column
settings are `filterSearchable` and `filterMultiple`. Set
`filterOperators: ['notin']` to exclude the selected values.

- Use `filterOptions` on a column for a fixed list of labels and keys.
  Choose stable scalar keys. A numeric key and its string representation
  are different filter values.
- Use `filterSet: true` on a field or column for distinct values from the
  bound source. The panel asks `source.distinctValues(field)` when opened.
  A blank represents `null`. The built-in source can request all records
  to compute this list. For large remote datasets, prefer a paged lookup.
  If provided, the lookup takes precedence over distinct values.
- For a server lookup use `filterOptionsSource` on the column or
  `optionsSource` on a FilterBuilder field. Both accept the same loader.
  Pass `request?.signal` to the transport. Start at `request?.offset ?? 0`.
  Return the page as an array of `{ label, value }` pairs. When the server
  has another page, call `request?.more?.()` before returning this one.
  The panel offers a next page. The inline select has no page button, so
  return a complete match list or use the panel for large lists.

Closing a panel or typing a new query cancels the previous request.
An adapter that ignores cancellation cannot replace newer results.
Listen for `pdx-load-error` to report transport failures. For a saved
query, change `saved-key` when switching workspaces. This closes the
previous menu and discards any list still on its way.

### Turn a filter into a report

On [Filter Builder](https://pdxui.com/components/pdx-filter-builder), choose **By client**,
then **Average**. Northwind has two invoices, €40 and €320. Choose **Unpaid
over €100** and only the €320 invoice contributes. Click Northwind to keep
the current filters and add that client to the result.

Use one DataSource for the builder, the report and the grid. A report
projects counts and a measure across all matching records. Changing a
filter updates the report. Opening a group narrows the original query,
including any OR conditions, without duplicating editable filter chips.

```ts
import { createDataSource, createQueryReport } from '@pdxui/core';

const invoices = createDataSource({
    data: [
        { id: 1, client: 'Northwind', balance: 40 },
        { id: 2, client: 'Northwind', balance: 320 },
    ],
    pageSize: 1,
});
const report = createQueryReport(invoices, 'balance');
report.by('client', 'average');
```

Even on a one-row page, the first row in `report.rows()` has a count
of 2 and a result of 180. Render each row's `value` as its label.
Call `report.drill(row)` with the original row to show its invoices,
then `report.back()` to restore the report. Show a return button while
`report.detail()` is set. Changing the filters replaces the drill and
prevents Back from overwriting the new query. Use `report.by('')` to
return to matching records without a drill.

Read `invoices.isLoading()` and `invoices.error()` before displaying an
empty state. The report hides prior totals while loading or on error,
and rejects stale rows. Dispose the source when its owner goes away.

For several group levels or measures, use `invoices.setGroup()` and
`invoices.groups()` directly. Count includes nulls. Numeric measures
skip nulls and NaN. The example requests `balance_count` and
`balance_average` in each group's `aggregates`.

A remote transport must read `request.group` and return `groups` computed
over the same filtered result. Project only the fields needed for display.
Resolve relations and enforce allowed fields and measures on your server.
Avoid rebuilding the full result in the browser just to compute a total.

## Selecting across pages

With `selection: { mode: 'multiple' }`, `await source.selectAll()` asks the
transport for every matching row and stores its ID. Changing pages keeps that
request valid. Changing the filter, search fields or reactive parameters, selecting
again, clearing the selection or disposing the source invalidates the pending
result. A failed read rejects the call.

The grid first selects the current page. Its follow-up action selects all matches
and emits `pdx-selection-change` with `selected` and `count`. The selection contains
explicit IDs. For large remote collections, factor the full read into the cost of
offering that action.

For a million rows, offer a separate application command backed by a server
snapshot. Keep the grid's explicit selection for the page. A snapshot identifies
the matching data revision, filter and user. Display the server count minus the
distinct excluded IDs that belong to that snapshot. For example, an application
can send this request body to its own bulk endpoint.

```json
{ "snapshot": "urgent:4", "action": "close", "exclude": [1, 100, 999999] }
```

The server resolves the snapshot for the current user, rejects expired snapshots,
checks permission per row and returns the changed count and rejected IDs.
Offer a new selection on a changed query. Associate undo with the accepted
fields of that operation, so a later write survives. This wire format is an
application example. The grid event always carries explicit IDs.

## Export: the rows, as a file

A grid of business data that cannot be exported is the most reliable complaint a line-of-business
application receives. `<pdx-data-grid show-toolbar>` has an **Export** menu — CSV or Excel — and
either file holds what the user is looking at:

- **the rows the filter and the sort select** — not the page. Somebody who narrowed 8000 rows down
  to 40 wants the 40, and `source.getAllRows()` is the trip that fetches them (the same `all: true`
  request `getAllIds()` makes);
- **a selection wins.** Four ticked rows and Export means four rows;
- **the columns on screen**, in their order, under the header the user reads, through each column's
  own `format` — so a coded value exports as «Closed» and not as `closed`.

**Ctrl+C** (Cmd+C) on the grid copies the same way, with no file: the selected rows, with their
header, or else the focused cell, formatted as the cells show them. The clipboard gets tab-separated
text, which a spreadsheet pastes as cells, and an HTML table for a mail editor. A text selection
made with the mouse is left to the browser, and `copyable="false"` turns the keystroke off.
The grid captures the selection at the shortcut. `pdx-copy` reports the number of
rows and columns after a successful write. Listen for `pdx-copy-error` and check
`event.detail.error` if reading the selection or writing the clipboard fails.
Leave the selection available for retry.

With `cell-selection` a reader selects a **rectangle of cells**, as in a spreadsheet: a drag across
cells, Shift+click from the first, Shift+Arrow and Shift+Home/End from the focused cell, Ctrl+A for
every cell. The cells are marked `aria-selected` and outlined, and Ctrl+C copies them as a block of
tab-separated cells, with no header. `pdx-range-change` reports the top-left and bottom-right cells,
and `getRange()` / `clearRange()` read and clear it. A plain arrow collapses the range.

The file is UTF-8 with a BOM (without it Excel shows accented text as mojibake) and CRLF line
endings, which is what RFC 4180 says.

The serialiser is public, for an export that is not a grid's:

```ts
import { toCsv, saveBlob } from '@pdxui/core';

const csv = toCsv(rows, [
  { field: 'reference', header: 'Ref' },
  { field: 'status', header: 'Status', format: (v) => t(`status.${v}`) },
]);
saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'export.csv');
```

`csvCell(value)` is one cell of it, and it is where the four rules live: a comma or a quote or a
newline is quoted (RFC 4180 doubles the quote), and a value STARTING with `=`, `+`, `-` or `@` is
prefixed with an apostrophe — `=HYPERLINK(...)` in a CSV is a formula the spreadsheet will run, and
that is how an export becomes an attack on whoever opens it. The value is kept, marked as text.
A number is written as it is: it cannot carry a formula, and a column of balances must still sum.

Excel is `toXlsx`, with the same arguments, and it returns the file itself:

```ts
import { toXlsx, saveBlob } from '@pdxui/core';

saveBlob(toXlsx(rows, columns), 'export.xlsx');
```

It needs no dependency: a workbook is six small XML parts in a ZIP, and the ZIP is stored rather
than compressed. What it adds over the CSV is **types** — a number is a number the spreadsheet can
sum, and a date (a `Date`, or an ISO `YYYY-MM-DD` string) is a date it can sort, shown in the
reader's own short-date format. Everything else goes through the column's `format`, as in the CSV.
No formula is ever written: a value starting with `=` is a text cell, by construction.

## Live data: a push from the server

A list that does not change when a colleague changes a record is the moment a business application
stops being believed. The framework ships **no socket client, on purpose** — the transport is your
decision, and a framework that picked one would be picking it for every application. What it ships
is the bridge, and the answer to what happens after it. A server-sent event stream can be read through
the client, middleware included, with `responseType: 'stream'`, which answers the body unread. On a
Pragmatic backend, `@pdxui/pragmatic` reads its `[Sse]` streams this way, on the
[Using PDX with Pragmatic](pragmatic.md) page.

**The bridge.** `fromCallback(setup)` turns anything that calls you back — a WebSocket, an
`EventSource`, an SDK subscription — into a signal. `setup` returns the disposer, so the
subscription dies with the component:

```ts
import { fromCallback } from '@pdxui/core';

const lastEvent = fromCallback((emit) => {
    const socket = new WebSocket('wss://example.test/tickets');
    socket.onmessage = (m) => emit(JSON.parse(m.data));
    return () => socket.close();
});
```

**The other end.** A pushed change goes into the source with `applyServerChange`, and the choice of
method is the whole difference between a live list that is pleasant and one that is maddening:

```ts
$watch(lastEvent, (event) => {
    if (!event) return;
    const outcome = source.applyServerChange({ type: event.type, item: event.row });
    if (outcome === 'shadowed') notice = 'This record changed on the server while you were editing it.';
});
```

`applyServerChange` writes into the loaded page *underneath* the change set: it records nothing to
sync, sends nothing back, and **reloads nothing**. Reloading is what loses the selection, the scroll
offset and an open editor — so `refresh()` on every push is the mistake this exists to prevent.
`update()` is the opposite direction: it records what the *user* did, and putting a server push
through it tells the screen three untrue things — that there is unsaved work, that it should be sent
back to the server that just sent it, and that a rollback should restore the pre-push value, which
no longer exists anywhere.

It returns what it did:

| | |
|---|---|
| `applied` | it is on screen now |
| `shadowed` | the row has an **unsaved local edit**, so the user still sees theirs; the server's value is underneath, and a rollback will land on it. Tell them something arrived |
| `ignored` | it is not about this page — a row this page does not hold, or a creation the current filter excludes. The next read will pick it up if it belongs |

**Write through, or invalidate and refetch?** Write through for a change the server has already
described in full: it is one row, it is already here, and a refetch costs a round trip to learn what
the push just said. Refetch — `source.refresh()`, or `invalidate` for a `resource` — when what
changed is *unknown*, which is the reconnect case below.

**When the connection drops.** What happened while you were not listening is gone; a client that
pretends otherwise is worse than one that admits it. Two things, and both are the application's
job because only it knows what stale costs here:

1. **say so while it is down** — a list that claims to be live and silently stopped receiving is
   worse than one that never claimed;
2. **on reconnect, re-read** rather than guess. You do not know what you missed, so ask.

```ts
async function reconnect() {
    await source.refresh();     // what was missed is unknown: ask, do not guess
}
```

**A push racing an optimistic write.** The user is mid-sentence in a field and the same record
changes on the server. `applyServerChange` returns `shadowed` and keeps their edit in front of them
— yanking a field from under someone is the worse failure — while the server's value replaces the
`original` underneath, so `cancelChanges()` lands on what the server now says instead of restoring a
value nobody holds any more.

A worked screen with all five: `packages/showcase/src/pages/tickets.pdx`, with its feed in
`src/data/live.ts` and the measurements in `tests/live-data.spec.ts`.

## Long lists: when 50 000 rows are 15 elements

A grid renders one row element per row, and at some size that stops being viable — not because
rendering is slow but because the DOM is. **Virtualisation** renders only the rows the viewport can
show, plus a few above and below, and moves them as you scroll.

```pdx
<template>
  <pdx-data-grid :source="rows" :columns="cols" virtual-scroll row-height="40" max-height="400" />
</template>
<script>
import { createDataSource } from '@pdxui/core';
const rows = createDataSource(Array.from({ length: 10000 }, (_, id) => ({ id, name: 'User ' + id })));
const cols = [{ field: 'name', label: 'Name' }];
</script>
```

Measured on this repository's own harness
(`packages/responsive/tests/integration/ui-components/virtual-rows.spec.ts`): over 200 rows, over
5 000 and over **50 000**, the grid keeps **15 row elements** in the DOM. Two hundred and fifty
times the data, the same page. The scroll height still describes the whole set — 50 000 × 40px —
so row 49 000 is reachable; it is the DOM that is windowed, not the data.

**When you need it.** Not at 200 rows: a plain grid renders those in one pass and costs you
nothing, while virtualisation costs the three things below. The threshold is where the DOM starts
to be the bottleneck, which for a grid of a few columns is in the low thousands. Measure your own
case — the harness above is the shape of the measurement.

**What stops working when you turn it on.** Each of these is a real consequence, and better read
here than discovered:

- **Row height is fixed.** The grid's virtualisation places rows by number, so it sets every row
  to `row-height` (42 when unset) — the arithmetic that turns a scroll offset into a row index
  needs one height, not a measurement per row. A grid whose rows size themselves to their content
  is not a candidate. **Inline editing requires a non-virtual grid.** Recycled body rows
  cannot host a stable editor. For large datasets, open a separate form on row click
  or use a paginated grid with `editable`. The reverse is guarded: `row-height` **without** `virtual-scroll` does
  nothing, and the component says so rather than letting you believe otherwise.
- **Cards are not virtualised.** A grid with `mobile-layout="cards"` that is narrow enough to show
  cards renders every row: a card is as tall as its fields, which is exactly the varying height a
  window cannot place. Widen it past `cards-below` and the virtual window comes back. A phone list of
  thousands of records wants paging, not cards over the whole set.
- **The browser's Ctrl+F finds only what is rendered.** Fifteen rows, not fifty thousand. If
  finding a row matters, the search has to be the grid's (a filter over the source), not the
  browser's.
- **Printing gets the window, not the table.** A print of a virtualised grid shows the rows that
  were on screen. Export the data instead — see *Export* above.
- **The row count a screen reader announces** is the number of rendered rows unless the grid says
  otherwise: check what your own set needs before promising accessibility over a windowed list.

**A list that is not a grid** — a card feed, a picker, anything with its own markup — is a `@for`
with `@virtual` ([Lists](https://pdxui.com/docs/template)). Its runtime, `eachVirtual`, puts the rows in view inside
the element around the `@for`, between two spacers. `<pdx-list virtual>` is that same runtime behind
a prop: its rows, its `item` snippet and its `source` (a DataSource pages in as the end comes into
view) stay as they are, the list scrolls inside `--pdx-list-max-height` (24rem by default), and every
row still says its place in the whole set with `aria-setsize` and `aria-posinset`. `item-height`
is the first guess at a row's height; rows are measured as they render. A list with
`selection="single"` or `"multiple"` is a listbox, and `::selected` holds the ids:

```html
<pdx-list :items="contacts" virtual item-height="48" selection="multiple" ::selected="picked" />
```

`<pdx-listbox virtual>` is the form field over the same runtime. Its focus stays on the list, which
names the active option with `aria-activedescendant`, so a key that reaches an option out of view
(End, a letter) scrolls it in before the name points at it, and the option stays drawn while the
list has focus. Not with `group-field`: grouped options are all drawn, and a dev warning says so.

```html
<pdx-listbox label="Customer" name="customer" virtual :items="customers" ::value="chosen" />
```

Under all of them is the virtualizer itself, which code of your own can use directly. `<pdx-select>`
is the library's own caller of it:

```ts
import { createVirtualizer } from '@pdxui/core';

const virt = createVirtualizer({
    count: () => rows().length,
    estimateSize: () => 40,
    uniformEstimate: true,           // one estimate for all unmeasured items
    getScrollElement: () => listEl,
    overscan: 3,                     // extra items above and below (the default)
    gap: 0,
    horizontal: false,               // true windows columns instead of rows
});

virt.items();          // the visible slice, reactive: { index, start, size } each
virt.totalSize();      // the height the inner spacer needs, in px
virt.scrollTo(4_200, { align: 'center' });
virt.measureElement(el);   // hand it a rendered row: its real size replaces the estimate, and stays current
virt.dispose();
```

**The honest limits.** `estimateSize` is a guess and `measureElement` is how it stops being one.
`estimateSize` may read signals: a size you know without measuring — a row as tall as a setting —
is computed again when they change, and the offsets after it follow.
Set `uniformEstimate: true` when every unmeasured row has the same estimate.
The virtualizer can multiply by the count and jump straight to a distant offset
until individual measurements arrive. A reactive height still works. Leave it
off when the estimate depends on the row index.

Hand it each row you render, with `data-virtual-index` on it. It measures the row and keeps a
`ResizeObserver` on it, so a row that changes size later — an image that loads, text that wraps on
resize — is measured again and the rows after it move. A row above the viewport that changes size
moves the scroll position by the same amount, so what the reader is looking at stays put. And
`scrollTo` corrects itself once the rows it lands on are measured, to within a pixel; measured in
Chromium on 2 000 rows of 24 to 120 px (`virtualizer-heights.spec.ts`). Variable heights work *if you
call `measureElement`*, and jump if you do not. **Horizontal virtualisation is the same code with
`horizontal: true`**, and windows one axis: a grid with both thousands of rows and hundreds of
columns is not something this handles today. And `dispose()` is not optional — the observers and
the scroll listener outlive the component that made them.

## Organization chart

For a complete employee directory, use `createHierarchy` from `@pdxui/core` with `id`, `parent` and `label` selectors. Bind `roots` to `pdx-tree`, share the selected ID with a chart, and use `path(id)` for the chain of managers and `find(query, limit)` for name search. A root has a null or undefined parent. Unknown parents, cycles and duplicate IDs throw a RangeError. For partial data use the tree’s lazy loading instead.

[Explore the directory](https://pdxui.com/components/pdx-tree) with either the chart or the keyboard outline.

## Loading a known schema

For the first load, reserve the height of the heading and visible rows even
during the delay. [Skeletons from a schema](https://pdxui.com/components/pdx-spinner) uses
`@await (ready) { minMs: 150 }` with an `@loading` branch. A fast result
never paints a placeholder. The compiler can hoist the fixed heading's
markup. The table instead iterates the visible column definitions produced
by `toColumnDefs`, so changing the schema updates both branches. Keep the
same table layout and row heights. Give numeric shapes a shorter width.

Set `aria-busy` on the region and `data-pdx-busy="own"` when providing
your own feedback. Hide decorative shapes from assistive technology and
leave interactive controls outside them. Respect reduced motion. For a
refresh with usable data, keep the current content while the request runs.

When you have neither a schema nor a loading template, `showSkeleton(el)`
measures existing DOM. Call the returned cleanup when the request settles.
An older cleanup cannot remove a newer placeholder. The original nodes,
busy state and inline colors are restored. Detaching a custom element
still invokes its lifecycle. Prefer a template for an active form.

## KPIs with incomplete reports

A missing reading and zero have different meanings. Keep the period visible, replace missing data with a status message and omit its trend, sparkline and progress. For a real zero keep all three. Give progress a target label in the same currency as the value and give the sparkline a localized summary. Update a single live status when the report changes.

[Compare missing and zero revenue](https://pdxui.com/components/pdx-statistic) in English or German.

## Pivot grid

Choose [Pivot Grid](https://pdxui.com/components/pdx-pivot-grid) for interactive reports
with nested groups, filters and selectable ranges. For a single measure
in a [Data Grid](https://pdxui.com/components/pdx-data-grid), use `pivotTable` to shape a
complete local dataset into rows and columns. Here each row represents
one store and each column represents one quarter.

```ts
import { pivotTable, toCsv } from '@pdxui/core';

const orders = [{ store: 'Lyon', quarter: 'Q2', amount: 95 }];
const report = pivotTable(orders, {
    row: order => order.store,
    column: order => order.quarter,
    value: order => order.amount,
    header: 'Store',
});
const footer = [{ id: 'All stores', ...report.totals }];
const csv = toCsv([...report.rows, ...footer], report.columns);
const details = report.records('Lyon', 'Q2');
```

Bind `report.rows` to `data`, `report.columns` to `columns` and `footer`
to `pinned-bottom`. Choose a footer ID outside the set of row keys.
The grid can sort the rows without changing the order in this CSV.
Use the cell snippet to open the records behind a value. The original
column key for field `c0` is `report.keys[0]`. Keys keep their original
types and order of first appearance. Refresh both rows and columns when
regrouping. Store a selected key instead of its position.

Omit `value` to count records. Supplying it defaults to a sum. Other
measures are `count`, `min`, `max` and `avg`. Averages use the original
observations for both margins. A missing intersection has no field, so
a real zero remains distinguishable. Numeric measures follow
`aggregateColumn` and ignore null and NaN. Choose `totalHeader` for
a localized or measure-specific label.

The result retains references for drill-down. Use virtual scrolling for
many rows and limit the visible column dimension, since the grid renders
all columns of a visible row. For paged remote data, group on the server
and return the row slice with the corresponding columns and full totals.
Bind these directly and fetch details by both keys under the same filter.
Computing totals from just the local page would understate the result.

### Multiple measures and nested axes

Use [Pivot Grid](https://pdxui.com/components/pdx-pivot-grid) to compare sales, counts or
averages at several levels. One layout drives both axes. With `configurable`,
the reader can move fields and change their order. Save the value of
`::layout` to restore that arrangement later. The open branches are local
to the current view.

```pdx
<template>
  <pdx-pivot-grid label="Shop performance" :source="orders" ::layout="report"
    :labels="['Sales', 'Orders']" configurable search filterable cell-selection cell-menu exportable
    @pdx-drill="matches = $event.detail.records.length">
    @snippet detail(records, scope) {
      @if (scope === 'loaded') { <p>Only loaded orders are shown.</p> }
      @for (records as order; track order.id) {
        <p>{{ order.shop }} · {{ order.sales }}</p>
        <pdx-button @click="orders.patch(order.id, { sales: order.sales + 10 })">Add 10 to order {{ order.id }}</pdx-button>
      }
    }
  </pdx-pivot-grid>
  <p role="status">{{ matches }} matching orders</p>
</template>
<script>
import { createDataSource, type PivotLayout } from '@pdxui/core';

type Order = { id: number; region: string; shop: string; quarter: string; sales: number };
const orders = createDataSource<Order>([
  { id: 1, region: 'North', shop: 'Lyon', quarter: 'Q1', sales: 1800 },
  { id: 2, region: 'North', shop: 'Lille', quarter: 'Q2', sales: 900 },
]);
let report = $signal<PivotLayout<Order>>({
  rows: ['region', 'shop'], columns: ['quarter'],
  measures: ['sales', { aggregate: 'count' }],
});
let matches = $signal(0);
</script>
```

For a local array, bind `:data` instead. A supplied `source` takes
precedence. Filter or edit the source once and all its views update.
The caller owns it. Replacing the source or removing the component leaves
the source available to other views. Retry calls `source.refresh()`.

A bare measure sums a numeric field. Use `{ field: 'sales', aggregate: 'avg' }`
for a weighted average, or choose `min`, `max` or `sum`. Count includes
every record. Missing or nonfinite observations do not contribute to
numeric measures. An empty intersection and an all-missing measure both
display a dash. Zero remains selectable. The `pdx-drill` event carries
`rowId`, `columnId`, the zero-based `measure`, the original `records` and
the `scope`. The table renders a window on both axes. Export includes
all expanded groups, even those outside the viewport.

### Sort and filter a pivot

Select a measure heading to sort its sibling groups by that value.
Select the row heading to sort by the dimension at each level. The cycle
is ascending, descending, then original order. Shift adds a second
criterion. The primary heading carries `aria-sort`. Children remain with
their parent, missing values sort last and totals stay pinned. Sorting
does not reorder the source or request new data. Bind `::sort` to a
`SortDescriptor[]` signal to save or restore the priority list with the
layout. Keep the emitted keys. A column's `sortKey` identifies the path
and measure even when the column moves. Changing the axes in the panel
resets sorting.

Add `filterable` to open the same condition editors used by Filter Builder.
The panel loads on demand. Without `fields`, the component infers the
axis and measure types from the first record. Pass an explicit
`FieldDefinition[]` for dates, enums, options loaded on demand, or
`filterSet: true` to list distinct values from the array or source. The filter
applies to the original records before aggregation. Counts, averages,
totals, CSV and detail rows reflect the result.

For an array, `::filter` carries the current descriptors. With a DataSource,
set the initial filter on the source. Editing a chip updates every view
bound to that source. Opening the panel leaves the query alone. Clearing
the chips keeps filters on other fields and complex conditions the panel
cannot edit. A server must enforce permissions on every read and write.

### Filter or sort from a heading

Add `column-menu` to offer sorting on each heading. Open the menu with
the three dots, a right-click on the heading, Alt+Down or Shift+F10. Choose a direction to replace the
sort, or **Then sort** on another heading to break ties. Escape returns
focus to the menu button.

Combine `column-menu` with `filterable` to filter a dimension. In
[One source, two views](https://pdxui.com/components/pdx-pivot-grid), choose **Keep only June**
on the June amount. The two invoices total 280. Choose **Filter Team**
on the first heading and select Studio to isolate 60. **Clear column
filters** on June restores all three Studio invoices, totalling 260.
The team filter stays in place.

On a nested heading like 2026 / Q1, **Keep only** sets both dimensions
in one update. A subtotal uses only the levels named in its heading.
On a total heading you can filter groups or sort. To filter individual invoice
amounts before summing them, use **Filters** in the toolbar.

### Filter groups after aggregation

Use **Filters** to choose the records that enter the calculation. To
choose which groups appear in the report, add `column-menu` and
`filterable`, open a measure heading and choose **Filter groups by**.
A group filter belongs to the report. It leaves the query and any detail
grid sharing the same DataSource untouched.

Try **June · Amount** in [One source, two views](https://pdxui.com/components/pdx-pivot-grid).
Choose **Greater than** and enter 100. Only Sales qualifies, with 220 in
June. The invoice list still contains all four records. **Clear group
filters** brings the report total back to 480.

- The test runs on the most detailed row groups. With Region and Shop,
  it selects shops, even when a region is collapsed. A matching shop
  keeps its records for every month. Use a total heading to compare the
  full period.
- Subtotals, grand totals, drill-down, copy and export use the retained
  groups. Averages use the original observation counts. A missing
  observation matches **Is empty** and never counts as zero.
- Bind `::having` to save the conditions with the layout. Use the measure
  column's `sortKey` as the descriptor's `field`. Headings keep their keys
  when sorted or moved by scrolling. Moving a field between axes in
  **Arrange fields** clears these conditions. Restore matching conditions
  when replacing the layout programmatically.
- On a partial source the report tests loaded groups only. For a global
  result pass the conditions as the third argument of
  `pivotMatrix(records, layout, having)` on the server, after filtering
  records and before slicing the view.

### Search within filtered records

Add `search` to search the fields on both axes. With the example above,
type a shop name or a quarter. To limit the search to a shop and its
region, add `:search-fields="['shop', 'region']"`. The match can be in
either field. A record must also satisfy the filters. For instance, in
[One source, two views](https://pdxui.com/components/pdx-pivot-grid), filter Team to Studio,
then search for June. The invoice list and the total both narrow to 60.
Clear just the search and Studio's total goes back to 260.

The box waits 300 ms after typing or the end of composition. Enter applies
the term immediately. Bind `::search-term` for local arrays. A DataSource
owns the term and fields when supplied. Call `source.setSearch('Lyon',
['shop'])` to update all views. Pass an empty string to clear the term.
The server sees one OR group of `contains` conditions alongside the filters.
Use matching search fields when several controls write to the same source.
To produce the same descriptors for a custom view, call
`withSearchFilter(filters, term, fields)`.

### Work with the records behind a value

Try **One source, two views** in [Pivot Grid](https://pdxui.com/components/pdx-pivot-grid).
Select **200** under May for Studio. Change invoice 1 from 90 to 140 and
press Enter. The May sum becomes 250, the average becomes 125 and the
report total becomes 530. Duplicate or remove an invoice to see all
three values change again. **Reset amounts** discards all local changes.

With `cell-menu`, right-click a populated cell or press Shift+F10.
**View records** runs the same action as selecting the value. **Copy value**
copies one formatted number. **Copy selection** appears inside a multi-cell
range. Set `:copyable="false"` to remove both copy commands.

Use `pdx-drill` for a one-time event with the records and axis keys.
Use `@snippet detail(records, scope)` for a live view below the report.
The records follow the same intersection as data changes. The panel closes
when no records remain. The snippet owns its commands. Use stable IDs and
write through the original source with `patch`, `add` or `remove`. These edits
are local until the source syncs. Call `sync()` to persist pending changes
with a configured transport. This applies to the whole source. A scope of
`loaded` means only the current subset is available. The invoice demo makes
that subset read-only.

During the initial request a skeleton replaces the totals. A refresh
keeps the previous rows visible and marks the report busy. After a
failed initial request, **Retry** requests the data again.

### Freeze or hide a comparison column

In [Ten years of deliveries](https://pdxui.com/components/pdx-pivot-grid), open the menu
beside January and select **Freeze column**. Scroll to the last year to
compare it with January. **Unfreeze column** returns it to its original
position. **Hide column** removes a measure from the visible report,
clipboard and CSV. **Show all columns** restores hidden measures.

Enable `column-menu freezable hideable` to offer both commands. Use
`::frozen-columns` and `::hidden-columns` to save the two arrays of
`sortKey` values with the layout. To keep the first measure's grand
total at the start, bind `:frozen-columns="['0:[]']"`. The order of
the frozen keys sets the display order. A hidden column keeps its
position preference. Collapsing a year temporarily removes its months.

The row labels stay at the leading edge. The report reserves room for
another measure before locking a column in place. On small screens the
remaining frozen columns scroll in their preferred order and lock again
when space permits. A divider never moves space across this boundary.

Hiding a column changes presentation only. Its values still contribute
to totals, filters, sorting and drill-down. For a custom report, pass
`columnIndices` to `view.slice` to read disjoint tracks without building
the intervening cells. Use zero-based indices, including any desired
totals. The returned fields and ARIA indices retain their original
positions. The normal contiguous range always includes the margins.

### Resize pivot columns

Try **Ten years of deliveries** in [Pivot Grid](https://pdxui.com/components/pdx-pivot-grid).
Drag the divider between January and February. The two columns share their
combined space, so later months and the outer edge stay put. Press Escape
to cancel. With a measure heading focused, Alt+Left or Alt+Right moves its
divider by 10 pixels. The directions follow the screen, including in RTL.

Enable `resizable` for these controls. Double-click a divider or press
Alt+Home on its heading to return both columns to automatic sizing.
**Reset column widths** also clears saved widths in collapsed groups.
With `column-menu`, the heading menu offers a pair reset.

Bind `::column-widths` to a `Record<string, number>` to save widths in CSS
pixels. Each key is the column's `sortKey`, available from
`view.columnKey(i)` without projecting any rows. Index zero is the first
measure. Totals follow the last group. Hidden months recover their widths
when expanded. Store a separate map per layout and clear it when changing
the dimensions or measure order. Moving a field in the built-in panel
does this automatically. Use `column-widths-change` for edits and resets,
or `pdx-column-resize` for a committed drag or keyboard step. Its detail
contains the leading field key, its width and the updated columnWidths.

### Navigate and copy a pivot

Tab into the first heading. Use arrow keys to move one cell, Home or End
to reach the ends of a row and Page Up or Page Down to move ten rows.
Ctrl+Home and Ctrl+End reach the first heading and the grand total,
including when they are outside the current scroll window. Press Enter
on a value to inspect the records behind it.

Enable `cell-selection` to drag across cells. Shift+click or Shift+Arrow
extends a range from its anchor. Ctrl+A selects the report's
numbers, including margins. Escape clears a range. Ctrl+C or Cmd+C copies
the focused value or selection as a spreadsheet rectangle. Empty cells
stay empty. The `pdx-copy` event reports the row and column counts.
Handle `pdx-copy-error` to explain clipboard failures. Set
`:copyable="false"` to leave the platform shortcut alone.

### Save a view and change its measures

Open **Arrange fields** in **Sales by region**. Add the average of sales,
move it next to revenue and collapse North. **Save view** keeps a copy in
this demo until you leave. Remove the average, then use **Restore view**.

With `configurable`, the panel offers Count plus sum, average, minimum
and maximum for numeric fields. Supply `fields` with `type: 'number'` when
the first record has blanks or the server returns aggregates. Bind
`::layout` and `::labels` to follow the order. Changing measures clears
sort, group conditions and column preferences tied to the old positions.

Call `getState()` on the element and restore with `applyState(saved)`.
The versioned copy includes both axes, measures, labels, collapsed paths,
sort, quick search, filters, group conditions, widths, pins and hidden
columns. The app chooses where to store it. Keep the copy scoped to the
same user and report schema. Validate stored values and revive date filters
before applying JSON. A shared source keeps filters outside the editor's
scope. Data, open details, focus and scroll position stay out of the copy.

For frequent single edits over immutable records, create one
`const update = createPivotUpdater<Order>()` per report and pass
`:aggregate="update"`. Replacing one item within its group reuses the
axes and recalculates affected intersections in input order. It still
scans the rows for the grand total. Changing keys, replacing several
records, changing the layout or using group conditions rebuilds the
index. Use `pivotMatrix` directly for independent snapshots.

### Server totals with a paged result

A pivot over a paged source only describes the loaded records. An unknown
total, a pending read or a failed read also gives `scope: 'loaded'`. The
margin reads **Loaded** in that case. No action silently fetches all pages.
The full report over a local array assumes the array is complete.

For a large remote query, apply the user's permissions and filters on the
server. Bind `:remote="readWindow"` instead of `data` or `source` to let
Pivot Grid request the visible range. The callback receives a
`PivotRequest<Order>` and an AbortSignal. Forward the signal to fetch.
Validate the fields and operators, apply the filter and search to the
authorized records, then return
`pivotView(pivotMatrix(records, layout, having), options).slice(range)`.
Keep the requested column order and include the ordered keys when
`range.includeKeys` is set. Superseded viewport reads are cancelled.
A copy requests its selected rectangle. CSV requests the whole expanded
view, so omit `exportable` if the server limits result size.

Use `pdx-request-detail` for the query, row and column IDs and measure.
Load matching records under the same permissions. Call `refresh()` after
saving edits. Handle `pdx-load-error` for failures. **Ten years of
deliveries** simulates this transport locally. An app that already has a
single slice can also pass its rows and columns to Data Grid with
`[slice.totals]` pinned below. Never bind summaries as raw pivot data.

```ts
import { pivotMatrix, pivotView } from '@pdxui/core';

const orders = [
  { shop: 'Lyon', quarter: 'Q1', sales: 10 },
  { shop: 'Nice', quarter: 'Q1', sales: 20 },
];
const matrix = pivotMatrix(orders, {
  rows: ['shop'], columns: ['quarter'], measures: ['sales'],
});
const view = pivotView(matrix, { labels: ['Revenue'] });
const page = view.slice({ rowCount: 1, columnCount: 1 });
const details = matrix.records(page.rows[0].id, page.columns[1].bandId);
```

The first row contributes 10. The full total stays 30. Reuse the view
across scrolls. A column offset counts measures and excludes the label
and margins. Pass `collapsedRows` or `collapsedColumns` to `pivotView`
when the user hides a branch. For details, validate both keys against the
same authorized query and layout. Rebuild the matrix after an edit and
refresh the slice and any open details together.

## Tree data: rows with children

A bill of materials, a chart of accounts, a folder listing: `pdx-data-grid` draws hierarchical rows
when it is told which field links them. Two shapes, one prop each:

```html
<!-- nested: each row holds its children -->
<pdx-data-grid :data="folders" :columns="cols" tree-children="children"></pdx-data-grid>

<!-- flat: each row names its parent; a row whose parent is not in the data is a root -->
<pdx-data-grid :data="accounts" :columns="cols" tree-parent="parentId"></pdx-data-grid>
```

For a large tree, add `virtual-scroll` and give the rows a consistent height.
The visible rows keep their expand controls and tree levels as the window changes.
Use an external form to edit a virtual row. Keep its ID so the edit still identifies
the record after its row scrolls out of view.
Ctrl+End and Ctrl+Home reach the ends of the grid even with virtual scrolling.
On the tree column, Left on a leaf brings its parent into view.

In [TreeList · hours by account](https://pdxui.com/components/pdx-data-grid), the grid draws
a window over 10,000 accounts. The editor keeps the selected ID from
`pdx-selection-change` and reads the current record from the reactive
`source.localRows?.()`. Search for **Account 0001** to reveal its group.
Select the group and add an hour. Clearing the search restores the branches
you had open. Passing a history to the source records each
`source.patch(id, changes)` for undo and redo. Export the complete local
view, including parent IDs, to preserve edits even in collapsed branches.
With a paged remote source, request a complete export from the server.

For a custom view, `flattenTree` accepts an optional `onSummary(count, parents)`
callback. It receives the retained record count and the IDs of parent rows,
including the ones behind closed branches. Use these for totals and an
expand-all action without flattening the tree a second time.

The rows are a `treegrid`: each carries its level and its place among its siblings, and the toggle
in the tree column (`tree-column`, the first column when unset) opens and closes it. Right opens a
row, Left closes it or moves to its parent, and `pdx-row-expand` / `pdx-row-collapse` say which. A
sort orders **siblings** and never moves a row out of its parent. A filter, the quick search
included, keeps every match **and its ancestors**, open, so a match is never hidden in a closed
parent. Use `data` or `createDataSource({ data, pageSize: 0 })` for a complete
local tree. The grid filters this tree without changing what other views read
from `source.data()`. To export or edit ancestors outside the filtered list,
`source.localRows?.()` returns the complete local records with pending edits
after the first read. For a page or a custom transport it returns `undefined`
and never fetches more rows. Include the ancestors of matches in each server
response so the grid can reconstruct the path.

Children can arrive later. A row whose `tree-has-children` field is true shows the toggle before
it has children, and `loadChildren(row)` is called once, the first time it is opened:

```js
grid.loadChildren = (row) => fetch(`/api/folders/${row.id}/children`).then(r => r.json());
```

`tree-expanded` lists the ids open at first; with `state-key` the rows the reader left open are open
again next time. `expandRow(id)`, `collapseRow(id)`, `expandAll()`, `collapseAll()` and
`getExpandedIds()` do the same from a script. A tree and `group-by` do not combine: the tree wins,
and the console says so.

The flattening is `flattenTree(rows, view)` from `@pdxui/core`, a pure function: the rows on
screen, in order, with their depth, parent, place among siblings and open state, for a list or a
tree view that draws its own.

## The primitives underneath

`@fetch` is a declaration over `resource()`, and the same is true one level up: the data-bound
components take a **DataSource**, and `createDataSource` is how you make one.

```ts
import { createDataSource } from '@pdxui/core';

const users = createDataSource(rows);                       // an array: everything client-side
const orders = createDataSource({ transport: myTransport }); // a server: the same API
```

```pdx
<template>
  <pdx-data-grid :source="users" :columns="cols" />
</template>
<script>
import { createDataSource } from '@pdxui/core';
const users = createDataSource([{ id: 1, name: 'Ada' }]);
const cols = [{ field: 'name', label: 'Name' }];
</script>
```

That symmetry is the point, and it is the reason to reach for it rather than for a plain array: a
grid built against `createDataSource(rows)` does not change when the data outgrows the browser — the
paging, sorting, filtering and grouping descriptors go to the transport instead of running locally.
`data()`, `total()`, `isLoading()` and `error()` are signals, so the template follows a page or sort
change without being told to. `<pdx-data-grid>`, `<pdx-entity-grid>`, `<pdx-list>` and `<pdx-select>`
all take one.

The transport is the server's dialect. `restTransport({ baseUrl })` speaks plain REST: a page as
`{ data, total }` or an array, writes as `POST`, `PUT /:id`, `PATCH /:id` and `DELETE /:id`. A write
answered `204 No Content` resolves with what it sent, and a refusal is an `HttpError` whose `data`
is the body the server sent, a ProblemDetails included. A Pragmatic backend has its own,
`pragmaticTransport` from `@pdxui/pragmatic`, which reads its paged queries and its filter
parameters ([Pragmatic backend](pragmatic.md)).

An export, a select-all across pages, a set filter's values and a source with `pageSize: 0` ask for
every row with `all: true` in the request. Both transports read it as pages up to the total, 1000
rows a page (`allPageSize`), because a backend takes `pageSize=0` as a page of no rows. A transport
of your own does the same with `readAllPages(readPage, request)`, or answers `all` in one request
when its server can.

A backend that gives no total is read until it says it has no more. A first page shorter than the
one asked may be the whole result or a page the backend capped, so one more request is made to tell
the two apart: a read with no total costs one request more than its pages.

### Cancel an obsolete search

A DataSource passes a second argument to `transport.read(request, signal)` for a
page load. The next load and `dispose()` abort it. Forward it to `fetch` to stop
network work. An adapter that only takes the request still works. The source ignores
late answers even if the server keeps working. Reads such as a separate export may
omit the signal. Keep it out of query parameters and cache keys.

A cross-page `selectAll()` has its own request. Changing the filter, search,
reactive parameters or selection, or disposing the source, cancels that request.
Paging alone keeps it valid. The grid's “select all matching” button belongs to
the page that offered it, so leaving that page also cancels the button's read.
Call `getAllIds(signal)` to control a separate read. It still materializes every
matching ID. For very large selections, send the server a versioned query with
excluded IDs and let it check permissions again when applying the operation.

Two simultaneous `distinctValues(field)` calls share a read. A failed read can be
retried. Refreshing the dataset invalidates previously cached lists.

```pdx
<template>
  <pdx-autocomplete label="City" remote :source="cities" />
  <output>
    @if (cities.isLoading()) { Loading }
    @else if (cities.error()) { Search failed }
    @else if (cities.filter().length) { {{ cities.total() }} matches }
  </output>
  @if (cities.error()) { <button type="button" @click="retry">Retry</button> }
</template>
<script>
import { createDataSource, onDestroy } from '@pdxui/core';
type City = { id: number; label: string; value: string };
const cities = createDataSource<City>({
  autoLoad: false,
  transport: {
    async read(request, signal) {
      const first = request.filter[0];
      const text = first && 'value' in first ? String(first.value) : '';
      if (!text) return { data: [], total: 0 };
      const response = await fetch('/api/cities?q=' + encodeURIComponent(text), { signal });
      if (!response.ok) throw new Error('Search failed');
      const data: City[] = await response.json();
      return { data, total: data.length };
    }
  }
});
function retry() { return cities.refresh(); }
onDestroy(() => cities.dispose());
</script>
```

The endpoint returns an array of matching cities. Replace the URL and the decoding
step for your API. The component owns the query debounce and the keyboard selection.

### Update one row during editing

Use the row identity when a server event arrives. Double-click Ada's name and keep
typing while the other record changes. The example uses a delayed update in place
of a subscription. Replace the timer cleanup with the unsubscribe function for a live feed.

```pdx
<template>
  <pdx-data-grid :source="people" :columns="columns" editable edit-mode="cell" />
</template>
<script>
import { createDataSource, onDestroy, onMount } from '@pdxui/core';
const people = createDataSource([{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }]);
const columns = [{ field: 'name', header: 'Name' }];
onMount(() => {
  const timer = setTimeout(() => {
    people.applyServerChange({ type: 'updated', item: { id: 2, name: 'Robert' } });
  }, 5000);
  return () => clearTimeout(timer);
});
onDestroy(() => people.dispose());
</script>
```

A load that fails is not "no data". `<pdx-data-grid>`, `<pdx-list>` and `<pdx-chart>` read the source's `error()` and show an alert
with a **Retry** button in place of its empty state; Retry calls `refresh()`, so the page, sort and
filter the source holds are asked for again. To say it your own way, give it an `error` snippet,
which receives the error and the retry:

```pdx
<template>
  <pdx-data-grid :source="users" :columns="cols">
    @snippet error(err, retry) {
      <p>The users could not be loaded: {{ err.message }}</p>
      <pdx-button @click="retry">Try again</pdx-button>
    }
  </pdx-data-grid>
</template>
<script>
import { createDataSource } from '@pdxui/core';
const users = createDataSource([{ id: 1, name: 'Ada' }]);
const cols = [{ field: 'name', label: 'Name' }];
</script>
```

When the app loads arrays for `<pdx-entity-grid>`, `<pdx-kanban>` or `<pdx-scheduler>`,
set `loadError` on failure and reload on `pdx-retry`. A Kanban bound to `source` reads
the error directly and refreshes the source on Retry. The same alert replaces the
content of each view. Use the `error` snippet to supply your own actions.

```pdx
<script>
const columns = [{ key: 'todo', label: 'To do' }, { key: 'done', label: 'Done' }];
let cards = $signal([]);
let failed = $signal(null);
async function load() {
  try {
    const res = await fetch('/api/cards');
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    cards = await res.json();
    failed = null;
  } catch (e) { failed = e; }
}
load();
</script>

<template>
  <pdx-kanban :columns="columns" :items="cards" :load-error="failed" @pdx-retry="load()" />
</template>
```

### Save and refresh failures

By default, `await source.sync()` reports failures through `source.error()`.
Use `await source.sync({ throwOnWriteError: true })` inside a submit handler to
catch a refused write. Both form components use this option. If the server accepts
the edit and the subsequent refresh fails, the submit succeeds. Show a refresh
action for the read error in `source.error()` so the user can reload the data
without submitting the edit twice.

### Undo and redo

A source keeps the edits it has not saved yet: `add`, `update`, `patch` and `remove` go into
`changes()`, and `sync()` sends them. With `history`, it also records each of them as a step that
can be taken back:

```ts
import { createDataSource, createHistory } from '@pdxui/core';

const orders = createDataSource({ transport: myTransport, history: true });
orders.patch(7, { qty: 3 });
orders.history.undo();      // the row is back, and so is changes(): qty 3 was never an edit
orders.history.redo();
```

Undo goes back through the change tracking, so `changes()` says the truth at each step: a value
taken back to the one the server sent is not an update that happens to match, it is no change at
all. An edit that a `sync()` has already saved is taken back by a new edit, which the next `sync()`
sends. `cancelChanges()` clears the steps, since what was discarded is not something to bring back.

`history` takes a `History` too, to put two editors on one stack: `createHistory({ limit })` is the
stack itself, with `push`, `undo`, `redo`, `transact(fn)` (several pushes, one step), `clear()`, and
`canUndo` / `canRedo` as signals for a button. It snapshots nothing: whoever pushes gives the two
operations that move the change back and forth, which is what lets one stack serve a data source and
an editor of your own. `<pdx-data-grid editable>` uses the source's history when it has one; Ctrl+Z
and Ctrl+Y on the grid, and its `undo()` / `redo()`, walk it.

### One gesture, one undo

Keep temporary positions in a page signal. At pointer release, record only the
start and end positions. On cancellation restore the start and push nothing.
For example, the following controller belongs to one mounted editor.

```ts
import { createHistory, signal } from '@pdxui/core';

const history = createHistory({ limit: 50 });
const position = signal(0);

function finishDrag(start: number, end: number) {
  if (start === end) return;
  position.set(end);
  history.push({
    label: 'Move',
    undo: () => position.set(start),
    redo: () => position.set(end),
  });
}
```

Group related synchronous changes with `history.transact(fn, label)`. Effects see
the final values and history together on transaction, undo and redo. An exception
from an undo or redo callback leaves the step available for retry. The callback
owns recovery from any partial side effects. Keep network requests outside the
transaction and record accepted changes when the response arrives.

Scope state to its owner. An editor owns its draft and undo stack. A shared
store may outlive a route when it belongs to a signed-in workspace. Clear it on
sign-out and create a fresh store and cache per server request. Browser Back
and Forward navigate the router. They do not consume data edits.

Below `@fetch` there is a `resource`, and two shapes of it are worth knowing by name:

- **`httpResource(url, options)`** — a resource over the configured `HttpClient`, where `url` may
  be a **function** and `params` a signal-returning one. Read either inside the fetcher and the
  resource refetches when they change: that is how a filter or a page number drives a request
  without an effect written by hand. The request a newer one supersedes is aborted on the network,
  as it is for `@fetch`: a search box that starts ten requests while the user types leaves one
  running, not ten. A `resource(fetcher)` of your own gets the same when its fetcher takes the
  request's signal and passes it on: `resource(({ signal }) => fetch(url, { signal }))`.
- **`resourceWhen(res, handlers)`** — renders a resource's states as a fragment, so a template
  branches on them without a chain of `@if`s. The handlers are `loading`, `success(data)`,
  `error(err, retry)` — the retry is handed to you, so the error branch can offer it. `success`
  stays on screen while a refetch runs and after a refetch that fails, so the old data is not
  covered by a spinner.

Two more you will meet rarely and should know exist:

- **`createHttpClient(config)`** — a second, independent client. `configureClient` sets up *the*
  client that `@fetch` and `getDefaultClient()` use; make your own when a subsystem needs a different
  base URL, headers or middleware chain, and keep the shared one for everything else.
- **`createCache(config)`** — the store behind the resources. `getDefaultCache()` is created on first
  use, so most applications never call this; an isolated subsystem, or a test that must not share
  state with another, is the reason it is exported. **`setDefaultCache(cache)`** replaces the
  process-wide one — for a test, or for setup code that wants different staleness or size limits.
  Call it **before** creating resources: anything already holding the previous cache keeps it.

## Choosing a record outside the first page

An order stores customer 9999. The first eight suggestions have different IDs.
Loading the whole directory just to show one name costs a request on every
order and can still leave you with an obsolete name. Use `createOptionsSource`
for a small list you can cache in full. Use `createLookupSource` for two
independent reads, a page of suggestions and the current record.

```ts
import { createLookupSource, type LookupProvider } from '@pdxui/core';

interface Customer { id: number; name: string; terms: string }

function orderCustomers(directory: LookupProvider<Customer, number>, customerId: number) {
    const source = createLookupSource(directory);
    void source.search('');
    void source.resolve(customerId);
    return source;
}
```

Supply `key(customer)`, `search(query, signal)` and `byId(id, signal)`.
Limit the page on the server and forward both signals to your transport.
Return `null` for a missing ID and throw on a failed request. The source
ignores obsolete responses even when the transport cannot cancel them.

For a single customer, bind the ID and give the select its own directory.
The field resolves the ID even when closed. The first page is requested
only when the list opens. A search for `5042` can return **Faro Foods**,
because the server ranks results and the select does not filter them again.

```pdx
<template>
  <pdx-select searchable label="Order customer" :lookup="customers"
    label-field="name" value-field="id" ::value="customerId" />
  @if (customers.missing()) { <p role="alert">Choose a replacement customer.</p> }
  @if (customers.error()) {
    <p role="alert">Directory unavailable. Reopen the list to search again.</p>
    <button type="button" @click="customers.resolve(customerId)">Reload customer</button>
  }
</template>
<script>
import { createLookupSource } from '@pdxui/core';

interface Customer { id: number; name: string }

async function read(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
}

let customerId = $signal<number | null>(9999);
const customers = createLookupSource<Customer, number>({
  key: row => row.id,
  search: (q, signal) => read('/customers?limit=8&q=' + encodeURIComponent(q), signal),
  byId: (id, signal) => read('/customers/' + id, signal),
});
</script>
```

This example expects a JSON array for search and a customer or JSON `null` for
a single ID. If the server uses 404 for a deleted customer, handle that
response in `byId` before throwing for other errors. Match `value-field` to
the key and keep its type, including numeric zero. A new search cancels
the previous page immediately. `debounce` delays typing by 200 ms by default.
Closing cancels suggestions and keeps the selected record.

Use one lookup per field. Reuse its provider across independent fields.
An explicit `source` wins over `lookup`. A single-value lookup takes priority
over an inherited DataSource and `options`. For `multiple`, use a DataSource
or an array. A custom picker can use `results()` for the server page,
`options()` for a list including the selection, and the disposer returned by
`suggest(query, delay)` to cancel the page it requested.

Base the order on `selected()`. Resolving a different ID clears the previous
record immediately. Show a replacement prompt for `missing()` and retry for
`error()`. Call `resolve(null)` to clear. A component scope disposes the
source on teardown. Outside a scope, call `dispose()` yourself.

Try **Find the customer for an order** on [Select](https://pdxui.com/components/pdx-select).
Search for Faro or 5042, compare terms, remove the customer and choose a replacement.

## Boards and bookings

Keep a Kanban column's key stable when renaming it. Import `changeKanbanColumns` from
`@pdxui/ui/kanban/columns` for add, rename, move and close. Save the returned columns only
when `ok` is true. Closing a column requires a count across all pages. Check both occupancy
and permission again on the server when saving.

### Save card moves through a shared source

Use `::items` for an array. Its order is the order of the cards. Use `:source`
when another view needs the same edits, or to add history and send changes
to a transport. The board uses the source instead of `items`. A drop updates
the column and the numeric rank together. The board never writes the array
model in this mode.

```pdx
<template>
  <pdx-kanban label="Publication" :columns="lanes" :source="stories" order-field="rank" />
  <pdx-button :disabled="!stories.history?.canUndo()" @click="stories.history?.undo()">Undo</pdx-button>
  <pdx-button :disabled="!stories.hasChanges()" @click="stories.sync()">Save moves</pdx-button>
</template>
<script>
import { createDataSource, onDestroy } from '@pdxui/core';

const lanes = [{ key: 'draft', label: 'Draft' }, { key: 'ready', label: 'Ready' }];
const stories = createDataSource({
  pageSize: 0, history: true,
  data: [
    { id: 'notes', title: 'Release notes', status: 'draft', rank: 20 },
    { id: 'guide', title: 'Migration guide', status: 'draft', rank: 10 },
    { id: 'news', title: 'Newsletter', status: 'ready', rank: 10 },
  ],
});
onDestroy(() => stories.dispose());
</script>
```

- Give the source and board the same stable ID field. Set `idField` on the
  source and `key-field` on the board if it is not `id`. Use different fields
  for the ID, column and rank. Fetch one complete board. A partial page can
  be inspected but cannot be reordered.
- The rank field defaults to `order`. Use numbers that can store fractions.
  Moving between 10 and 20 gives the card rank 15 and changes one record.
  Missing ranks sort as zero in input order. When there is no space between
  neighbours, the board assigns new ranks in the destination column in one
  undo step. Local unpaged sources include filtered-out cards in that calculation.
- The array in the example saves in memory. For remote storage supply a
  transport that persists both fields. Validate permissions, column limits and
  versions on the server. Use a transactional batch when several ranks change.
  Keep a complete set for the board, since a remote filter can hide neighbours.
- Use `before-move` to veto a drop. The `move` event reports a local edit.
  Call `sync()` to save and check `error()` afterwards. Retry on the built-in
  error panel refreshes the source. It never submits a write. See the
  [shared release queue](https://pdxui.com/components/pdx-kanban) for a failed save with
  explicit retry and discard actions.

### Try a conflict in two tabs

In the [Task board](https://pdxui.com/components/pdx-kanban), open **Board settings** and turn on
**Keep on this device**. Open the same page in another tab. Add a task in the
first tab, then submit a different title in the second. The older tab keeps the
title so you can choose **Reload board**, check the updated lanes and retry.
A reload clears the old undo stack. Undo and redo also check the stored version.
Switch the setting off to delete the device copy.

The example uses [createLocalRecord](composables.md#save-a-document-without-losing-another-tabs-edits).
Only the selected lane, columns and tickets are saved. The sound file, permissions,
open draft and history stay in the tab. **Simulate conflict** tests a rejected
save even when device storage is off.

### A compact Kanban toolbar

Set `toolbar` to show **Columns** above the scrolling lanes. Its popover offers
`add`, `rename`, `move` and `close` by default. Bind `:column-actions` to offer a subset,
or pass `[]` for a toolbar with only your own commands. The board loads the toolbar
on demand. A board without `toolbar` loads no column editor.

With `move` enabled, drag a column by its heading. The other lanes move
aside and a dashed outline shows the full space the column will occupy. The preview
follows the pointer with the count and up to two card titles from `title-field`.
Custom card controls stay mounted in the board.
Hold the pointer near either edge to scroll a narrow board. Escape cancels the drag.
For single steps, open **Columns**, select a lane and use the arrow buttons. The
arrows follow the reading direction. Both methods send the same `column-command`
with the original key and the final index. Removing `move` disables both methods.

This local board lets people add and reorder columns. The app supplies stable keys
and accepts edits by replacing the columns. For a remote board, wait for the write
to succeed before replacing them so a rejected add keeps its draft.

```pdx
<template>
  <pdx-kanban toolbar :column-actions="['add', 'move']" :columns="lanes"
    ::active-column="selected" @column-command="applyEdit" />
</template>
<script>
import { changeKanbanColumns, type ColumnChange } from '@pdxui/ui/kanban/columns';

let lanes = $signal([{ key: 'todo', label: 'To do' }, { key: 'done', label: 'Done' }]);
let selected = $signal('todo');
let serial = 0;

function applyEdit(event: CustomEvent<{ type: 'add' | 'move'; key: string; label: string; index: number }>) {
  const { type, key, label, index } = event.detail;
  const change: ColumnChange = type === 'add'
    ? { type, column: { key: 'lane-' + (++serial), label } }
    : { type, key, index };
  const result = changeKanbanColumns(lanes, change, { allowed: true, count: () => 0 });
  if (result.ok) {
    lanes = result.columns;
    if (change.type === 'add') selected = change.column.key;
  }
}
</script>
```

`column-command` carries the new `label` for add and rename, the existing `key` for
rename, move and close, and the zero-based destination `index` for move.
Use `::active-column` to share the selected key with a task form. An unknown key
displays the first lane. Place your own commands in `@snippet toolbarStart()` and
`@snippet toolbarEnd()` inside the board. The built-in commands respect `readonly`
and `disabled`. Apply your own permission checks to custom commands.

### Saving bookings

In Scheduler, keep the event array in the app and commit `$event.detail.value` on
`events-change` to record a single undo step after accepting an edit. A one-minute booking
keeps its real duration even when it needs a taller click target. Crowded days scroll
horizontally. For a narrow panel use `useAdaptive` with its container and switch to the
agenda view, keeping the date and events in the parent.

The event editor is loaded the first time an event is opened, and fetched while the browser
is idle before that. A scheduler with `editor="none"` never loads it. If it cannot be loaded,
the editor does not open and the scheduler fires `pdx-load-error`.

## Comparing a metric

Use [Statistic with a comparison](https://pdxui.com/components/pdx-statistic) for a current
reading, its trend and a goal. `compareMetric` accepts readings in the same
unit. Keep period labels and number formatting in the view so an export can
reuse the numeric result.

```ts
import { compareMetric } from '@pdxui/core';

const latency = compareMetric({
  value: 120, previous: 160, target: 125, better: 'lower',
});
// trend is 'down', relative is -0.25, improvement and reached are true.
```

| Result | Meaning |
| --- | --- |
| `change` | Signed difference from the previous period |
| `relative` | Difference divided by the magnitude of the previous reading. Pass it directly to a percent formatter |
| `trend` | `up`, `down`, `flat` or an empty string when there is no comparison |
| `improvement` | Whether movement was desirable. Null for unchanged or unavailable comparisons |
| `reached`, `remaining` | Whether the goal is met and how much is left in the original unit |

When the previous reading is zero, show the absolute change and omit the
percentage. If this period is missing, show a status message and omit its
trend, chart and progress. A measured zero still belongs in the chart.
For costs or latency use `better: 'lower'` and turn off Statistic's default
trend colors with `:trendColor="false"`. Describe the improvement in text.

For interactive scenarios, pass a formatter to Slider's `valueText` prop.
The visible label and accessible value then use the same units while the
bound value stays numeric. A range applies the formatter to both thumbs.

## Organization charts

Use the [organization chart](https://pdxui.com/components/pdx-org-chart) when people need to
follow reporting lines or reorganize a team. For a plain outline of arbitrary
records, use Tree. For validation or search without UI, use `createHierarchy`.

```pdx
<template>
  <pdx-org-chart label="Studio" ::items="team" ::selected="current"
    editable creatable context-menu exportable></pdx-org-chart>
</template>
<script>
let current = $signal('design');
let team = $signal([
  { id: 'lead', name: 'Uma Patel', role: 'Director' },
  { id: 'design', name: 'Ada Sun', role: 'Design', manager: 'lead' },
]);
</script>
```

Each person needs a unique string `id` and a `name`. Omit `manager` or
use null for a root. A missing manager, duplicate ID or cycle produces an
alert. Use `@snippet person(row)` for a custom card. Keep its content
compact and provide a visible name in both chart and outline views.

- Select **Move**, navigate to the new manager and press Enter, or drag
  the handle onto the manager. Descendants stay together. The same
  cycle check and optional `canMove(person, manager)` predicate run
  for the menu, keyboard, drag and `move(id, managerId)` method.
  A null manager means a new root. Handle `pdx-reject` for rejected moves.
- Enable `editable` and `creatable` together to add a direct report.
  Supply `createId` for application IDs. The default uses
  `crypto.randomUUID()` in a secure context. Observe `pdx-create` and
  `pdx-move` for accepted operations. An array has a local edit history.
  Replacing the input from outside resets that history.
- Use `view="outline"` in narrow containers. Both views keep the
  selection and folded branches. Search or call `reveal(id)` to open a
  path and focus the result. Home and End reach the first and last
  visible people.
- Choose the **Pan** hand in chart view and drag anywhere, including over
  cards, to explore without changing reporting lines. Escape returns to
  selection. For a temporary hand, focus a card and hold Space while dragging.
  Touch uses native scrolling. Use the handle on a card to move a report
  when the hand is off.
- Automatic zoom (`zoom = 0`) fits down to 65% so names stay readable.
  The minus and plus controls range from 20% to 160% and keep the area
  you are exploring centred. Hold Ctrl or Command and scroll over a card
  to zoom around the pointer. Click the percentage to restore automatic
  zoom and centre the selected person.
- For shared editing, supply `:source` instead of `::items`. Use a
  DataSource keyed by ID with `pageSize: 0` for a complete directory,
  or load batches with managers before their reports. Enable source
  history for shared Undo and Redo. Configure transport updates and
  creates before enabling remote editing. Save changes calls `sync()`.
  Search and `exportCsv()` cover loaded rows including folded branches.
  The DOM is windowed, while layout still visits the loaded hierarchy.

## Gantt scheduling

The dotted grip changes the row order within a group. Drag the bar to
reschedule it, the upper end grip to change its duration, or the triangle
to change completion. Zoom only changes the pixels per working day.
The baseline is the original schedule. A resource name is an assignment,
not a measured load or an allocation across shifts. A failed save keeps the
local edits pending for retry.

Use the [Gantt editor](https://pdxui.com/components/pdx-gantt) to plan work in whole working
days. Choose Scheduler for appointments with a time of day. A Gantt row
has a stable string ID, a title and a duration. Group rows with `parent`
and sequence them with `after`. A parent groups tasks even when they can
start independently.

```pdx
<template>
  <pdx-gantt label="Release" :workdays="days" :tasks="tasks"
    editable reorderable creatable context-menu></pdx-gantt>
</template>
<script>
const days = ['2026-06-04', '2026-06-05', '2026-06-08', '2026-06-09'];
const tasks = [
  { id: 'check', title: 'Review', duration: 2, resource: 'QA', progress: 50,
    baselineStart: days[0], baselineFinish: days[1] },
  { id: 'ship', title: 'Publish', duration: 1, after: ['check'] },
];
</script>
```

Drag Review one column later or focus its bar and press Alt + Right in a
left-to-right layout. While you drag, the incoming and outgoing arrows
follow the bar or milestone in whole working days. Press Escape to cancel.
Hold near either edge to scroll. The preview shows the proposed dates and
the range of allowed starts. Release to reschedule dependent tasks. Publishing
moves to Tuesday. Undo restores both tasks. A refused move identifies the
constraint, emits `pdx-task-error` and leaves the task and history intact.

The dashed line under Review stays on Thursday and Friday. It marks the
original plan supplied by `baselineStart` and `baselineFinish`. The solid line
inside the bar shows completion. Choose **Baseline** to hide or restore
the dashed lines. Bind `::show-baseline` to remember the preference.
The button appears only when the project includes baseline dates.

### Resize work or record progress

Select a task to reveal its controls. Drag the narrow grip at the upper
end of the bar to change its duration by whole working days. The start
stays fixed. If a finish constraint was the only reason for that start,
extending the task also sets `earliest` to the current start. Changing
**Workdays** in the details panel instead lets the scheduler recalculate
both dates.

The triangle below the bar changes completion from 0 to 100%. The preview
shows the proposed value. Escape or touch cancellation keeps the original
task. A drop that violates a deadline or a dependency explains the constraint
and leaves history unchanged. A valid drop writes one edit. Milestones have
no duration or progress controls.

Focus either grip with Tab. Arrow keys move one step, Page Up and Page Down
move ten and Home and End reach the permitted limits. The horizontal arrows
follow the direction of the calendar.

### Connect tasks

To draw a dependency, select the **predecessor** bar. Drag one of its
two points to a point on the successor. You can also tap the two points
in order or focus each point and press Enter or Space. Escape cancels the
connection. For distant tasks, pick the first point and scroll to the second.
The timeline only mounts controls for the rows in its current window.

| First point | Second point | Dependency |
|---|---|---|
| Finish | Start | FS. The successor starts after the predecessor finishes. |
| Start | Start | SS. The successor can start when the predecessor starts. |
| Finish | Finish | FF. The successor cannot finish before the predecessor finishes. |
| Start | Finish | SF. The successor cannot finish before the predecessor starts. |

Each new arrow starts with zero lag. The editor selects the successor.
Choose **Edit dependency** to set the type and a signed lag in working days,
then **Apply**. Undo restores both settings in one step. The editor refuses
a duplicate predecessor, a cycle or an impossible calendar before writing
to the DataSource. Use **Remove** to detach a predecessor.

You can also select the **successor** directly. Under **Dependencies**,
choose a predecessor, type and lag, then select **Add dependency**.
Select a bar to rename it, change its resource or adjust progress.
Tab out of each task field to commit one change.
Renaming Review also updates its label in the dependencies of Publish.
The resource is a label for the assignment. The editor does not check
the availability of a person or team.

### Move branches without changing dates

Add `reorderable` alongside `editable` to show a grip next to each title.
Drag **Publish** above **Review** or focus the grip and press Up. Press
Home or End to move to the first or last position among siblings. A branch
travels with its children. The dates and dependency arrows still belong
to the same tasks, even if a predecessor now appears below its successor.
Hold near the top or bottom to scroll. Escape cancels the drag.

Click or tap a grip to open the details. Use **Move row up** or **Move row
down** there, or choose **New parent** and press **Change parent**. Choose
**Top level** to detach a branch. Expand a folded group to find a task
inside it. On large projects, **Find parent** narrows the first 50 matches.
A task and all its descendants are excluded from its own destinations.

Store a numeric `order` for each sibling. Without one, the input record
index supplies the rank. Keep the input order stable between loads or
provide explicit ranks. Use a decimal field so a move between 10 and 20
can write just 15. Equal ranks or gaps too small for another number may
require several updates to that group. Undo treats these as one step.

With an array, moves stay in the local editor and leave the seed unchanged.
`pdx-task-change` reports each record written by a move. For persistence
including undo and redo, bind a DataSource and save its changes. Return
the whole project with stable IDs, `order` and `parent` from the transport.
Partial remote pages, remote filters and remote searches disable reordering.

### Create and share tasks

With `editable creatable`, drag over empty days with a mouse or pen to
set the start and duration. Use **New task** on a touch screen. Enter a
duration of zero for a milestone. Escape discards the draft. Enable
`context-menu` for row commands including adding a subtask. Right-click,
long-press or focus a bar and press Shift+F10.

An array seeds a local project. Replacing it opens a new project. For a
shared project pass `:source` instead. Set `pageSize: 0` and `history: true`
on the DataSource. Include every ancestor and prerequisite in the response,
even for a time window. The view renders a slice of the project but needs
the whole dependency chain to calculate dates. Handle updates on the
transport. For creation use stable client IDs (override `:create-id` if
needed) and support creation and deletion for undo after a save. Try
**Save and retry** in the editor to see how a rejected save keeps the edits.

[Plan a campaign](https://pdxui.com/components/pdx-scheduler) when the date of one task
depends on the finish of another. `scheduleTasks` from `@pdxui/core` runs
without a view. Give it a calendar of open dates, in increasing order.

```ts
import { scheduleTasks } from '@pdxui/core';

const plan = scheduleTasks([
    { id: 'review', duration: 2 },
    { id: 'publish', duration: 1, after: ['review'] },
], ['2026-06-04', '2026-06-05', '2026-06-08']);
// Review finishes on Friday. Publishing starts on Monday.
```

Use the inclusive indices `minStartOffset` and `maxStartOffset` on each
scheduled row to show which workdays a move can choose. A move replaces
that task's `earliest` date while respecting predecessors, deadlines and
the remaining calendar for dependent work. A task may have zero `float`
and still move later if you allow the project to finish later.

Give each task a positive whole number of open days. For a milestone use
`milestone: true, duration: 0`. It marks the start of an open day, so a
successor can start that same day. Set `earliest` to a lower bound and
`latestFinish` to an inclusive deadline. A closed Saturday rolls forward
to Monday for a start and back to Friday for a deadline.

Use `after` to wait for tasks to finish. For overlaps, set `links` instead
or combine both arrays. Each link names its predecessor in `from`. The
first letter selects the predecessor's start or finish, the second the
successor's. For example, start a review one working day before writing
finishes and require approval by Tuesday.

```ts
import { scheduleTasks } from '@pdxui/core';

const campaign = scheduleTasks([
    { id: 'write', duration: 3 },
    { id: 'review', duration: 1, links: [{ from: 'write', type: 'FS', lag: -1 }] },
    { id: 'approval', milestone: true, duration: 0, after: ['review'], latestFinish: '2026-06-09' },
], ['2026-06-04', '2026-06-05', '2026-06-08', '2026-06-09']);
// Review starts on Monday. Approval is on Tuesday.
```

`FS` is the default. `SS`, `FF` and `SF` constrain the other boundary pairs.
The offset `lag` counts open days. A positive value delays the successor.
Read `float` for the working days a task can slip before it delays completion
or violates a deadline. Rows with zero float have `critical` set to true.
IDs must be unique. Invalid dates, unknown IDs, cycles, impossible deadlines
and insufficient calendar space throw a `RangeError`. The inputs stay unchanged.

Use `createTaskPlan` when a task list and timeline edit the same project.
Read `rows()` in both views. A preview is safe during drag. A drop uses
`move` to enforce the exact day. Use `edit` to change a duration, a link
or an earliest date that may roll forward to the next open day.

```ts
import { createTaskPlan } from '@pdxui/core';

const project = createTaskPlan({
    tasks: [
        { id: 'draft', duration: 1 },
        { id: 'review', duration: 1, after: ['draft'] },
    ],
    workdays: ['2026-06-04', '2026-06-05', '2026-06-08'],
});
const preview = project.preview('draft', { duration: 2 });
project.edit('draft', { duration: 2 });
project.history?.undo();
// The preview still shows Monday. The live review is back on Friday.
```

For shared or remote edits, pass `{ source, workdays }` instead. Use a
source keyed by `id` and enable its `history` option for undo. A local
unpaged source keeps dependencies available across filters. A remote
response must include predecessors outside the visible range. The editor
never fetches a whole project implicitly. It writes the changed record
once and computes successor dates in memory. Call `await source.sync()`,
then inspect `source.error()` before dismissing the editor. On rejection
keep the pending change for retry or undo it through the shared history.
The owner disposes the source.

Rows stay in input order and refer to the original task. For a Scheduler
timeline, use the task ID as a resource, `start` as the first day and
`addDays(finish, 1)` as the exclusive end. The bar spans any closed days
in between. Validate the candidate in `before-move` and cancel impossible
moves with `preventDefault()`. On `move`, save the accepted change as a
single history step, then derive the new bars and the dependency table
from the same plan. The model uses one project calendar. It does not allocate
staff or resolve capacity.

## In practice

- **Read data** → `@fetch name: 'GET /url' as Type` and read `name.state()`, `name.pending()`, `name.error()`, `name.data()`.
- **Feed a grid or a select** → `createDataSource(rows)` or `createDataSource({ transport })`.
- **Depends on state** → put `${signal}` in the URL: it re-runs itself.
- **Avoid duplicate requests** → `staleTime` + `tags`.
- **After a write** → `mutation({ fn, invalidate: [...] })`: the lists refresh.

## Plan by resource and split work

Use the Scheduler timeline for resource lanes and Gantt for a dependency
chart. Import `resourcePlan` from `@pdxui/ui/scheduler/planning`. Supply a
task array or a DataSource plus a map of resource IDs to positive capacities.
A task has an id, title, ordered segments and optional `after` task IDs.
Each segment has a start, an exclusive end, one resource or several, and
optional units per resource. Use ISO timestamps with offsets across zones.

Bind `plan.events` to Scheduler. Use `plan.change(event.id, to)` during
before-move or before-resize and prevent the event on conflict. For a split
use `plan.split(event.id, timestamp)`. Each proposal returns an updated item
and the conflicts for the resulting window. Commit accepted items with
`source.update(item)` or replace the corresponding array entry. Invalid
ranges or unknown resources throw. Capacity, overlapping segments and
finish-to-start dependencies are checked only for the loaded window.
Load every relevant assignment and check again on the server when saving.
Missing predecessors are reported separately.
