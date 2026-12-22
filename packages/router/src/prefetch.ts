// Fetching a route's chunk before the click.
//
// `@page` means code splitting: the entry does not carry the whole application, and a route is
// downloaded the first time it is shown. That moves the wait rather than removing it — the first
// click on a route stalls for a network round trip. This is the other half.
//
// `<link rel="prefetch" href="/settings">` does not prefetch a route: in a single-page app it asks
// the server for the SPA fallback — `index.html`, a document the router will never navigate to —
// and never for the route's JavaScript. A declaration that does nothing reads as a solved problem,
// which is worse than no declaration.
//
// What actually prefetches a route is calling its `import()` early. The module cache does the
// deduplication, so the load the outlet performs on the click finds it already resolved.
//
// Early, but not all at once (#250): a prefetch goes through core's load queue, which runs two at a
// time and none while the visitor is waiting for a navigation. The outlet takes the target's
// prefetch when it navigates (`takeRoutePrefetch`) and drops the rest (`cancelOtherPrefetches`).

import { queuePrefetch, takePrefetch, cancelPrefetches } from '@pdxui/core';
import { routeTable, pageModule } from './active';
import { config, chainAllowed } from './navigation';
import { loaderIdentity, parseLoaderQuery, prefetchGeneration, prefetchLoaderCall } from './loader-prefetch';
import { keptResult, keepResult } from './loader-cache';
import { hasPublishedLoader } from './loaders';
import { coerceParams } from './matcher';
import { isBrowser } from './state';

/**
 * What a route says about being fetched ahead of time: on a hover, focus or press of a link to it
 * (`hover`, the default); as soon as a link to it is on the page (`eager`); as soon as a link to it
 * scrolls into view (`viewport`); or never.
 */
export type PrefetchPolicy = 'hover' | 'eager' | 'viewport' | 'never';

/** The policies a route may declare; the compiler reports any other (`PDX_PREFETCH_POLICY`). */
export const PREFETCH_POLICIES: readonly PrefetchPolicy[] = ['hover', 'eager', 'viewport', 'never'];

/** The shape this module reads out of the route table; the rest of an entry is not its business. */
interface PrefetchableRoute {
    path: string;
    prefetch?: string;
}

/**
 * One entry per route PATTERN, not per URL: `/tickets/1` and `/tickets/2` are one chunk, and
 * asking the module cache twice is free while the bookkeeping is not.
 */
const started = new Set<string>();

/**
 * The load a prefetch queued or started for this route, handed to the navigation that needs it: a
 * queued one starts at once, a running one is awaited rather than repeated. Undefined when there is
 * none, and the outlet loads on its own.
 *
 * A second `import()` of a route is not the same as the first. Vite's preload helper remembers the
 * files it has already asked for, and the second caller does not wait for them: it gets the module
 * as soon as the JavaScript is in, while the route's stylesheet the first call is waiting for is
 * still on the wire. The page would be painted unstyled and then move — a 0.0385 layout shift on
 * the landing route when the shell prefetches it at boot.
 */
export function takeRoutePrefetch(path: string): Promise<unknown> | undefined {
    return takePrefetch(path);
}

/**
 * A navigation to `path` drops every other queued prefetch: they would only compete with it. A
 * dropped route is forgotten, so a later hover queues it again.
 */
export function cancelOtherPrefetches(path: string): void {
    for (const dropped of cancelPrefetches(path)) started.delete(dropped);
}

/** Test seam: the module cache is per-process and a suite needs a clean one between cases. */
export function resetPrefetch(): void {
    started.clear();
    cancelPrefetches();
}

/** The routes this build knows about — the build-time table first, as the outlet reads it. */
function table(): PrefetchableRoute[] {
    const compiled = routeTable() as PrefetchableRoute[] | null;
    if (compiled && compiled.length > 0) return compiled;
    return (globalThis as { __pdx_routes?: PrefetchableRoute[] }).__pdx_routes ?? [];
}

/**
 * The route a URL belongs to.
 *
 * Deliberately loose: segment count and literal segments must agree, and `:anything` matches any
 * one segment — a param CONSTRAINT is not checked. Being wrong here costs a chunk nobody needed,
 * never a wrong page, and duplicating the matcher's constraint rules to save that would be the
 * second copy of a thing that must not drift.
 */
