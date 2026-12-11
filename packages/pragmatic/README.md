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
