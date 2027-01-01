// <pdx-router-outlet> — production-grade router outlet.
//
// Keep-alive uses DocumentFragment freeze/resume pattern:
//   - Freeze: move to DocumentFragment -> disconnectedCallback fires but _keepAlive skips cleanup;
//     each component of the page suspends its scope (#269): its effects are parked, its polling and
//     the framework's timers pause, and no request starts
//   - Resume: re-append to DOM -> connectedCallback fires -> each parked effect runs once, timers go
//     on with the time they had left, a source that went stale meanwhile is refreshed
//   - Zero CPU cost while frozen, except a timer the developer started outside an effect
//
// Transitions: uses CSS enter/exit classes from @pdxui/core transitions API.
// Layout: layout chain managed by _resolveLayoutStack() + _diffLayouts().
//
// Default: DESTROY component on navigate away (full mount/destroy lifecycle)
// Opt-in: @page '/path' { keepAlive } -> freeze/resume pattern

import { registeredRoutes, type RegisteredRoute } from './registered-routes';
import { $t, effect, enter, injectTransitionCSS, screen, signal, provide, announce, registerComponentStrings, getComponentString, splashReady, isSplashUp, DEV } from '@pdxui/core';
import { RouteParams } from './route-types';
import { createRouter, navigate, currentRoute, currentNavError, currentNavErrorDepth, currentPath, registerGuardChecker, onBeforeNavigate, pageModule, toRouteConfig, retryNavigation, navigationInFlight, activeGuardChecker } from './active';
import type { RouteConfig, ResolvedRoute, NavigationHop } from './active';
import { loadPage } from './page-load';
import { permissionGuard } from './permission-guard';
import { adoption } from './adoption';
import { _guardsAsked } from './state';

// The router paints two things a user reads — the loading placeholder and the error page — so their
// text is registered strings, not literals: an app in another language can replace
// "404 · Page not found · ← Back to home".
registerComponentStrings('router', {
    loading: 'Loading...',
    notFound: 'Page not found',
    error: 'Error {code}',
    backHome: '← Back to home',
    loadFailed: 'Failed to load page: {message}',
    loaderFailed: 'This page could not load its data',
    retry: 'Try again',
});

const routerString = (key: string): string => getComponentString('router', key)();

// ─── Transition Preset Resolution ───────────────────────────────────
// @page { transition: 'fade' } → enter: 'fade-in', exit: 'fade-out'
// @page { transition: 'slide-left' } → enter: 'slide-left', exit: 'slide-left' (same class, different from/to)

function resolveTransition(name: string | undefined, phase: 'in' | 'out') {
    if (!name || name === 'none' || screen.prefersReducedMotion.peek()) return;
    return name === 'fade' || name === 'scale' ? name + '-' + phase : name;
}

// ─── Layout Nesting ─────────────────────────────────────────────────

interface LayoutInstance {
    tag: string;          // CE tag name: 'pdx-layout', 'pdx-admin-layout'
    element: HTMLElement;
    /**
     * Where this layout's pages (or the next layout) go: a `display: contents` host the outlet puts
     * INTO the layout before it renders, so the layout projects it into its slot once and it stays
     * there. The slot itself does not stay: a `.pdx` layout replaces its `<slot>` with what it
     * captured, so looking the slot up again would find nothing, and every navigated page would be
     * appended after the whole layout.
     */
    host: HTMLElement;
}

// The active page, the frozen keep-alive pages and the layout stack are instance fields, not module
// state: module state makes the outlet a singleton by construction, and a second one on the page
// would write over the first one's bookkeeping. Nested routes need a second outlet INSIDE the first.

let routerInitialized = false;

// Distinct from routerInitialized, which stays false when an app registers no routes at
// all: this only says the boot attempt has happened. Until it has, a null route means
// "the table isn't loaded yet", NOT "no such page" — see _handleRouteChange.
let routerBootstrapped = false;

/** How many frozen pages an outlet keeps without a `keep-alive-max` attribute (#270). */
const DEFAULT_KEEP_ALIVE_MAX = 10;

/**
 * Take a page out for good. A keep-alive page carries `_keepAlive = true` from its first activation,
 * and a removal would only freeze it — no cleanup — so the flag is cleared first. For a page that
 * is not kept the flag is already false.
 */
function discard(el: HTMLElement): void {
    el._keepAlive = false;
    el.remove();
}

// Route config lookup
const routeConfigMap = new Map<string, RegisteredRoute>();

function autoInitRouter(): void {
    if (routerInitialized) return;

    // Auto-bridge: router guards use core's permission system (deny by default on error)
    registerGuardChecker(permissionGuard);

    // The project's route table first, the modules' registrations second.
    //
    // `globalThis.__pdx_routes` is filled by a page module WHEN IT IS IMPORTED, so taking it as the
    // only source would mean the app had to import every page before the router knew any of them
    // existed — and `@page`'s code splitting could not happen, because the dynamic import the
    // outlet performs would resolve to a module already in the entry chunk. The compiler emits the
    // whole table from the same `@page` declarations, in dev and in a build, and the outlet imports
    // a page the first time it shows it. The registrations are what an app without the plugin has.
    const registered = registeredRoutes();
    if (!registered || registered.length === 0) return;

    for (const r of registered) routeConfigMap.set(r.path, r);

    // `toRouteConfig` is the one place a table route becomes a RouteConfig, and it lists why each
    // field has to travel: a field dropped there fails in silence.
    const routes: RouteConfig[] = registered.map(toRouteConfig);

    // Read redirect table from __pdx_redirects
    const globalRedirects = globalThis.__pdx_redirects as { from: string; to: string }[] | undefined;

    // Guard-fail redirect is opt-in: by default a denied guard surfaces as a 403 error page
    // (reachable). An app that prefers redirecting on denial sets globalThis.__pdx_guard_redirect.
    //
    // A FUNCTION of the denied permission is the other accepted shape, and it is what an app with a
    // session needs: a denial has two causes, and only the app can tell a missing session (the
    // login) from a missing permission (the 403, where the refusal is).
    const guardFailRedirect = globalThis.__pdx_guard_redirect as
        string | ((permission: string) => string | null | undefined) | undefined;

    createRouter(routes, {
        redirects: globalRedirects,
        ...(guardFailRedirect ? { guardFailRedirect } : {}),
    });
    routerInitialized = true;
    watchGuards();

    // If we are on '/' and there is NO route for '/', go to the first one registered
    // (an app with no landing). If '/' IS a valid route (a landing, say), stay.
    const hasRootRoute = registered.some(r => r.path === '/');
    if (location.pathname === '/' && registered.length > 0 && !hasRootRoute) {
        navigate(registered[0].path);
    }
}

