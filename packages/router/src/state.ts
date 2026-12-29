// What the router publishes: the signals behind `currentPath()`, `currentRoute()` and the rest.
//
// Written only by the navigation (`navigation.ts`), the query writers (`address.ts`) and the
// loaders (`loaders.ts`); read by everybody through the computed views exported here.

import { signal, computed } from '@pdxui/core';
import type { ReadonlySignal } from '@pdxui/core';
import type { ResolvedRoute } from './types';

export const isBrowser = typeof window !== 'undefined';

export function parseQueryString(): Record<string, string> {
    if (!isBrowser) return {};
    const result: Record<string, string> = {};
    new URLSearchParams(location.search).forEach((v, k) => { result[k] = v; });
    return result;
}

export const _path = signal(isBrowser ? location.pathname : '/');
export const _params = signal<Record<string, string>>({});
// A generated page can mount its readers before the first loader has finished.
export const _query = signal(parseQueryString());
export const _search = signal(isBrowser ? location.search : '');
export const _meta = signal<Record<string, unknown> | undefined>(undefined);
export const _state = signal<Record<string, unknown> | undefined>(undefined);
// A loader's result per LEVEL, keyed by route pattern.
//
// Not one signal: with a parent and a child both loading, `currentLoaderData()` would have no
// answer — whose data is it? Running both into one value would give a page the other level's data
// depending on the order, which is worse than not running it.
//
// So the map, and two ways to read it: `currentLoaderData()` means "the matched route's", which is
// what a caller on a flat route wants, and
// `loaderData('/tickets/:id')` reads a named level — the case a parent/child split exists for. It
// is the shape React Router settled on (`useLoaderData` / `useRouteLoaderData`), for the same
// reason.
/** A loader's state, in the async vocabulary every source shares (beta spec, data.md, #141). */
export type LoaderState = 'idle' | 'pending' | 'success' | 'error';
export const _loaderData = signal<Record<string, unknown>>({});
export const _loaderState = signal<Record<string, LoaderState>>({});
/** Each level's last failure, by its pattern: set on failure, cleared on success and by clearLoaders (#505). */
export const _loaderError = signal<Record<string, Error>>({});
/**
 * The levels showing a kept result while their loader runs again (#148): entered again after their
 * `staleTime`, or invalidated while mounted. Cleared when the run settles with a new result.
 */
export const _loaderStale = signal<Record<string, boolean>>({});
/** Which level `currentLoaderData()` resolves against: the matched route, set before its loader runs. */
export const _loaderFocus = signal<string | null>(null);
export const _route = signal<ResolvedRoute | null>(null);
// Distinguish a guard denial (403) from a no-match or a loader's notFound() (404) and a loader that
// failed (500, #147): the outlet needs to know WHICH error page to render.
export const _navError = signal<'403' | '404' | '500' | null>(null);
/**
 * The level of the chain the last 403 was raised at — 0 for a flat route or a denial at the top.
 *
 * A denial takes down the level it happened at and everything below it, and NOT the levels above:
 * those were allowed, and a permission on one tab must not cost the page the tab belongs to.
 * The outlet at this depth renders the refusal; the ones above it render their route.
 */
export const _navErrorDepth = signal(0);
/** The target of the navigation in progress — set once the before-hooks accept, null when none is. */
export const _navTarget = signal<string | null>(null);
/**
 * The guards the shown route was asked, outermost first, each with the answer it gave: every one that
 * let it through, and the one that refused it when a level ended on a 403 (#1957). The outlet compares
 * these answers with the live ones and resolves the address again when one differs, so a page whose
 * permission is revoked goes, and a 403 whose permission is granted gives way to the page, without
 * waiting for the next navigation.
 */
export const _guardsAsked = signal<readonly { readonly name: string; readonly allowed: boolean }[]>([]);

export const currentPath: ReadonlySignal<string> = computed(() => _path());
export const currentParams: ReadonlySignal<Record<string, string>> = computed(() => _params());
export const currentQuery: ReadonlySignal<Record<string, string>> = computed(() => _query());
/** Raw query string of the current route, including the leading '?' (or '' when none). */
export const currentSearch: ReadonlySignal<string> = computed(() => _search());
export const currentMeta: ReadonlySignal<Record<string, unknown> | undefined> = computed(() => _meta());
/** Navigation state — ephemeral data passed via navigate(), not in the URL. */
export const currentState: ReadonlySignal<Record<string, unknown> | undefined> = computed(() => _state());
/** Data returned by the MATCHED route's @loader function. For a parent's, see {@link loaderData}. */
export const currentLoaderData: ReadonlySignal<unknown> = computed(() => {
    const focus = _loaderFocus();
    return focus === null ? undefined : _loaderData()[focus];
});
/** Loader execution state of the matched route: idle → pending → success/error. */
export const currentLoaderState: ReadonlySignal<LoaderState> = computed(() => {
    const focus = _loaderFocus();
    return focus === null ? 'idle' : (_loaderState()[focus] ?? 'idle');
});