export function routeFor(url: string): PrefetchableRoute | undefined {
    const clean = url.split(/[?#]/)[0];
    if (!clean.startsWith('/')) return undefined;         // external, or a scheme we do not own
    const segs = clean.split('/').filter(Boolean);

    for (const route of table()) {
        const pattern = route.path.split('/').filter(Boolean);
        if (pattern.length !== segs.length) continue;
        if (pattern.every((p, i) => p.startsWith(':') || p === segs[i])) return route;
    }
    return undefined;
}

/** What the route says, normalised; `hover` when it says nothing. */
export function policyFor(url: string): PrefetchPolicy {
    const declared = routeFor(url)?.prefetch;
    return declared === 'never' || declared === 'eager' || declared === 'viewport' ? declared : 'hover';
}

/**
 * ONE observer for every link waiting to be seen, not one each: a list page renders a link per row,
 * and an observer per link is that many observers for one question.
 */
let viewportObserver: IntersectionObserver | null = null;
const onSeen = new WeakMap<Element, () => void>();

/**
 * Call `seen` the first time `el` intersects the viewport, then stop watching it. Returns the way
 * to stop watching it earlier — a link that leaves the page before it was seen.
 *
 * Without `IntersectionObserver` (a test environment, an old browser) nothing is watched, and the
 * link still prefetches on hover, focus and press.
 */
export function whenInView(el: Element, seen: () => void): () => void {
    if (typeof IntersectionObserver === 'undefined') return () => {};
    viewportObserver ??= new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            const cb = onSeen.get(entry.target);
            onSeen.delete(entry.target);
            cb?.();
        }
    });
    onSeen.set(el, seen);
    viewportObserver.observe(el);
    const observer = viewportObserver;
    return () => { onSeen.delete(el); observer.unobserve(el); };
}

/**
 * Is prefetching worth someone's money right now?
 *
 * `saveData` is the visitor asking not to spend it, and a 2G connection is one where a speculative
 * download competes with the page they are actually reading. Both are read defensively: the
 * Network Information API is not in every browser, and the absence of it is not a slow connection.
 */
export function prefetchAllowed(): boolean {
    const conn = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!conn) return true;
    if (conn.saveData === true) return false;
    return conn.effectiveType !== 'slow-2g' && conn.effectiveType !== '2g';
}

/**
 * Queue a fetch of the chunk this URL will need, if there is one and it is wanted.
 *
 * Returns whether a fetch was QUEUED, which is what a test can assert on; a caller has nothing to
 * do with the answer. Failure is swallowed on purpose: a prefetch that cannot reach the network is
 * a click that will load normally, not an error the visitor should be shown — the outlet reports
 * the real one when the navigation happens.
 */
export function prefetchRoute(url: string | null | undefined): boolean {
    if (!url) return false;
    // On the server (#160) there is no next click to make faster: a build imports every page itself,
    // and a loader started here would be a request made for no visitor.
    if (!isBrowser) return false;
    if (!prefetchAllowed()) return false;

    // The data first: it does not depend on whether the chunk is already in.
    const policy = policyFor(url);
    if (policy === 'hover' || policy === 'viewport') void prefetchData(url);

    const route = routeFor(url);
    if (!route || route.prefetch === 'never') return false;
    if (started.has(route.path)) return false;

    // No loader means nothing to fetch, and that is the normal case twice over: in dev the page
    // modules are already imported, and a route with `preload: true` was deliberately kept in the
    // entry. Mark it done anyway — the answer will not change.
    const load = pageModule(route.path);
    started.add(route.path);
    if (!load) return false;

    // A failed prefetch is a normal load later: the queue forgets it once it settles, so the outlet
    // starts its own. The queue handles the settled promise, so a failure is not reported unhandled.
    return queuePrefetch(route.path, load);
}

/**
 * Start the loader of the route `url` leads to, for the navigation a hover or a link in view
 * announces (#119). Matched by the router's own matcher, constraints included: a call is keyed by
 * the params it receives. Every guard of the chain is asked first, and a route the visitor may not
 * enter has its loader left alone. Returns whether a call was started.
 */
async function prefetchData(url: string): Promise<boolean> {
    const cut = url.search(/[?#]/);
    const path = cut >= 0 ? url.slice(0, cut) : url;
    const search = url.indexOf('?') >= 0 ? url.slice(url.indexOf('?')) : '';
    const match = config.matcher.match(path);
    if (!match?.route.loader || match.route.redirect) return false;
    const chain = config.matcher.chain(match.route);
    const generation = prefetchGeneration();
    if (!await chainAllowed(chain) || generation !== prefetchGeneration()) return false;
    // Skip only fresh levels whose data the child can actually see. A cache entry
    // for a different visit is not a reason to run a child against the current page.
    for (const level of chain) {
        const loader = level.loader;
        if (!loader) continue;
        const identity = loaderIdentity(level.path, match.params, search);
        const kept = keptResult(identity);
        if (kept?.fresh) {
            if (!hasPublishedLoader(level.path, identity, kept.data)) return false;
            continue;
        }
        const params = coerceParams(level.path, match.params);
        const query = parseLoaderQuery(search);
        return prefetchLoaderCall(identity, (signal) => loader({ params, query, signal }),
            result => keepResult(level, identity, result), () => !!keptResult(identity));
    }
    return false;
}
