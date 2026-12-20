---
title: Using PDX with Pragmatic
description: The Pragmatic .NET backend's conventions — its errors and validation messages, the headers it reads, its tokens and its permission wildcards — wired into PDX by one package, @pdxui/pragmatic.
order: 16.5
---

# Using PDX with Pragmatic

An app on the Pragmatic .NET backend talks to it in the same way on every endpoint:
- errors come back as problem details;
- validation failures carry message keys;
- a few headers pick the language, the time zone and the tenant;
- the token carries the user's roles and permissions.

`@pdxui/pragmatic` wires all of that into PDX, so the app does not write it by hand. An app on
another backend does not install it, and pays nothing for it. `@pdxui/framework` does not include
it.

```bash
pnpm add @pdxui/pragmatic
```

It was written against Pragmatic.Design 1.0.0-alpha.6.

## Set it up

```ts
// src/session.ts
import { configureClient, createAuthStore } from '@pdxui/core';
import { pragmaticHttp, pragmaticAuth } from '@pdxui/pragmatic';

const auth = pragmaticAuth();
export const session = createAuthStore({ storageKey: 'session', decodeUser: auth.decodeUser });
auth.syncPermissions(session);

configureClient({
    baseUrl: '/api',
    middleware: pragmaticHttp({ auth: session, tenant: () => session.user()?.tenantId }),
});
```

From there, every request of the default client — `@fetch`, a mutation, a form's save — speaks the
backend's conventions. Put `pragmaticHttp()` first in `middleware`.

## Errors and validation

Every error the backend sends is an RFC 9457 `application/problem+json` body. The request rejects
with an `HttpError` whose `data` carries:
- `status`, `title` and `detail`;
- `code`, the error's code;
- `retryAfter`, in seconds, for a transient error.

A validation failure is a 422 with `code: "VALIDATION_ERROR"`. The backend puts message keys in its
`errors` map, and the text in the caller's language in `messages` when it can resolve them. The
package rewrites `data.errors` so that each path carries words. For each key it takes:
1. the server's message;
2. else the key translated by the app's own translations (`$t`);
3. else the key itself.

The keys stay in `data.keys`, for code that matches on them.

A form saved through `<pdx-form>`'s `save`, or through `handleSubmit`, needs nothing more. When the
save rejects with that error, each message lands on its field. A message whose path names no field
becomes the form's own error.

```html
<pdx-form :form="order" :save="values => http.post('/orders', values)"> … </pdx-form>
```

Without `<pdx-form>`, the same through a `<form>` of your own:

```ts
const onSubmit = order.handleSubmit(values => http.post('/orders', values));
```

```html
<form @submit="onSubmit"> … </form>
```

## Grids on paged queries

`pragmaticTransport` connects a grid, a `pdx-data-source` or `createDataSource` to a paged `[Query]`
endpoint. Writes go to the app's own `[Endpoint]` routes, with `{id}` standing for the row's id. The
requests go through the default client, so the errors are the problems described above.

```ts
import { createDataSource } from '@pdxui/core';
import { pragmaticTransport } from '@pdxui/pragmatic';

const orders = createDataSource<Order>({
    transport: pragmaticTransport({
        query: '/v1/orders',
        routes: { create: '/v1/orders', patch: '/v1/orders/{id}', destroy: '/v1/orders/{id}' },
        filters: { total: { gte: 'minTotal' } },
        complexFilter: { param: 'where', fields: { number: { contains: 'number' } } },
    }),
    pageSize: 20,
});
```

```html
<pdx-data-grid :source="orders" :columns="columns" filter-mode="row" />
```

What the grid asks for reaches the backend like this:
- the page and its size are `page` and `pageSize`;
- a sort on `total` is `totalSort=Ascending` or `totalSort=Descending`, for a
  `[Sort] SortDirection? TotalSort` property; several sorts apply in the order the query declares;
- an `eq` filter on `status` is `status=Open`, the query's `Status` property. An enum value travels
  as its name. An `[OptionSet]` enum travels as its key after 1.0.0-alpha.6, and as its name in
  alpha.6;
- an operator the query gives a property of its own, such as
  `[Filter(Operator = GreaterThanOrEqual)] MinTotal`, is named in `filters`. An `in` repeats the
  parameter once a value;
- any other filter goes into the `[ComplexFilter]` parameter, at the `[FilterDto]` member
  `complexFilter` names for it. `'customer.city'` reaches a member inside a `[FilterGroup]`;
- an edited row is a PATCH of only the changed fields, so the backend leaves the others alone. A
  `null` clears a field.

A filter that has nowhere to go throws a `TypeError` naming its field and operator. The backend
ignores a parameter its query does not declare, so the rows would come back unfiltered and look
filtered. An `or` of filters throws for the same reason: query parameters all hold at once.

## Attachments, autocomplete and translations

The backend generates some routes on its own, in a shape the app does not choose. The package has an
adapter for each.

**Attachments.** `[HasAttachments]` generates upload, list, download and delete under
`/api/{boundary}/{segment}/{id}/attachments`. `pragmaticAttachments` returns the props of the
`attachments-panel` block (`pdx add attachments-panel`), including `mapList`, which reads the backend's
paged list:

```html
<app-attachments-panel :list-url="files.listUrl" :map-list="files.mapList" :upload-url="files.uploadUrl"
  :field="files.field" :download-url="files.downloadUrl" :delete-url="files.deleteUrl" />
```