/**
 * What a specific level's @loader returned, by its route pattern — `loaderData('/tickets/:id')`.
 *
 * This is how a child reads its parent's data: the parent loaded the ticket, the child loads one
 * intervention, and moving between interventions leaves the ticket alone. Reactive: read it in a
 * computed or a template and it updates when that level reloads.
 *
 * `undefined` when the level declared no loader, has not loaded yet, failed, or is not in the
 * current chain at all — a page cannot read the data of a branch it has left.
 */
export function loaderData(routePath: string): unknown {
    return _loaderData()[routePath];
}

/** The same, for the state. 'idle' for a level that is not loading and has nothing. */
export function loaderState(routePath: string): LoaderState {
    return _loaderState()[routePath] ?? 'idle';
}

/**
 * A route's loader as a source with the async vocabulary (#141, #506): what a named
 * `@loader user: loadUser;` declares `user` as. `data()` is what the loader returned, `state()` its
 * state, `error()` why it last failed, `pending()` while a navigation runs it, and `stale()` while
 * the result shown is a kept one its loader is running again for (#148). `@await (user as u)` reads
 * it like any source.
 */
export interface LoaderSource<T = unknown> {
    readonly data: ReadonlySignal<T | undefined>;
    readonly state: ReadonlySignal<LoaderState>;
    readonly error: ReadonlySignal<Error | null>;
    readonly pending: ReadonlySignal<boolean>;
    readonly stale: ReadonlySignal<boolean>;
}

/**
 * The loader of the route `routePath` (its pattern) as a source: the router's per-level state, read.
 *
 * A page with several patterns (`@page '/docs', '/docs/:slug'`) is handed all of them: the router keeps
 * a result under the pattern the path matched, so the source reads that one — the level the navigation
 * is loading, else the one in the route shown, else the first.
 */
export function loaderSource<T = unknown>(routePath: string | readonly string[]): LoaderSource<T> {
    const path = typeof routePath === 'string' ? () => routePath : matchedPattern(routePath);
    const state = computed(() => _loaderState()[path()] ?? 'idle');
    return {
        data: computed(() => _loaderData()[path()] as T | undefined),
        state,
        error: computed(() => _loaderError()[path()] ?? null),
        pending: computed(() => state() === 'pending'),
        stale: computed(() => _loaderStale()[path()] ?? false),
    };
}

/** Which of a page's patterns the router is on: its loader's focus, a level of the route shown, or the first. */
function matchedPattern(patterns: readonly string[]): () => string {
    return computed(() => {
        const focus = _loaderFocus();
        if (focus !== null && patterns.includes(focus)) return focus;
        const level = _route()?.chain.find((c) => patterns.includes(c.path));
        return level ? level.path : patterns[0];
    });
}

/**
 * Why a level's @loader last failed, by its route pattern — `loaderError('/tickets/:id')` (#505).
 * Null when it has not failed, after it succeeds again, and once the router clears its loaders.
 * A rejection that is not an Error is wrapped in one, so the reason is always an Error.
 */
export function loaderError(routePath: string): Error | null {
    return _loaderError()[routePath] ?? null;
}
export const currentRoute: ReadonlySignal<ResolvedRoute | null> = computed(() => _route());
/**
 * Last navigation error kind: '403' (guard denied, no redirect), '404' (no match, or a loader threw
 * `notFound()`), '500' (a loader failed, #147), or null (last navigation resolved a route). The
 * outlet at `currentNavErrorDepth()` reads this to pick which error page to render.
 */
export const currentNavError: ReadonlySignal<'403' | '404' | '500' | null> = computed(() => _navError());

/**
 * The nesting depth that the current navigation error belongs to.
 *
 * The outlet compares it with its own depth: the one that matches renders the error page, the ones
 * above it keep their level of the chain. 0 for a 404 and for a denial with no allowed prefix,
 * which is the whole-page behaviour of a flat route.
 */
export const currentNavErrorDepth: ReadonlySignal<number> = computed(() => _navErrorDepth());

/**
 * The navigation in progress, for a progress bar or a dimmed page while chunks and data load:
 * `@if (navigation.pending()) { … }`. Auto-imported in a `.pdx` that reads it.
 *
 * `pending()` is true from the moment the before-hooks accept a navigation — not while one of them
 * is still asking "leave this page?" — until its route is published, or it is refused, denied or
 * abandoned. `to()` is its target, query included, while pending; a newer navigation replaces it.
 */
export const navigation: {
    readonly pending: ReadonlySignal<boolean>;
    readonly to: ReadonlySignal<string | null>;
} = {
    pending: computed(() => _navTarget() !== null),
    to: computed(() => _navTarget()),
};
