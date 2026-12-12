# @pdxui/pragmatic

PDX UI on the Pragmatic .NET backend (Pragmatic.Design): the conventions every
endpoint of the backend shares, wired into `@pdxui/core` so an app does not write them by hand.

```bash
pnpm add @pdxui/pragmatic
```

Written against **Pragmatic.Design 1.0.0-alpha.6**: every convention below was read in the backend's
source at that version.

```ts
import { configureClient, createAuthStore } from '@pdxui/core';
import { pragmaticHttp, pragmaticAuth } from '@pdxui/pragmatic';

const auth = pragmaticAuth();
export const session = createAuthStore({ storageKey: 'session', decodeUser: auth.decodeUser });
auth.syncPermissions(session);

configureClient({ baseUrl: '/api', middleware: pragmaticHttp({ auth: session, tenant: () => currentTenant() }) });
```

| | What it does |
|---|---|
| `pragmaticHttp(options)` | Middleware for core's `HttpClient`: problems as `HttpError`s, validation messages in words, the headers the backend reads, the bearer token |
| `pragmaticAuth()` | `decodeUser` for core's `createAuthStore`, reading the token's `sub`, `name`, `tenant_id`, `role` and `permission` claims; `syncPermissions(store)` keeps core's permission checker on the signed-in user |
| `pragmaticPermissions(granted)` | The checker `setPermissions` takes, with the backend's wildcard rule |
| `matchesPermission(pattern, permission)` | That rule for one pattern |
| `readProblem(body, status, translate)` | What `pragmaticHttp` does to a problem, for a body read some other way |
| `pragmaticTransport(options)` | A DataSource transport for a paged `[Query]` endpoint and the app's `[Endpoint]` writes |
| `pragmaticQueryString(request, options)` | The query string `pragmaticTransport` sends for a `DataRequest` |

## Grids on paged queries

`pragmaticTransport` lets a grid, a `pdx-data-source` or `createDataSource` read a paged `[Query]`
endpoint and write through the app's own `[Endpoint]` routes. It sends through core's client, so
`pragmaticHttp` applies to it.

```ts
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

| The grid's | Goes to the backend as |
|---|---|
| page and page size | `page` and `pageSize` |
| a sort on `total` | `totalSort=Ascending` or `Descending`, for a `[Sort] SortDirection? TotalSort` |
| an `eq` filter on `status` | `status=Open`, the query's `Status` property |
| another operator, named in `filters` | that parameter (`minTotal=100`); an `in` repeats it once a value |
| another operator, named in `complexFilter` | a member of the `[ComplexFilter]` parameter's JSON; `'customer.city'` nests it |
| an edited row | a PATCH of only the changed fields: one left out is unchanged, a `null` clears it |

The answer's `items` and `totalCount` become the grid's rows and count. A filter with nowhere to go
throws a `TypeError` that names its field and operator: the backend ignores a parameter its query
does not declare, so sending one anyway would show every row as if they were filtered. An `or` of
filters throws for the same reason.

## Errors

The backend answers every error with an RFC 9457 `application/problem+json` body. The `HttpError`
the request rejects with carries it as `data`: `status`, `title`, `detail`, the error's `code`, and
`retryAfter` (seconds) for a transient error.

A validation failure is a 422 with `code: "VALIDATION_ERROR"`. Its `errors` map holds message keys,
and `messages` holds the text when the server could resolve it. `data.errors` carries, for each key:

1. the server's message;
2. else the key translated by the app's translations (core's `$t`);
3. else the key itself.

The keys stay in `data.keys`. A form submitted with this client shows each message on its field,
with nothing to write: core's form reads `data.errors`.

## Headers

| Header | Value |
|---|---|
| `Accept-Language` | Core's locale, once the app has called `initI18n` |
| `X-Timezone` | The browser's IANA time zone |
| `X-Tenant-Id` | `tenant()`, when it returns one |
| `Idempotency-Key` | A new UUID on every POST, PUT, PATCH and DELETE, the same on a retry of it |
| `Authorization` | `Bearer` and the auth store's token |

Put `pragmaticHttp()` first in `middleware`: the idempotency key is kept against the request the
retry hands in.

## Permissions

The backend's rule (`WildcardMatcher`): matching ignores case, `*` grants everything, a trailing `*`
grants the node and its whole subtree, and a `*` anywhere else matches exactly one segment. A user
granted `booking.*` passes `hasPermission('booking.reservations.read')`.

## Not here yet

These wait for the backend to expose them:

- files over Pragmatic.Storage;
- notifications over Pragmatic.Notifications;
- an audit-trail reader;
- token refresh. Until there is one, a 401 means signing in again, and the token's `permission`
  claim is the source of the user's permissions.

## License

[MIT](LICENSE).