/**
 * The element a route renders.
 *
 * The tag from `routeConfigMap` — the registration the outlet started the router from — and
 * `route.config.component()` only for a route the map does not know: one an app handed to
 * `createRouter` itself.
 */
function elementFor(route: ResolvedRoute, config: RegisteredRoute | undefined): HTMLElement {
    const element = config?.tag ? document.createElement(config.tag) : route.config.component() as HTMLElement;
    if (config?.keepAlive !== undefined && config.keepAlive !== false) element._keepAlive = true;
    return element;
}

/** The routed element and every component inside it that registered an onBeforeLeave guard. */
function leaveGuarded(element: HTMLElement): HTMLElement[] {
    const guarded: HTMLElement[] = element._beforeLeaveCallbacks?.length ? [element] : [];
    for (const el of element.querySelectorAll<HTMLElement>('*')) {
        if (el._beforeLeaveCallbacks?.length) guarded.push(el);
    }
    return guarded;
}

/**
 * Ask every onBeforeLeave guard of the page being left: the routed element's, then those of every
 * component inside it, in tree order. Asking only the routed element would leave a guard registered
 * by a child — a dialog on the page, an editor panel, a warnUnsaved form in either — dead. The
 * first refusal stops the walk, so two dirty forms ask one question; a 'destroy'
 * is kept, but a later refusal still wins over it.
 */
async function checkBeforeLeave(element: HTMLElement): Promise<boolean | 'destroy'> {
    let destroy = false;
    for (const el of leaveGuarded(element)) {
        for (const fn of el._beforeLeaveCallbacks ?? []) {
            const result = await fn();
            if (result === false) return false;
            if (result === 'destroy') destroy = true;
        }
    }
    return destroy ? 'destroy' : true;
}

// ─── Transition Helpers ─────────────────────────────────────────────

// @class-producer the route's element that leaves takes pdx-{animation}
/** Animate exit on an element WITHOUT removing it from DOM (outlet manages removal). */
function animateExit(el: HTMLElement, animation: string): Promise<void> {
    el.classList.add(`pdx-${animation}`, 'pdx-exit-from');
    void el.offsetHeight;  // force reflow
    el.classList.remove('pdx-exit-from');
    el.classList.add('pdx-exit-active');

    return new Promise(resolve => {
        const handler = () => {
            clearTimeout(timer);
            el.classList.remove(`pdx-${animation}`, 'pdx-exit-active');
            el.removeEventListener('transitionend', handler);
            resolve();
        };
        el.addEventListener('transitionend', handler);
        const timer = setTimeout(handler, 500);
    });
}

/** Signal for current route params — provided to descendants via Context Protocol. */
export const routeParams = signal<Record<string, string>>({});

class PdxRouterOutlet extends HTMLElement {
    #dispose: (() => void) | null = null;
    #previousRoute: ResolvedRoute | null = null;