```ts
// the page's <script>, where `id` is the record's key
import { pragmaticAttachments } from '@pdxui/pragmatic';

const files = $derived(pragmaticAttachments({ baseUrl: '/api', boundary: 'support', segment: 'tickets', id }));
```

`baseUrl` is everything before `/{boundary}`. The generator writes `/api` into these routes itself, and
a host with a `RoutePrefix` may put its prefix in front of that as well, so the adapter adds nothing
of its own. The list asks for the largest page the backend serves, 200 files. The block sends its
requests with `fetch` and `XMLHttpRequest`, not through the client, so `pragmaticHttp()` adds no token
to them.

**Autocomplete.** `[Autocomplete]` generates `GET /{entities}/autocomplete/{property}?search=&limit=`,
under the host's `RoutePrefix`. `pragmaticAutocomplete` reads it through the client, so the token and
the tenant go with it. It returns three shapes:
- `source`, for `pdx-autocomplete remote`;
- `options`, for a select, read once with no search;
- `remote`, for `pdx-mention`.

The component that reads a shape debounces the typing, as it does for any remote source.

```html
<pdx-autocomplete remote :source="customers.source" label-field="label" value-field="value" />
```

```ts
import { pragmaticAutocomplete } from '@pdxui/pragmatic';

const customers = pragmaticAutocomplete({ entities: 'customers', property: 'name', limit: 8 });
```

When the attribute sets `Route`, pass that `route` instead of `entities` and `property`.

**Translations.** `MapPragmaticTranslations()` serves a culture's dictionary at `/api/i18n/{culture}`.
`pragmaticTranslations` is the fetcher `createI18nLoader` reads it with:

```ts
import { createI18nLoader } from '@pdxui/core';
import { pragmaticTranslations } from '@pdxui/pragmatic';

createI18nLoader({ mode: 'custom', fetcher: pragmaticTranslations({ prefix: 'orders.' }) });
```

`prefix` loads only the keys of one feature. `routePrefix` follows a route mapped somewhere other
than `/api/i18n`. The fetcher reads with `fetch`: the route sits outside the API's `RoutePrefix`,
where the client's `baseUrl` would put it twice.

Comments, tags and notes are generated too. They get adapters when PDX has components for them.

## Streams

An `[Sse]` endpoint streams items over `text/event-stream`. `pragmaticStream` reads them, in order,
as they arrive. It reads with `fetch` through the client, not with `EventSource`, so the token and the
tenant go with it. `EventSource` cannot send either.

```ts
import { pragmaticStream } from '@pdxui/pragmatic';

const stop = new AbortController();
for await (const change of pragmaticStream<OrderChange>('/v1/orders/changes', { signal: stop.signal })) {
    orders.applyServerChange({ type: change.type, item: change.order });
}
```

- A heartbeat (`: hb`) is skipped.
- A frame split across network chunks is put back together.
- The backend's `event: error` frame, which ends a failed stream, throws a `PragmaticStreamError` with
  its `code`, `title`, `detail` and `status`.
- A request the backend refuses before the stream opens throws the client's `HttpError`, as any other
  request does.
- Aborting the signal ends the loop without an error and releases the connection. So does a `break`.

The client's timeout covers the wait for the response, not the stream after it.

`streamSignal` holds the latest item as a signal, for a component that shows only the newest one, such
as a progress bar. Created in a component's setup, its stream closes when the component is destroyed.
The error that ended the stream is in `error`:

```ts
// the page's <script>
import { streamSignal } from '@pdxui/pragmatic';

const progress = streamSignal<ImportProgress>(`/v1/imports/${id}/progress`, { done: 0, total: 0 });
```

`applyServerChange`, and what to do when a connection drops, are on the [Data](/docs/data) page,
under "Live data".

## Headers

| Header | Sent |
|---|---|
| `Accept-Language` | The app's locale, once `initI18n` has run |
| `X-Timezone` | The browser's IANA time zone, which the backend's dates are converted to |
| `X-Tenant-Id` | What `tenant()` returns, when it returns something |
| `Idempotency-Key` | A new UUID on every POST, PUT, PATCH and DELETE; a retry of the same request sends the same key, so an `[Idempotent]` endpoint applies it once |
| `Authorization` | `Bearer` and the session's token |

## Users and permissions

`decodeUser` reads the claims Pragmatic.Identity writes into a token:
- `sub` becomes `id`;
- `name` stays `name`;
- `tenant_id` becomes `tenantId`;
- every `role` goes into `roles`;
- every `permission` goes into `permissions`.

`syncPermissions(session)` gives core's checker the signed-in user's permissions whenever the user
changes, and none after a sign-out. `hasPermission`, `requirePermission` and `@guard` then follow the
backend's rule:
- matching ignores case;
- `*` grants everything;
- a trailing `*` grants the node and everything under it (`booking.*` grants
  `booking.reservations.read`);
- a `*` anywhere else matches exactly one segment (`booking.*.read`).

```ts
import { hasPermission } from '@pdxui/core';

const canCancel = hasPermission('booking.reservations.cancel');
```

The same rule is `pragmaticPermissions(granted)`, for a list of permissions that comes from somewhere
other than the token.

## What it does not cover yet

Some parts of the backend have no HTTP surface yet, so the package has nothing to adapt for them:
- files (Storage);
- notifications;
- the audit trail;
- token refresh.

Until a refresh exists, a 401 means signing in again. The token's `permission` claim is the
source of the user's permissions.
