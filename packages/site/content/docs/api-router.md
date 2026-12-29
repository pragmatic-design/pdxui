---
title: Router API
description: "Creating the router, navigation, the current route with its params, query and loader data, guards, the outlet, links and prefetching, and the outlet rendered on the server."
order: 24
parent: api
---

# Router API

Creating the router, navigation, the current route with its params, query and loader data, guards, the outlet, links and prefetching, and the outlet rendered on the server. 39 exports, from `@pdxui/router` and `@pdxui/router/hydrate` and `@pdxui/router/server`.

Part of the [API reference](/docs/api), generated from the source by `packages/site/scripts/gen-api.mjs`.

## `configureRouter`

```ts
import { configureRouter } from '@pdxui/router';

function configureRouter(options?: RouterOptions): void
```

Options the routes cannot carry: a base path, extra redirects, where a denied guard goes.

Merged into the running router. A base path that changes while it is running re-resolves the
current URL, which until then was matched with the old prefix.

## `createRouter`

```ts
import { createRouter } from '@pdxui/router';

function createRouter(routes: RouteConfig[], options?: string | RouterOptions): void
```

Create the router from route configs, and start it: listen for navigations and resolve the URL
the page was opened at.

The matcher is built here, once, from `routes` — `compileMatcher` — so a navigation does no
parsing. A static route is tried before any dynamic one, and among dynamic routes the declared
order holds: matching `/customers/:id` first would let it catch `/customers/import`.

@param routes - Array of route configurations
@param options - Router options or basePath string (backward compat)

## `createRouterFromTable`

```ts
import { createRouterFromTable } from '@pdxui/router';

function createRouterFromTable(table: RouteTable, options?: RouterOptions): void
```

Install a build's route table and start the router on it — what an app with no
`<pdx-router-outlet>` calls. The outlet does the same from `routeTable()`.

## `currentMeta`

```ts
import { currentMeta } from '@pdxui/router';

const currentMeta: ReadonlySignal<Record<string, unknown> | undefined>
```

## `currentNavError`

```ts
import { currentNavError } from '@pdxui/router';

const currentNavError: ReadonlySignal<'403' | '404' | '500' | null>
```