    /** The page this outlet is showing (the destroy-mode one; a kept page is in `_frozenPages`). */
    #activeElement: HTMLElement | null = null;
    /** The «Loading...» of a lazy page whose chunk is in flight, while it stands in for the page. */
    #placeholder: HTMLElement | null = null;
    /** Wait for the real page before announcing it or moving focus at the root. */
    #pendingArrival = false;
    /** Keep-alive frozen pages of THIS outlet: path → { fragment, element, timeout }. */
    readonly #frozenPages = new Map<string, {
        fragment: DocumentFragment;
        element: HTMLElement;
        timeout?: ReturnType<typeof setTimeout>;
    }>();
    /** This outlet's active layout stack, outermost first. Only the root outlet builds one. */
    readonly #layoutStack: LayoutInstance[] = [];

    /**
     * How many outlets are above this one. 0 = the root outlet.
     *
     * It is the index into `route.chain`: the root renders the outermost route, an outlet inside
     * that page renders the next one down. Read once on connect — an outlet does not move between
     * depths without being reconnected, and reading it per navigation would cost a DOM walk on
     * every route change.
     */
    #depth = 0;

    /**
     * Monotonic navigation generation: async work (a lazy import) from a superseded navigation must
     * not clobber `_activeElement` after a newer one has started.
     *
     * Per outlet, not per module. Shared, a child outlet's navigation would bump the counter the
     * PARENT outlet had captured, and the parent's in-flight lazy import would be dropped as stale
     * when nothing about the parent had changed.
     */
    #navGen = 0;
    /**
     * The route this outlet has COMMITTED to, written before anything is awaited.
     *
     * `_previousRoute` cannot answer "is this navigation already being handled?", because it is
     * only written after `checkBeforeLeave` has been awaited. A second resolution arriving in that
     * window would read the stale value, miss the same-route early return, and activate the page a
     * second time — one removal, two additions.
     *
     * Released back to the previous route on every exit that does NOT activate, so a refusal or a
     * pre-bootstrap call cannot leave the outlet believing it moved.
     */
    #claimedRoute: ResolvedRoute | null = null;
    #swipeDispose: (() => void) | null = null;
    #name: string = ''; // empty = main outlet
    #errorElement: HTMLElement | null = null;
    /** Bumped per view transition, so the end of an older one cannot strip a newer one's name. */
    #vtToken = 0;
    /** The before-navigate hook that asks the page's leave guards; the main outlet's only. */
    #leaveHookOff: (() => void) | null = null;
    /**
     * The page element the leave guards let go, and the destination they were asked about. A
     * route-level redirect (or a guard's redirect) runs the before-hooks again for the same
     * navigation, and asking twice would show "Unsaved changes" twice.
     */
    #leaveApproved: { el: HTMLElement; to: string } | null = null;
    /** The route path whose frozen page a guard answered 'destroy' for, applied when it is left. */
    #destroyOnLeave: string | null = null;

    static get observedAttributes() { return ['name']; }
    attributeChangedCallback(attr: string, _old: string, val: string) {
        if (attr === 'name') this.#name = val ?? '';
    }

    connectedCallback() {
        this.#name = this.getAttribute('name') ?? '';
        this.#depth = this.#measureDepth();
        this.style.display = 'block';
        // ⚠️ No view-transition-name here. An element with a view-transition-name is a STACKING
        // CONTEXT: set on connect and left there, every drawer or dialog declared inside a page
        // would have its z-index scoped inside the outlet, so any shell region with a z-index of its
        // own would paint above it — a drawer at 1000 under a header at 20. The name is applied
        // only for the duration of a transition, in `_withViewTransition`.
        injectTransitionCSS();
        injectViewTransitionCSS();

        // Only the ROOT outlet boots the router, owns the layouts, the swipe, the leave hook, the
        // routeParams context and the error page. An outlet nested inside a page is a level of the
        // same navigation, not a second router: it renders its level and nothing else.
        if (!this.#name && this.#depth === 0) {
            // Main outlet: manages pages, layouts, swipe nav
            this.#setupSwipeNavigation();
            queueMicrotask(() => {
                autoInitRouter();
                routerBootstrapped = true;
                // The effect below already ran once, synchronously, before this microtask —
                // with no route table to resolve against. Resolve again now that there is
                // one. A route that resolved during autoInitRouter's own navigation is
                // caught by the same-path early return, so this never renders twice.
                this.#handleRouteChange(this.#levelRoute(currentRoute()));
            });
            // Provide routeParams to all descendants via hierarchical Context Protocol, under its token
            provide(RouteParams, routeParams, this);
            // The page's leave guards are asked where onBeforeNavigate is: BEFORE the address is
            // written. Asked once the route has changed, the address bar would name the destination
            // while "Unsaved changes" is open, and a refusal would come back with a push.
            this.#leaveHookOff = onBeforeNavigate((from, to, hop) => this.#askLeave(from, to, hop));
        }

        this.#dispose = effect(() => {
            const route = currentRoute();
            // A failed navigation leaves `currentRoute()` at null, so TWO failures in a row are
            // one unchanged signal and, subscribed to the route alone, this effect would not re-run:
            // the error page would keep the code and the URL of the FIRST one — a 403 reached from
            // a 404 would render "Page not found" for a page that exists but is forbidden, and the
            // path printed on the page would disagree with the address bar. So it subscribes to
            // the failure itself.
            //
            // Only while there is no route, though. `_path` and `_route` are set one after the
            // other and each set flushes, so a permanent dependency on the path would run this
            // effect once with the NEW path and the OLD route, and the outlet would ask
            // onBeforeLeave twice for a single navigation. In the null state there is no route to
            // be inconsistent with.
            if (!route) { currentNavError(); currentNavErrorDepth(); currentPath(); }
            if (this.#name) {
                this.#handleNamedOutletChange(route);
            } else {
                this.#handleRouteChange(this.#levelRoute(route));
            }
        });
    }

    /**
     * How many unnamed outlets are above this one.
     *
     * Only unnamed ones count: a named outlet is a PARALLEL region at the same URL
     * (`_handleNamedOutletChange`), not a level of the path, so a page inside one is still at the
     * depth of the outlet that page's route was matched at.
     */
    #measureDepth(): number {
        let depth = 0;
        for (let el = this.parentElement; el; el = el.parentElement) {
            if (el.tagName === 'PDX-ROUTER-OUTLET' && !el.getAttribute('name')) depth++;
        }
        return depth;
    }

    /**
     * The level of the matched chain that THIS outlet renders, or null when the chain does not
     * reach this deep — a bare `/tickets/1` under an outlet expecting a child.
     *
     * A flat route is a chain of one, so the root outlet gets exactly what it got before and no
     * path through `_handleRouteChange` had to learn about nesting. The one thing that follows from
     * keying on the level: `/tickets/1/interventions/2` → `/tickets/1/interventions/3` is the SAME
     * route for the root outlet, so its existing same-path early return leaves the parent mounted.
     * That is the whole value of nesting, and it comes for free.
     */
    #levelRoute(route: ResolvedRoute | null): ResolvedRoute | null {
        if (!route) return null;
        const chain = route.chain ?? [route.config];
        const config = chain[this.#depth];
        if (!config) return null;
        return config === route.config ? route : { ...route, path: config.path, config };
    }

    disconnectedCallback() {
        this.#dispose?.();
        this.#dispose = null;
        this.#leaveHookOff?.();
        this.#leaveHookOff = null;
        this.#swipeDispose?.();
        this.#swipeDispose = null;
        for (const [, entry] of this.#frozenPages) {
            if (entry.timeout) clearTimeout(entry.timeout);
        }
        this.#frozenPages.clear();
    }

    /**
     * The before-navigate hook: ask the leave guards of the page on show, before the address moves.
     * A refusal is the router's to handle — a link never writes the address, a Back is put back
     * with `replace` — the same path an `onBeforeNavigate` refusal takes.
     *
     * Asked whenever the PATH changes: a query or hash change keeps the page. A parameter change on
     * the same route (`/owners/1` → `/owners/2`) asks too, because the router cannot say which
     * route a path resolves to before it resolves it.
     *
     * Nothing to ask answers `true` synchronously, and the router does not await a boolean: a
     * promise here on every navigation would defer the resolution of pages with no guard at all,
     * and a page resolved a second time after it has mounted can lose what it rendered.
     */
    #askLeave(from: string, to: string, hop?: NavigationHop): boolean | Promise<boolean> {
        if (from === to) return true;
        const prevRoute = this.#previousRoute;
        if (!prevRoute) return true;
        const el = this.#activeElement || this.#frozenPages.get(prevRoute.config.path)?.element;
        if (!el || leaveGuarded(el).length === 0) return true;

        // The same navigation, on another hop of itself: asked once per GESTURE, not once per
        // destination the router tries. A redirect table entry, a route's own `redirect` and a
        // denied guard all ask again with a new target, and a dialog that appears twice for one
        // click is the same dialog appearing wrongly.
        //
        // The router says which hop this is. Inferring it from the address bar —
        // `location.pathname.endsWith(approved.to)` — holds only while the router leaves the
        // address on the source path through a redirect, which depends on whether the URL was
        // already written. `redirected` is a fact the router has and the address bar is not.
        const approved = this.#leaveApproved;
        if (hop?.redirected && approved && approved.el === el) return true;

        return checkBeforeLeave(el).then((result) => {
            if (result === false) {
                this.#leaveApproved = null;
                return false;
            }
            this.#leaveApproved = { el, to };
            this.#destroyOnLeave = result === 'destroy' ? prevRoute.config.path : null;
            return true;
        });
    }

    async #handleRouteChange(route: ResolvedRoute | null): Promise<void> {
        const prevRoute = this.#previousRoute;

        // Everything below this point may await, so the "am I already on this route?" question has
        // to be answered against a value written HERE, synchronously. `_previousRoute` is written
        // after the await and is therefore stale for anything that starts in between. Before the
        // first claim it is `_previousRoute`.
        const claimed = this.#claimedRoute ?? prevRoute;
        this.#claimedRoute = route;

        // Same route, check param changes
        if (claimed && route && claimed.config.path === route.config.path) {
            if (JSON.stringify(claimed.params) !== JSON.stringify(route.params)) {
                // Update provided routeParams signal (reactive, cascades to all descendants)
                routeParams.set(route.params);
                const el = this.#activeElement || this.#frozenPages.get(claimed.config.path)?.element;
                if (el) {
                    // The attributes follow the params, not only the event.
                    //
                    // Run only at activation, `_applyParams` would leave the page that stays
                    // across a param change with the attribute it mounted with: `@prop id` would
                    // read 7 while `currentParams()` says 9. Rare on a flat route — you seldom
                    // look at a param twice on the same page — and constant with nested routes,
                    // where moving between siblings is the whole gesture.
                    this.#applyParams(el, route.params);
                    el.dispatchEvent(new CustomEvent('pdx-route-change', {
                        detail: route.params, bubbles: false,
                    }));
                }
            }
            this.#previousRoute = route;
            return;
        }

        // Bump generation: any in-flight async activation from an earlier call is now stale.
        //
        // AFTER the same-route return. As the first statement of this method, a second
        // notification for the route already being activated would invalidate that activation's
        // own lazy import: the module arrives, finds `gen !== this.#navGen`, removes its
        // placeholder and mounts nothing. The outlet stays empty for good, with no error and
        // nothing in the console.
        //
        // It is reachable whenever two flushes land for one route while its chunk is still in
        // flight, and a guard denial redirecting makes it certain: the router sets the path and the
        // route index either side of an await, so the target route is notified twice. A call that
        // returns above has started no activation and must therefore invalidate none.
        const gen = ++this.#navGen;

        // The page's leave guards were asked before the address moved (`_askLeave`), so a route
        // change reaching here was let through. What is left of their answer is 'destroy': the page
        // is deactivated as a page that is not kept. It is passed to `_deactivate`, not applied
        // here as `_destroyFrozen(path)`: before `_deactivate` there is no frozen entry yet, and the
        // page would then be frozen as if the guard had said `true`.
        const destroyPrev = !!prevRoute && this.#destroyOnLeave === prevRoute.config.path;
        this.#destroyOnLeave = null;
        this.#leaveApproved = null;

        // Before the route table exists, NOTHING here is renderable — and that is true of a matched
        // route as much as of a null one. A null route is not "no such page" yet, only "not resolved
        // yet", and rendering a 404 for it would put a spurious one on screen on every hard load. A
        // matched route is worse: `routeConfigMap` is what turns it into an element, so activating
        // before the table lands produces nothing while still marking the route as handled, and the
        // second resolution takes the same-path early return. That is a page that stays blank
        // forever, and any router started before the outlet connects reaches it — an app that
        // calls `createRouterFromTable` itself, so the effect's first synchronous run already has
        // a route.
        //
        // The microtask in connectedCallback resolves again the moment the table lands.
        if (!routerBootstrapped) {
            // Nothing was rendered, and connectedCallback's microtask calls this again with the
            // SAME route the moment the table lands. Holding the claim would make that second call
            // take the same-route early return and leave the page blank forever — the failure the
            // comment above describes, from the other side.
            this.#claimedRoute = prevRoute;
            return;
        }

        // The same holds after the bootstrap until the FIRST navigation has resolved. It awaits the
        // app's `onBeforeNavigate` hooks, which may be async — an app fetching the route's strings —
        // so the microtask can find no route yet. A null route with no error is that state: a 404
        // sets '404' and a refusal '403'. Read as a 404 it drew an error page and, through
        // `_focusActive`, let the start-up splash go before any page was there.
        if (!route && currentRoute() === null && currentNavError() === null) {
            this.#claimedRoute = prevRoute;
            return;
        }

        this.#previousRoute = route;
        // Update provided routeParams signal for new route
        routeParams.set(route?.params ?? {});
        // The route a generated page holds, when the app hydrates (`hydrate.ts`).
        const server = adoption.take?.(this, route, route ? routeConfigMap.get(route.config.path) : undefined, this.#depth) ?? null;
        if (!route) {
            if (prevRoute) await this.#deactivate(prevRoute.config.path, destroyPrev);
            this.#teardownLayouts(0);
            // A nested outlet with no level of its own simply empties: `/tickets/1` under a parent
            // that expects a child is the parent alone, which is what a bare parent URL means —
            // not a 404.
            //
            // Except when the level that would have gone here ENDED ON AN ERROR: a guard refused it,
            // or its loader reported not found or failed (#147). The levels above it keep rendering,
            // and the error page belongs to the outlet the level would have used — the tab is
            // refused, the page stays. `currentNavErrorDepth()` is that level, and it is 0 for a
            // no-match 404 and for an error with nothing above it, which is the whole-page
            // behaviour of a flat route.
            const erredHere = currentNavError() !== null && currentNavErrorDepth() === this.#depth;
            if (this.#depth > 0 && !erredHere) return;
            // 403 (guard denied), 404 (no match, or notFound()), 500 (a loader failed) — the runtime
            // tells us which.
            this.#showErrorPage(currentNavError() ?? '404', location.pathname);
            this.#focusActive(); // error page self-announces via role="alert"
            return;
        }

        // A real route is taking over: the error page goes, whatever `activeElement`
        // happens to point at. Unconditional — an error page is reachable from a matched
        // route too (a guard denial), so `!prevRoute` is not the right condition.
        this.#clearErrorPage();

        // Clean up stale elements (e.g. 404 page from initial null route)
        if (!prevRoute && this.#activeElement) {
            this.#activeElement.remove();
            this.#activeElement = null;
        }

        // Layout diff: reuse common layouts, destroy/create divergent ones.
        // Layouts are the root outlet's: a nested level renders into its parent's page, and the
        // shell around that page was already built one level up.
        const newConfig = routeConfigMap.get(route.config.path);
        const newLayouts = this.#depth === 0 ? (newConfig?.layouts ?? []) : [];
        if (!server) this.#diffLayouts(newLayouts);

        // Use View Transitions API for smooth cross-fade/slide (baseline 2024)
        const hasTransition = prevRoute && routeConfigMap.get(prevRoute.config.path)?.transition;
        if (server) {
            this.#layoutStack.push(...server.layouts);
            this.#activeElement = server.page;
            this.#applyParams(server.page, route.params);
        } else if (hasTransition && hasTransition !== 'none' && 'startViewTransition' in document && !screen.prefersReducedMotion.peek()) {
            this.#withViewTransition(() => {
                if (prevRoute) this.#deactivateImmediate(prevRoute.config.path, destroyPrev);
                this.#activateImmediate(route);
            });
        } else {
            if (prevRoute) await this.#deactivate(prevRoute.config.path, destroyPrev);
            await this.#activate(route);
        }

        // A navigation started while this page activated — from its own onMount — owns the outlet now
        // (#1957): it moves the focus and announces its page, not this one.
        if (gen !== this.#navGen) return;

        // Move focus only once, from the root. The deepest matched page owns the
        // announcement, even if its module arrives after the parent has mounted.
        if (this.#depth === 0) this.#focusActive();
        else this.#pendingArrival = !!this.#placeholder;
        if (!this.#pendingArrival && gen === this.#navGen) this.#announce(route);
    }

    #announce(route: ResolvedRoute): void {
        if (!this.isConnected || route.chain?.length > this.#depth + 1) return;
        // Prefer this navigation's metadata when the route has a static title.
        const { titleKey, title } = route.config;
        const translated = titleKey && $t(titleKey);
        announce((translated !== titleKey && translated) || title || document.title || route.config.path);
    }

    /**
     * Run `update` as a view transition, with the outlet named for exactly as long as it runs.
     *
     * The name must be present when the transition starts (the old snapshot is taken then) and until
     * it finishes (the new one), and absent otherwise — see the note in `connectedCallback`. It is
     * removed whether `finished` fulfils or rejects (a skipped transition rejects), and only by the
     * transition that set it: a newer one started meanwhile keeps its name.
     */
    #withViewTransition(update: () => void): void {
        const token = ++this.#vtToken;
        this.style.setProperty('view-transition-name', this.#name ? `pdx-outlet-${this.#name}` : 'pdx-page');
        const transition = document.startViewTransition!(update);
        const clear = () => {
            if (token === this.#vtToken) this.style.removeProperty('view-transition-name');
        };
        if (transition?.finished) transition.finished.then(clear, clear);
        else clear();
    }

    /** Make the active page programmatically focusable and move focus to it. */
    #focusActive(): void {
        // A newer immediate page also cancels focus owed to an earlier lazy page.
        this.#pendingArrival = false;
        const el = this.#activeElement;
        if (!el || typeof el.focus !== 'function') return;
        // A lazy page still in flight: its placeholder is not the page. Focusing it would draw the
        // browser's focus ring round «Loading...» and lose the focus to <body> when the page
        // replaces it; the page takes it when it arrives instead.
        if (el === this.#placeholder) { this.#pendingArrival = true; return; }
        // The root outlet shows a page — or its refusal: either way the app has its first screen.
        firstPageShown();
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        // `focusVisible: false`: the focus is moved for assistive technology and for the next Tab,
        // not to draw the browser's ring round a whole page. In Chromium, without it, a
        // programmatically focused page matches `:focus-visible` and the design system outlines
        // it. A browser without the option ignores it and draws the ring. The type is
        // widened here because TypeScript's `lib.dom` does not list the option yet.
        const options: FocusOptions & { focusVisible?: boolean } = { preventScroll: true, focusVisible: false };
        // In the next frame, not now. To know whether an element can take the focus the browser lays
        // the page out, and a page that has just been mounted is laid out in full: done here, that is
        // a layout before the page has its data, and another when they arrive. On the showcase's
        // customers route at a phone's window, processor four times slower, it was 87 ms of the 844
        // before the rows were on the page; in the frame the main thread is busy 0.96 of the time on
        // that route, style and layout 0.93 (twenty-five loads a build, alternated).
        requestAnimationFrame(() => {
            // Another page is active by now, or this one has left.
            if (this.#activeElement !== el || !el.isConnected) return;
            // Something in the page has the focus already: a field that asked for it as it mounted
            // (`autofocus` is taken in a frame too, and that frame came first), or where the reader
            // clicked meanwhile. Moving the focus to the page would take it from there.
            const active = document.activeElement;
            if (active && active !== el && el.contains(active)) return;
            // A modal opened while the page was entering can now own focus. Its
            // trap has hidden the outlet, so focusing it would strand keyboard users.
            if (!el.closest('[aria-hidden="true"]')) el.focus(options);
        });
    }

    /**
     * Deactivate without CSS animation (used when View Transitions API handles the visual).
     * `destroy`: a leave guard answered 'destroy', so a keep-alive page is not kept.
     */
    #deactivateImmediate(path: string, destroy = false): void {
        const config = routeConfigMap.get(path);
        const isKeepAlive = !destroy && config?.keepAlive !== undefined && config.keepAlive !== false;

        if (isKeepAlive && this.#activeElement) {
            const fragment = document.createDocumentFragment();
            this.#activeElement._keepAlive = true;
            fragment.appendChild(this.#activeElement);
            this.#frozenPages.set(path, { fragment, element: this.#activeElement });
            this.#activeElement = null;
            this.#boundFrozen();
            if (typeof config.keepAlive === 'number' && config.keepAlive > 0) {
                const entry = this.#frozenPages.get(path)!;
                entry.timeout = setTimeout(() => this.#destroyFrozen(path), config.keepAlive);
            }
        } else if (this.#activeElement) {
            discard(this.#activeElement);
            this.#activeElement = null;
        }
    }

    /** After the optional exit animation, use the same freeze and disposal path
     * as a view transition. A later navigation may have replaced the page. */
    async #deactivate(path: string, destroy = false): Promise<void> {
        const element = this.#activeElement;
        if (!element) return;
        const exit = resolveTransition(routeConfigMap.get(path)?.transition, 'out');
        if (exit) await animateExit(element, exit);
        if (element === this.#activeElement) this.#deactivateImmediate(path, destroy);
    }

    /**
     * At most `keep-alive-max` frozen pages (default 10): past it, the least recently used is
     * destroyed (#270). The map's insertion order is that order — a resumed page leaves it, and comes
     * back at the end when it is frozen again. `@page { keepAlive: n }` stays a timeout in ms.
     */
    #boundFrozen(): void {
        const raw = this.getAttribute('keep-alive-max');
        const asked = raw === null ? NaN : Number(raw);
        const max = Number.isInteger(asked) && asked >= 1 ? asked : DEFAULT_KEEP_ALIVE_MAX;
        for (const path of this.#frozenPages.keys()) {
            if (this.#frozenPages.size <= max) break;
            this.#destroyFrozen(path);
        }
    }

    #destroyFrozen(path: string): void {
        const entry = this.#frozenPages.get(path);
        if (!entry) return;
        if (entry.timeout) clearTimeout(entry.timeout);
        // Set _keepAlive to false so disconnectedCallback does full cleanup (dispose effects/subs).
        entry.element._keepAlive = false;
        // The element lives in a DocumentFragment (already disconnected), so removing it
        // from the DOM would NOT re-fire disconnectedCallback — its disposers would leak.
        // Invoke the CE lifecycle explicitly to run full teardown, then detach from the fragment.
        // Its child components were frozen with it and will not be disconnected again either: they
        // are torn down the same way, deepest first, before the page (#268).
        const children = Array.from(entry.element.querySelectorAll('*'))
            .filter((el) => (el as { _frozenWithAncestor?: boolean })._frozenWithAncestor === true);
        for (const child of children.reverse()) {
            (child as { _frozenWithAncestor?: boolean })._frozenWithAncestor = false;
            (child as { disconnectedCallback?: () => void }).disconnectedCallback?.();
        }
        (entry.element as { disconnectedCallback?: () => void }).disconnectedCallback?.();
        entry.element.remove();
        this.#frozenPages.delete(path);
    }

    /** Resume or create a page synchronously, including inside a View Transition. */
    #activateImmediate(route: ResolvedRoute): HTMLElement | undefined {
        const path = route.config.path;
        const frozen = this.#frozenPages.get(path);
        if (frozen) {
            clearTimeout(frozen.timeout);
            this.#frozenPages.delete(path);
        }
        const element = frozen?.element ?? elementFor(route, routeConfigMap.get(path));
        if (this.#connectActive(element, route)) return element;
    }

    /**
     * Put `element` in the outlet as the active page, and say whether it still is once connected.
     *
     * A page mounts as it connects, so its `onMount` runs inside `appendChild`, and a start page that
     * sends the visitor on — `navigate('/home')` there — starts the next navigation before this one
     * has finished (#1957). The page is recorded as active BEFORE it connects, so that navigation
     * deactivates this page, and not the one before it. After it, the page is no longer the active
     * one, and the activation that connected it stops: going on, it would record it again, beside the
     * page the visitor was sent to.
     */
    #connectActive(element: HTMLElement, route: ResolvedRoute, placeholder?: HTMLElement): boolean {
        // The parent connects its own outlet synchronously. A later attribute write
        // would mount both pages with empty params and overwrite the child's title.
        this.#activeElement = element;
        this.#applyParams(element, route.params);
        if (this.#activeElement !== element) return false;
        if (placeholder) placeholder.replaceWith(element);
        else this.#getPageContainer().appendChild(element);
        return this.#activeElement === element;
    }

    async #activate(route: ResolvedRoute): Promise<void> {
        const path = route.config.path;
        const config = routeConfigMap.get(path);
        const enterAnim = resolveTransition(config?.transition, 'in');

        // A frozen page is already loaded, even for an originally lazy route.
        const tableLoad = pageModule(path);
        if (config?.lazy && (tableLoad || config.file) && !this.#frozenPages.has(path) && !customElements.get(config.tag)) {
            const gen = this.#navGen; // capture: a newer navigation invalidates this import result
            // The stand-in, on the design system's tokens (`injectPlaceholderCSS`) and HIDDEN for
            // its first `LOADING_DELAY_MS`: a chunk that arrives sooner is never announced by a
            // flash of «Loading...», and while the start-up splash is up it is the loading state,
            // so this one is not drawn at all. Its text is there from the start, for a
            // reader who asks what the outlet holds.
            injectPlaceholderCSS();
            const placeholder = document.createElement('div');
            placeholder.className = 'pdx-route-loading';
            placeholder.setAttribute('role', 'status');
            placeholder.textContent = routerString('loading');
            placeholder.hidden = true;
            const reveal = setTimeout(() => {
                if (placeholder.isConnected && !isSplashUp()) placeholder.hidden = false;
            }, LOADING_DELAY_MS);
            this.#getPageContainer().appendChild(placeholder);
            this.#activeElement = placeholder;
            this.#placeholder = placeholder;
            this.#pendingArrival = false;

            // A superseded import must leave the new page and its placeholder alone.
            const stale = () => {
                clearTimeout(reveal);
                if (gen === this.#navGen) return false;
                placeholder.remove();
                if (this.#placeholder === placeholder) this.#placeholder = null;
                return true;
            };

            // The route table's literal `import()` when there is one, the runtime string
            // otherwise. The literal is what makes the page its own chunk: `/* @vite-ignore */`
            // tells Rollup not to look at the specifier, so on its own it produces no split at all
            // and every page stays in the entry. The fallback is for a registration with a `file`
            // and no table behind it; a table route carries no `file`, since in a build it would be
            // the page's absolute path on the machine that built it.
            //
            // A load a prefetch already started is AWAITED, not repeated: a second `import()` does
            // not wait for the stylesheet the first one is fetching, and the page would paint
            // unstyled and then move (`prefetchedLoad`).
            //
            // The navigation is what the visitor waits for (#250): its prefetch is taken — a queued
            // one starts now — every other queued prefetch is dropped, and its own load holds the
            // queue back until it lands.
            loadPage(route, config, tableLoad).then(async () => {
                if (stale()) return;
                const element = elementFor(route, config);
                this.#placeholder = null;
                if (!this.#connectActive(element, route, placeholder)) return;
                // The focus the navigation owed this page — unless the reader has put it somewhere
                // since, which is theirs to keep.
                if (this.#pendingArrival) {
                    this.#pendingArrival = false;
                    const active = document.activeElement;
                    if (this.#depth === 0 && (!active || active === document.body)) this.#focusActive();
                    if (gen === this.#navGen) this.#announce(route);
                }
                firstPageShown();
                if (enterAnim) await enter(element, enterAnim);
            }).catch((err: Error) => {
                if (stale()) return;
                // Surface the failure both visually (accessible) and in the console — at once, not
                // after the delay, and over the splash's head: the app is as ready as it will be.
                placeholder.setAttribute('role', 'alert');
                placeholder.textContent = routerString('loadFailed').replace('{message}', String(err.message));
                placeholder.classList.add('pdx-route-error');
                placeholder.hidden = false;
                // This is the arrival, not a transient loading indicator. Keep
                // focus if the reader moved elsewhere while the import ran.
                this.#placeholder = null;
                if (this.#pendingArrival) {
                    this.#pendingArrival = false;
                    if (this.#depth === 0 && document.activeElement === document.body) this.#focusActive();
                }
                console.error(`[pdx-router] Lazy load failed for ${path}:`, err);
                firstPageShown();
            });
            return;
        }

        const element = this.#activateImmediate(route);
        if (element && enterAnim) await enter(element, enterAnim);
    }

    #applyParams(element: HTMLElement, params: Record<string, string>): void {
        // The route/shell boundary, as the router knows it: `__PDX_DEVTOOLS__.outline()` and `page()`
        // describe the outermost routed element, never the layout around it (#271). Development
        // only, like the rest of the devtools.
        if (DEV) element.setAttribute('data-pdx-route', '');
        if (!params) return;
        for (const [k, v] of Object.entries(params)) {
            element.setAttribute(k, v);
        }
    }

    // ─── Swipe Navigation ─────────────────────────────────────────

    /** Navigate back on an unclaimed right swipe. */
    #setupSwipeNavigation(): void {
        let startX = 0;
        let startY = 0;
        let startTime = 0;
        let pointer: number | null = null;
        const doc = this.ownerDocument;
        const releases = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
        const cancel = () => {
            pointer = null;
            for (const type of releases) doc.removeEventListener(type, outside, true);
            doc.defaultView?.removeEventListener('blur', cancel);
        };
        // Release in capture even if a nested control stops propagation. Only
        // decide about navigation after that control can claim the pointerup.
        const released = new WeakSet<PointerEvent>();
        const outside = (e: PointerEvent) => {
            if (pointer !== e.pointerId) return;
            if (e.type === 'pointerup') released.add(e);
            cancel();
        };

        const onDown = (e: PointerEvent) => {
            // A mouse or pen drag selects content. Touches inside a grid belong
            // to the grid even before the first move (selection or horizontal pan).
            if (e.pointerType !== 'touch' || e.defaultPrevented || pointer !== null
                || (e.target as Element).closest('[role=grid],[role=treegrid]')) return;
            pointer = e.pointerId;
            for (const type of releases) doc.addEventListener(type, outside, true);
            doc.defaultView?.addEventListener('blur', cancel);
            startX = e.clientX; startY = e.clientY; startTime = Date.now();
        };
        const onUp = (e: PointerEvent) => {
            if (!released.delete(e) || e.defaultPrevented || Date.now() - startTime > 300) return;
            const dx = e.clientX - startX;
            if (dx > 80 && dx > Math.abs(e.clientY - startY) && history.length > 1) history.back();
        };
        this.addEventListener('pointerdown', onDown);
        this.addEventListener('pointerup', onUp);
        this.#swipeDispose = () => {
            cancel();
            this.removeEventListener('pointerdown', onDown);
            this.removeEventListener('pointerup', onUp);
        };
    }

    // ─── Named Outlet (parallel) ─────────────────────────────────

    /**
     * Handle route change for a NAMED outlet.
     * Looks for @outlet declarations in the matched route's config.
     * Renders the assigned component, or clears if no assignment.
     */
    #handleNamedOutletChange(route: ResolvedRoute | null): void {
        const config = route ? routeConfigMap.get(route.config.path) : null;
        const outlets = config?.outlets;
        const assignment = outlets?.find(o => o.name === this.#name);

        if (assignment) {
            // Both decisions below are about what THIS outlet is showing, so both read
            // `_namedElement`, not the MAIN outlet's page: compared against the page, the reuse
            // check would skip a render whenever the two share a tag and never skip the rebuild
            // it is for, and a removal guarded by `parentNode === this` is false for a page that
            // lives in another outlet — so nothing would ever be removed, and each new assignment
            // would pile up beside the first.
            const current = this._namedElement;
            if (current?.tagName.toLowerCase() === assignment.tag) return;
            if (current) current.remove();
            // Create and append the named outlet component
            const el = document.createElement(assignment.tag);
            this.appendChild(el);
            // Track per-instance (named outlets don't use module-level activeElement)
            this._namedElement = el;
        } else {
            // No assignment for this outlet in current route — clear
            const el = this._namedElement;
            if (el) { el.remove(); this._namedElement = null; }
        }
    }

    // ─── Error Pages ──────────────────────────────────────────────

    /**
     * Show an error page for a given status code.
     * Looks for registered error page CE tags in __pdx_error_pages,
     * falls back to a default inline error display.
     */
    #showErrorPage(code: string, path: string): void {
        // An error page REPLACES what is showing, error pages included. Tracked per-outlet
        // because a single shared slot would let a second error render overwrite the pointer to
        // the first, and nothing could reclaim it afterwards — the orphan would stay in the DOM
        // through every later navigation.
        this.#clearErrorPage();

        // Look for registered error page components
        const errorPages = globalThis.__pdx_error_pages as Record<string, string> | undefined;
        const tag = errorPages?.[code];

        if (tag && customElements.get(tag)) {
            const el = document.createElement(tag);
            el.setAttribute('code', code);
            el.setAttribute('path', path);
            this.appendChild(el);
            this.#errorElement = el;
            this.#activeElement = el;
            return;
        }

        // Default fallback: inline error display
        const el = document.createElement('div');
        // A11y: role="alert" so screen readers announce the error; labelled for context.
        el.setAttribute('role', 'alert');
        const headline = code === '404'
            ? routerString('notFound')
            : code === '500'
                ? routerString('loaderFailed')
                : routerString('error').replace('{code}', code);
        el.setAttribute('aria-label', headline);
        el.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px 20px;text-align:center;';
        el.innerHTML = `
            <h1 style="font-size:4rem;margin:0;opacity:.3">${code}</h1>
            <p style="font-size:1.2rem;margin:16px 0 0;opacity:.6"></p>
            <p style="opacity:.4;margin:8px 0 0"><code></code></p>
            <a href="/" style="margin-top:24px;color:inherit"></a>
        `;
        // Through textContent, not innerHTML: a translation is consumer-supplied text, and it is
        // handled the same way the (attacker-controllable) path below already is.
        const _headEl = el.querySelector('p');
        if (_headEl) _headEl.textContent = headline;
        const _homeEl = el.querySelector('a');
        if (_homeEl) _homeEl.textContent = routerString('backHome');
        // `path` is the live URL (attacker-controllable) → inject via textContent, never innerHTML.
        const _codeEl = el.querySelector('code');
        if (_codeEl) _codeEl.textContent = path;
        // A loader that failed may succeed on a second try (#147): the retry runs the navigation, and
        // the level's loader, again — the levels above keep their data.
        if (code === '500') {
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = routerString('retry');
            retry.style.cssText = 'margin-top:24px';
            retry.addEventListener('click', () => retryNavigation());
            _homeEl?.before(retry);
        }
        this.appendChild(el);
        this.#errorElement = el;
        this.#activeElement = el;
    }

    /** Remove the error page this outlet is showing, if any. */
    #clearErrorPage(): void {
        if (!this.#errorElement) return;
        this.#errorElement.remove();
        if (this.#activeElement === this.#errorElement) this.#activeElement = null;
        this.#errorElement = null;
    }

    // ─── Layout Management ──────────────────────────────────────────

    /** Get the container where pages should be appended (innermost layout or this outlet). */
    #getPageContainer(): HTMLElement {
        // The host the layout projected into its slot — see `LayoutInstance.host`.
        return this.#layoutStack.at(-1)?.host ?? this;
    }

    /**
     * Diff layout stacks: reuse common prefix, destroy/create divergent suffix.
     * Example: old=['pdx-layout','pdx-admin'] new=['pdx-layout','pdx-settings']
     *   → keep pdx-layout, destroy pdx-admin, create pdx-settings
     */
    #diffLayouts(newLayouts: string[]): void {
        const oldTags = this.#layoutStack.map(l => l.tag);

        // Find divergence point
        let divergeIdx = 0;
        while (divergeIdx < oldTags.length && divergeIdx < newLayouts.length
               && oldTags[divergeIdx] === newLayouts[divergeIdx]) {
            divergeIdx++;
        }

        // Tear down from divergeIdx onwards (reverse order)
        this.#teardownLayouts(divergeIdx);

        // Build new layouts from divergeIdx onwards
        for (let i = divergeIdx; i < newLayouts.length; i++) {
            const tag = newLayouts[i];
            const element = document.createElement(tag);
            element.style.display = 'contents';

            // The page host goes in BEFORE the layout connects: its render captures it and projects
            // it into the slot, and it is the one stable place pages are put from then on.
            const host = document.createElement('div');
            host.setAttribute('data-pdx-layout-host', tag);
            host.style.display = 'contents';
            element.appendChild(host);

            // Nest inside the previous layout's host, or this outlet
            const parent = i === 0 ? this as HTMLElement : this.#layoutStack[i - 1].host;
            parent.appendChild(element);
            // A layout that drew a `<slot>` synchronously and does not project (plain HTML, a
            // hand-written element) left the host beside it: the host goes in.
            const slot = ownDefaultSlot(element);
            if (slot && !slot.contains(host)) slot.appendChild(host);

            this.#layoutStack.push({ tag, element, host });
        }
    }

    /** Remove layout instances from index onwards (reverse order). */
    #teardownLayouts(fromIndex: number): void {
        for (let i = this.#layoutStack.length - 1; i >= fromIndex; i--) {
            this.#layoutStack[i].element.remove();
        }
        this.#layoutStack.length = fromIndex;
    }
}

/**
 * Resolve the address again when a guard the shown route was asked answers differently now (#1957).
 *
 * Guards run inside a navigation, so without this a page whose permission was revoked stayed on
 * screen, and a 403 stayed after the permission was granted, until the visitor navigated. The
 * navigation records each guard with the answer it gave; this compares those answers with the live
 * ones, which read core's permissions and so subscribe to them.
 *
 * Only for the checker the outlet installs: an app's own checker is not reactive, and comparing its
 * answers with core's would differ for ever and retry for ever. And never over a navigation in
 * flight: the app that ends a session navigates as it drops the permissions, and a retry would
 * replace that navigation with one to the page being left. The one in flight asks the guards itself,
 * and publishing records its answers, which this compares again.
 */
function watchGuards(): void {
    effect(() => {
        const asked = _guardsAsked();
        if (activeGuardChecker() !== permissionGuard) return;
        if (!asked.some((guard) => permissionGuard(guard.name) !== guard.allowed)) return;
        // Outside the effect: run here, the navigation's reads would subscribe it to the route.
        queueMicrotask(() => { if (!navigationInFlight()) retryNavigation(); });
    });
}

/**
 * The layout's own default slot: one it drew itself, with no custom element between the two (#1957).
 *
 * `querySelector('slot')` does not stop at a component boundary, so a layout that draws a component
 * with a slot of its own before its default one — an app shell's rail — gave the page to that
 * component. A slot inside another element with a `-` in its tag is that element's, the rule core's
 * slot projection reads by (`ownsNode`, `core/src/component/slots.ts`). An unnamed slot is the
 * default; a layout that has only named ones gives its first.
 */
function ownDefaultSlot(layout: HTMLElement): HTMLSlotElement | null {
    const own = Array.from(layout.querySelectorAll('slot')).filter((slot) => {
        for (let p = slot.parentElement; p && p !== layout; p = p.parentElement) {
            if (p.tagName.includes('-')) return false;
        }
        return true;
    });
    return own.find((slot) => !slot.hasAttribute('name')) ?? own[0] ?? null;
}

// ─── The start-up splash and the page placeholder ─────────

/** How long a lazy page's placeholder stays hidden: a chunk that arrives sooner never flashes it. */
const LOADING_DELAY_MS = 300;

/**
 * The splash leaves once the root outlet has shown its first screen — a page, or the refusal of one.
 * Handed to the splash when this module is evaluated, which is before the document's `load`: the
 * entry imports the router.
 */
let firstPageShown: () => void = () => {};
if (typeof document !== 'undefined') splashReady(new Promise<void>((resolve) => { firstPageShown = resolve; }));

function outletStyles(css: string): () => void {
    let injected = false;
    return () => {
        if (injected || typeof document === 'undefined') return;
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
        injected = true;
    };
}

/** The placeholder's look, on the design system's tokens, with a fallback where there is none. */
const injectPlaceholderCSS = outletStyles(`
.pdx-route-loading { display: flex; align-items: center; justify-content: center; padding: var(--pdx-space-3xl, 40px); color: var(--pdx-color-muted, GrayText); }
.pdx-route-loading[hidden] { display: none; }
.pdx-route-loading.pdx-route-error { color: var(--pdx-color-danger-ink, #b3261e); }
`);

// Only the outlet animates, leaving the navbar and footer in place.
const injectViewTransitionCSS = outletStyles(`
::view-transition-old(pdx-page) { animation: pdx-vt-out 150ms ease both; }
::view-transition-new(pdx-page) { animation: pdx-vt-in 150ms ease both; }
::view-transition-old(root),
::view-transition-new(root) { animation: none; }
@keyframes pdx-vt-out { to { opacity: 0; transform: translateX(-20px); } }
@keyframes pdx-vt-in { from { opacity: 0; transform: translateX(20px); } }
`);

if (typeof customElements !== 'undefined') {
    customElements.define('pdx-router-outlet', PdxRouterOutlet);
}

export { PdxRouterOutlet };
