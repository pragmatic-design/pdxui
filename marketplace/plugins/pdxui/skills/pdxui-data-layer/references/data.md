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

A click calls `addUser.execute(dto)`; while the write is pending the button is busy and refuses
clicks, so a double click sends one write. A refused write stays on `addUser.error()`, which is
where the form reads it, and the button is idle again. You write no `:loading`, no `:disabled` and
no `@click` for it.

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
value still applied.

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

Three ways, in the order you should reach for them.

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

`handle.filename()` is **the name the server sent** — parsed from `Content-Disposition`, including
the `filename*=UTF-8''…` form, with any path stripped off. When the server names nothing it falls
back to the `filename` you passed in the options, and when nobody named it, it is `null`.

It is deliberately never the last segment of the URL. `/attachments/7` would save a file called `7`,
and a download named after a primary key is the kind of thing that looks fine in development and is
reported as a bug in the first week.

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
`pdx-copy` says how many rows and columns went.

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

## Tree data: rows with children

A bill of materials, a chart of accounts, a folder listing: `pdx-data-grid` draws hierarchical rows
when it is told which field links them. Two shapes, one prop each:

```html
<!-- nested: each row holds its children -->
<pdx-data-grid :data="folders" :columns="cols" tree-children="children"></pdx-data-grid>

<!-- flat: each row names its parent; a row whose parent is not in the data is a root -->
<pdx-data-grid :data="accounts" :columns="cols" tree-parent="parentId"></pdx-data-grid>
```

The rows are a `treegrid`: each carries its level and its place among its siblings, and the toggle
in the tree column (`tree-column`, the first column when unset) opens and closes it. Right opens a
row, Left closes it or moves to its parent, and `pdx-row-expand` / `pdx-row-collapse` say which. A
sort orders **siblings** and never moves a row out of its parent. A filter, the quick search
included, keeps every match **and its ancestors**, open, so a match is never hidden in a closed
parent. Given `data`, the grid filters the whole tree itself; given a server `source`, it draws what
the server returns, so a server tree answers a filter with the ancestors too.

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

### Cancel an obsolete search

A DataSource passes a second argument to `transport.read(request, signal)` for a
page load. The next load and `dispose()` abort it. Forward it to `fetch` to stop
network work. An adapter that only takes the request still works. The source ignores
late answers even if the server keeps working. Reads such as a separate export may
omit the signal. Keep it out of query parameters and cache keys.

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

`<pdx-entity-grid>`, `<pdx-kanban>` and `<pdx-scheduler>` take their rows, cards or events from the
app, so the app is the one that knows a load failed: it says so with `loadError`, and loads again
on `pdx-retry`. The same alert takes the place of the grid, of the board, or of the scheduler's view
(its toolbar stays), and the same `error` snippet replaces its content:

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

## In practice

- **Read data** → `@fetch name: 'GET /url' as Type` and read `name.state()`, `name.pending()`, `name.error()`, `name.data()`.
- **Feed a grid or a select** → `createDataSource(rows)` or `createDataSource({ transport })`.
- **Depends on state** → put `${signal}` in the URL: it re-runs itself.
- **Avoid duplicate requests** → `staleTime` + `tags`.
- **After a write** → `mutation({ fn, invalidate: [...] })`: the lists refresh.