Last navigation error kind: '403' (guard denied, no redirect), '404' (no match, or a loader threw
`notFound()`), '500' (a loader failed, #147), or null (last navigation resolved a route). The
outlet at `currentNavErrorDepth()` reads this to pick which error page to render.

## `currentParams`

```ts
import { currentParams } from '@pdxui/router';

const currentParams: ReadonlySignal<Record<string, string>>
```

## `currentPath`

```ts
import { currentPath } from '@pdxui/router';

const currentPath: ReadonlySignal<string>
```

## `currentQuery`

```ts
import { currentQuery } from '@pdxui/router';

const currentQuery: ReadonlySignal<Record<string, string>>
```

## `currentRoute`

```ts
import { currentRoute } from '@pdxui/router';

const currentRoute: ReadonlySignal<ResolvedRoute | null>
```

## `currentSearch`

```ts
import { currentSearch } from '@pdxui/router';

const currentSearch: ReadonlySignal<string>
```

Raw query string of the current route, including the leading '?' (or '' when none).

## `currentState`

```ts
import { currentState } from '@pdxui/router';

const currentState: ReadonlySignal<Record<string, unknown> | undefined>
```

Navigation state — ephemeral data passed via navigate(), not in the URL.

## `destroyRouter`

```ts
import { destroyRouter } from '@pdxui/router';

function destroyRouter(): void
```

Tear down the active router: removes the popstate/navigation listener.
Call on app teardown or before re-creating the router (HMR). Idempotent.

## `installRouteAdoption`

```ts
import { installRouteAdoption } from '@pdxui/router/hydrate';

function installRouteAdoption(): void
```

Have every outlet keep the route a generated page holds, instead of building it again; and keep the
loader results the page carries as its levels' results (#239), so the first navigation renders the
data the server rendered instead of asking for it.

## `loaderData`

```ts
import { loaderData } from '@pdxui/router';

function loaderData(routePath: string): unknown
```

What a specific level's @loader returned, by its route pattern — `loaderData('/tickets/:id')`.

This is how a child reads its parent's data: the parent loaded the ticket, the child loads one
intervention, and moving between interventions leaves the ticket alone. Reactive: read it in a
computed or a template and it updates when that level reloads.

`undefined` when the level declared no loader, has not loaded yet, failed, or is not in the
current chain at all — a page cannot read the data of a branch it has left.

## `loaderError`

```ts
import { loaderError } from '@pdxui/router';

function loaderError(routePath: string): Error | null
```

Why a level's @loader last failed, by its route pattern — `loaderError('/tickets/:id')` (#505).
Null when it has not failed, after it succeeds again, and once the router clears its loaders.
A rejection that is not an Error is wrapped in one, so the reason is always an Error.

## `loaderSource`

```ts
import { loaderSource } from '@pdxui/router';

function loaderSource<T = unknown>(routePath: string | readonly string[]): LoaderSource<T>
```

The loader of the route `routePath` (its pattern) as a source: the router's per-level state, read.

A page with several patterns (`@page '/docs', '/docs/:slug'`) is handed all of them: the router keeps
a result under the pattern the path matched, so the source reads that one — the level the navigation
is loading, else the one in the route shown, else the first.

## `loaderState`

```ts
import { loaderState } from '@pdxui/router';

function loaderState(routePath: string): LoaderState
```

The same, for the state. 'idle' for a level that is not loading and has nothing.

## `loadServerPages`

```ts
import { loadServerPages } from '@pdxui/router/server';

function loadServerPages(): Promise<void>
```

Import every lazy page's module, so each page is a component the server can render: in the
browser a page loads when it is first shown, and on the server it would be an empty host.

## `navigate`

```ts
import { navigate } from '@pdxui/router';

const navigate: Navigate
```

Navigate to a route by its pattern (#150): `navigate('/users/:id', { id: 42 })`. With the app's
generated `.pdx/routes.d.ts`, the pattern must be one the app declares and the params are typed
from its constraints; a concrete URL goes through {@link navigate.url}.
@param path — the route pattern (its `:param` placeholders are filled from `params`)
@param params — the values of its params
@param state — ephemeral navigation state (not in URL, accessible via currentState)

## `navigation`

```ts
import { navigation } from '@pdxui/router';

const navigation: {
    readonly pending: ReadonlySignal<boolean>;
    readonly to: ReadonlySignal<string | null>;
}
```

The navigation in progress, for a progress bar or a dimmed page while chunks and data load:
`@if (navigation.pending()) { … }`. Auto-imported in a `.pdx` that reads it.

`pending()` is true from the moment the before-hooks accept a navigation — not while one of them
is still asking "leave this page?" — until its route is published, or it is refused, denied or
abandoned. `to()` is its target, query included, while pending; a newer navigation replaces it.

## `notFound`

```ts
import { notFound } from '@pdxui/router';

function notFound(): LoaderNotFound
```

`throw notFound()` in a route loader: the level renders its not-found page — the levels above it
stay — and the address is unchanged.

## `onAfterNavigate`

```ts
import { onAfterNavigate } from '@pdxui/router';

function onAfterNavigate(hook: AfterNavigateHook): () => void
```

## `onBeforeNavigate`

```ts
import { onBeforeNavigate } from '@pdxui/router';

function onBeforeNavigate(hook: BeforeNavigateHook): () => void
```

## `PdxLink`

```ts
import { PdxLink } from '@pdxui/router';

PdxLink
```

## `PdxRouterOutlet`

```ts
import { PdxRouterOutlet } from '@pdxui/router';

PdxRouterOutlet
```

## `policyFor`

```ts
import { policyFor } from '@pdxui/router';

function policyFor(url: string): PrefetchPolicy
```

What the route says, normalised; `hover` when it says nothing.

## `prefetchAllowed`

```ts
import { prefetchAllowed } from '@pdxui/router';

function prefetchAllowed(): boolean
```

Is prefetching worth someone's money right now?

`saveData` is the visitor asking not to spend it, and a 2G connection is one where a speculative
download competes with the page they are actually reading. Both are read defensively: the
Network Information API is not in every browser, and the absence of it is not a slow connection.

## `prefetchRoute`

```ts
import { prefetchRoute } from '@pdxui/router';

function prefetchRoute(url: string | null | undefined): boolean
```

Queue a fetch of the chunk this URL will need, if there is one and it is wanted.

Returns whether a fetch was QUEUED, which is what a test can assert on; a caller has nothing to
do with the answer. Failure is swallowed on purpose: a prefetch that cannot reach the network is
a click that will load normally, not an error the visitor should be shown — the outlet reports
the real one when the navigation happens.

## `redirect`

```ts
import { redirect } from '@pdxui/router';

function redirect(to: string, options: { replace?: boolean } = {}): LoaderRedirect
```

`throw redirect('/login')` in a route loader: the router navigates to `to` before the current
navigation is published, and the route that redirected never renders. With `replace` (the default)
the abandoned target leaves no history entry; `{ replace: false }` keeps it.

## `registerGuardChecker`

```ts
import { registerGuardChecker } from '@pdxui/router';

function registerGuardChecker(checker: GuardChecker): void
```

Register a guard checker. Called with the guard name from @guard declarations.

## `retryNavigation`

```ts
import { retryNavigation } from '@pdxui/router';

function retryNavigation(): void
```

Resolve the address on screen again: the retry of a level's error page (#147). A level whose loader
failed holds no data, so its loader runs again; a level above it that loaded is kept, as on any
navigation that leaves its own params alone. No history entry is written: the address is the same.

## `routeParams`

```ts
import { routeParams } from '@pdxui/router';

const routeParams
```

Signal for current route params — provided to descendants via Context Protocol.

## `RouteParams`

```ts
import { RouteParams } from '@pdxui/router';

const RouteParams: Context<Signal<Record<string, string>>>
```

The context token the router outlet provides the current route's params under (#495): a signal of
the raw params, read below the outlet with `inject(RouteParams, el, null)`. The same name as the type
above, as a value: `RouteParams<'/users/:id'>` is a route's typed params, `RouteParams` the token.

## `serverRoute`

```ts
import { serverRoute } from '@pdxui/router/server';

function serverRoute(path: string): Promise<ServerRoute>
```

The URL the outlets render, prepared and set before `renderToString`. The route table is read
here, so the table — or the pages' registrations — must be in place first.

## `serverRoutes`

```ts
import { serverRoutes } from '@pdxui/router/server';

function serverRoutes(): string[]
```

The patterns of the registered routes, in the order they were declared.

## `setQuery`

```ts
import { setQuery } from '@pdxui/router';

function setQuery(params: Record<string, string>, mode: 'replace' | 'push' = 'replace'): void
```

Replace all query keys. Use push for a committed search the user can return to with Back.

## `setQueryParam`

```ts
import { setQueryParam } from '@pdxui/router';

function setQueryParam(key: string, value: string | null, mode: 'replace' | 'push' = 'replace'): void
```

Set or remove a single query param. Pass null to remove. Choose push to add a history entry.

## `SSG_DATA_ID`

```ts
import { SSG_DATA_ID } from '@pdxui/router/server';

const SSG_DATA_ID
```

The id of the script that carries the data.

## `ssgDataScript`

```ts
import { ssgDataScript } from '@pdxui/router/server';

function ssgDataScript(results: readonly SsgLoaderResult[], builtAt: number): string
```

The script for `results`, fetched at `builtAt` (ms since the epoch). `<` is written as `<`, so
nothing in the data — a `</script>` in a text — ends the script early; JSON reads it back the same.
