// __PDX_DEVTOOLS__ v2 — what an agent driving a browser can ask a running app. v2 adds `page()`
// and `outline()` (#271, page-card.ts and outline.ts), and `shell()` and `map()` (#272); the v1
// members are unchanged.
//
// The inspector (inspector.ts) is built for a person in the console: its component tree holds live
// DOM nodes, nothing maps a component to its state, and errors are only counted. This is the
// versioned surface an agent reads with `JSON.stringify(__PDX_DEVTOOLS__.inspect('pdx-login'))`:
// every result serialisable, every function available from page load in development with no level
// change. The overlay is a client of it.
//
// Development only. The runtime calls the `dev*` recorders below behind `if (DEV)`, so a production
// bundle carries neither the recorders' calls nor this global.

import { DEV } from '../utils/env';
import { __pdx_debug, connectDevTools } from './inspector';
import { outlineOf, overlaysOutside, type OutlineOptions } from './outline';
import { pageCard, routeRoot, type PageCard } from './page-card';
import { setupOwners, devForgetOwned, devNameOwned, devOwnedEntries } from './devtools-registry';
import { createDevtoolsMembers, type DevtoolsLoaderSource } from './devtools-members';

import { dataProperty, devSerialise, sensitive } from './snapshot';
export { devSerialise } from './snapshot';

// ─── Instances: ids, props, setup state ──────────────────────────

type Readable = { peek(): unknown };
interface InstanceRecord { props: Map<string, Readable>; state: Map<string, Readable>; deriveds: Map<string, Readable> }

const instanceIds = new WeakMap<object, number>();
const instancesById = new Map<number, WeakRef<Element>>();
const instanceRecords = new WeakMap<object, InstanceRecord>();
let nextInstanceId = 1;

/** The instance's id, stamped the first time it is asked for — at its first connect. */
export function devInstanceId(el: Element): number {
    let id = instanceIds.get(el);
    if (id === undefined) {
        id = nextInstanceId++;
        instanceIds.set(el, id);
    }
    if (!instancesById.has(id)) instancesById.set(id, new WeakRef(el));
    return id;
}

/** A destroyed host is no longer inspectable by id. Its weak key preserves
 * identity across a move, without retaining a WeakRef per discarded host. */
export function devUnmountId(el: Element): number | undefined {
    const id = instanceIds.get(el);
    if (id !== undefined) instancesById.delete(id);
    return id;
}

function recordOf(el: object): InstanceRecord {
    let rec = instanceRecords.get(el);
    if (!rec) {
        rec = { props: new Map(), state: new Map(), deriveds: new Map() };
        instanceRecords.set(el, rec);
    }
    return rec;
}

/** A component's setup begins: its props, and the owner the named signals created now belong to. */
export function devSetupBegin(el: object, props: Record<string, Readable>): void {
    const rec = recordOf(el);
    rec.props = new Map(Object.entries(props));
    rec.state.clear();
    rec.deriveds.clear();
    devForgetOwned(el);
    setupOwners.push(el);
}

/**
 * The setup ended — thrown, or returned `result`: the sources, actions and forms it registered are
 * named after the variables `result` holds them under (#298).
 */
export function devSetupEnd(result?: unknown): void {
    const owner = setupOwners.pop();
    if (owner && result) devNameOwned(owner, result);
}

/**
 * A named signal or computed was created. During a component's setup it belongs to that instance,
 * under the variable's name: the compiler names it `file:var`, and the part after the colon is
 * what the author wrote.
 */
export function devOwnedNode(kind: 'state' | 'derived', name: string, node: Readable): void {
    const owner = setupOwners[setupOwners.length - 1];
    if (!owner) return;
    const key = name.slice(name.lastIndexOf(':') + 1);
    const rec = recordOf(owner);
    (kind === 'state' ? rec.state : rec.deriveds).set(key, node);
}

function read(node: Readable): unknown {
    try {
        return devSerialise(node.peek());
    } catch (err) {
        // A computed that throws when read: what it threw IS its state, and the inspection goes on.
        return `[threw: ${err instanceof Error ? err.message : String(err)}]`;
    }
}

function readAll(map: Map<string, Readable>, mask = false): Record<string, unknown> {
    const out: Record<string, unknown> = Object.create(null);
    for (const [k, v] of map) out[k] = mask || sensitive(k) ? '***' : read(v);
    return out;
}

function fileOf(el: Element): string | undefined {
    const ctor = dataProperty(Object.getPrototypeOf(el), 'constructor');
    const file = typeof ctor === 'function' ? dataProperty(ctor, 'file') : undefined;
    return typeof file === 'string' ? file : undefined;
}

export interface DevtoolsTreeNode { id: number; tag: string; file?: string; children: DevtoolsTreeNode[] }

function treeUnder(root: ParentNode): DevtoolsTreeNode[] {
    const out: DevtoolsTreeNode[] = [];
    for (const child of Array.from(root.children)) {
        const nested = treeUnder(child);
        const shadow = (child as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
        if (shadow) nested.push(...treeUnder(shadow));
        const id = instanceIds.get(child);
        if (id === undefined) { out.push(...nested); continue; }
        const node: DevtoolsTreeNode = { id, tag: child.localName, children: nested };
        const file = fileOf(child);
        if (file) node.file = file;
        out.push(node);
    }
    return out;
}

export interface DevtoolsInspection {
    id: number; tag: string; file?: string;
    props: Record<string, unknown>; state: Record<string, unknown>; deriveds: Record<string, unknown>;
}

function resolveTarget(target: number | Element | string): Element | null {
    if (typeof target === 'number') return instancesById.get(target)?.deref() ?? null;
    if (typeof target === 'string') {
        try { return document.querySelector(target); } catch { return null; }
    }
    return target ?? null;
}

function maskValues(el: Element): boolean {
    return sensitive(el.localName) || el.getAttribute('type') === 'password';
}

/** The live tree polls props, never setup state, computed values or geometry. */
function props(target: number | Element | string): Record<string, unknown> | null {
    const el = resolveTarget(target);
    if (!el || !instanceIds.has(el)) return null;
    const rec = instanceRecords.get(el);
    return rec ? readAll(rec.props, maskValues(el)) : {};
}

function inspect(target: number | Element | string): DevtoolsInspection | null {
    const el = resolveTarget(target);
    if (!el) return null;
    const id = instanceIds.get(el);
    if (id === undefined) return null;
    const rec = instanceRecords.get(el);
    const mask = maskValues(el);
    const out: DevtoolsInspection = {
        id, tag: el.localName,
        props: rec ? readAll(rec.props, mask) : {},
        state: rec ? readAll(rec.state, mask) : {},
        deriveds: rec ? readAll(rec.deriveds, mask) : {},
    };
    const file = fileOf(el);
    if (file) out.file = file;
    return out;
}

// ─── Errors ───────────────────────────────────────────────────────

export type DevtoolsErrorSource = 'setup' | 'render' | 'handler' | 'effect' | 'global';
export interface DevtoolsError {
    time: number; tag?: string; file?: string; source: DevtoolsErrorSource; message: string; stack?: string;
}

const MAX_ERRORS = 50;
const errorLog: DevtoolsError[] = [];
/** An error reported on two paths — a boundary and then the global handler — is listed once. */
const seenErrors = new WeakSet<object>();

/** An error the runtime saw: thrown in a setup, a render, a handler, an effect, or unhandled. */
export function devRecordError(error: unknown, source: DevtoolsErrorSource, tag?: string, file?: string): void {
    if (error !== null && typeof error === 'object') {
        if (seenErrors.has(error)) return;
        seenErrors.add(error);
    }
    const entry: DevtoolsError = {
        time: Date.now(), source,
        message: error instanceof Error ? error.message : String(error),
    };
    if (tag) entry.tag = tag;
    if (file) entry.file = file;
    if (error instanceof Error && error.stack) entry.stack = error.stack;
    if (errorLog.length >= MAX_ERRORS) errorLog.shift();
    errorLog.push(entry);
}

// ─── Route ────────────────────────────────────────────────────────

export interface DevtoolsRoute { path: string; params: Record<string, string>; query: Record<string, string>; matched: string | null }
export interface DevtoolsNavigation { time: number; from: string; to: string; matched: string | null; error: string | null }

function maskUrl(path: string): string {
    return path.replace(/([?&#])([^?&#=]+)=([^&#]*)/g, (pair, delimiter, key) => {
        const name = new URLSearchParams(key + '=').keys().next().value;
        return name && sensitive(name) ? delimiter + key + '=***' : pair;
    });
}

const MAX_NAVIGATIONS = 20;
const navigationLog: DevtoolsNavigation[] = [];
let routeSource: (() => DevtoolsRoute | null) | null = null;

/** The router says where to read the current route from. One router at a time: the last one wins. */
export function setDevtoolsRouteSource(source: () => DevtoolsRoute | null): void {
    routeSource = source;
}

/** The router records a navigation that finished — matched, refused, or not found. */
export function recordDevtoolsNavigation(entry: Omit<DevtoolsNavigation, 'time'>): void {
    if (!DEV) return;
    if (navigationLog.length >= MAX_NAVIGATIONS) navigationLog.shift();
    navigationLog.push({ time: Date.now(), ...entry, from: maskUrl(entry.from), to: maskUrl(entry.to) });
}

// ─── Map ──────────────────────────────────────────────────────────

/** A route parameter and its type: `number`, `uuid`, `string`, or the constraint's own pattern. */
export interface DevtoolsMapParam { name: string; type: string }

/**
 * A route as `map()` describes it. `access` is there when the route, or a route it renders inside,
 * declares a guard: whether the current user would be let in. A route without it is open.
 */
export interface DevtoolsMapRoute {
    path: string;
    params?: DevtoolsMapParam[];
    title?: string;
    guard?: string;
    access?: boolean;
    redirect?: string;
}

let mapSource: (() => DevtoolsMapRoute[]) | null = null;

/** The router says where to read the route graph from; null removes it. One router at a time. */
export function setDevtoolsMapSource(source: (() => DevtoolsMapRoute[]) | null): void {
    mapSource = source;
}

// ─── The global ───────────────────────────────────────────────────

/** The current route for the page card: its path, the pattern it matched, and its params when it has some. */
function cardRoute(): PageCard['route'] | null {
    const r = routeSource?.();
    if (!r) return null;
    return Object.keys(r.params).length ? { path: r.path, matched: r.matched, params: r.params } : { path: r.path, matched: r.matched };
}

let loaderSource: DevtoolsLoaderSource | null = null;

/** The router says where to read its route loaders from, for `sources()` (#298); null removes it. */
export function setDevtoolsLoaderSource(source: DevtoolsLoaderSource | null): void {
    loaderSource = source;
}

function card(): PageCard {
    return pageCard(cardRoute(), errorLog.map((e) => e.message));
}

function routeOutline(options?: OutlineOptions): string {
    if (typeof document === 'undefined') return '';
    // And what the route opened over the page, mounted outside it (#273): a popover, a listbox.
    const route = routeRoot();
    return [route, ...overlaysOutside(route)].map((el) => outlineOf(el, options)).filter(Boolean).join('\n');
}

/**
 * `delta()`, `actions()`, `run()`, `sources()` and `forms()` (#298), over the card and the outline above.
 * Pure: only `devtoolsApi` reads it, which a production build drops with the global, so the bundler
 * drops this too.
 */
const members = /*#__PURE__*/ createDevtoolsMembers({
    card,
    outline: () => routeOutline(),
    routePath: () => routeSource?.()?.path ?? null,
    loaders: () => loaderSource?.() ?? [],
});

/** The object installed as `window.__PDX_DEVTOOLS__` in development. */
export const devtoolsApi = {
    /**
     * The API's version: what an agent checks before it relies on a shape. 2 adds `page()` and
     * `outline()` (#271), `shell()` and `map()` (#272), and `delta()`, `actions()`, `run()`,
     * `sources()` and `forms()` (#298); every member of 1 is unchanged.
     */
    v: 2 as const,
    /**
     * The page card: the route, the title, the lists shown with their counts, the forms with their
     * required and invalid fields, live messages, errors, the actions available now and the routes
     * the page links to. A couple of hundred tokens, read from the routed element. It is the card
     * `delta()` compares against next.
     */
    page: (): PageCard => members.noteCard(card()),
    /**
     * The outline of the routed content — the router's boundary, not the shell around it: the
     * accessibility tree with data repetition summarised above `maxItems` and a selector on every
     * actionable node. Called without options, it is the outline `delta()` compares against next.
     */
    outline: (options?: OutlineOptions): string => (options ? routeOutline(options) : members.noteOutline(routeOutline())),
    /**
     * What changed since the last `page()`, `outline()` or `delta()`: the card's changed keys (a key
     * gone is `null`) and the outline's lines added, removed and changed. The full card and outline,
     * with `full: true`, when there is nothing to compare with, and with `route: true` after a
     * navigation.
     */
    delta: members.delta,
    /**
     * The `@action`s of the components in the route: `{ component, name, enabled, pending, error,
     * schema }`, `component` the component's selector and `schema` its parameter's JSON schema.
     */
    actions: members.actions,
    /**
     * Run an action as its control would: `{ state, data, error }` once the call settles. A disabled
     * action is not called (`error: 'ActionDisabledError'`); an unknown component or name rejects.
     */
    run: members.run,
    /**
     * The async sources of the components in the route and the route's loaders: `{ component, name,
     * key, state, pending, stale, error }`, plus `size` when the data is an array. Never the data.
     */
    sources: members.sources,
    /**
     * The forms of the components in the route: `{ component, name, valid, dirty, submitting,
     * fields }`, each field `{ name, value, required, error, touched, dirty }`; a password is `'***'`.
     */
    forms: members.forms,
    /**
     * The outline of everything outside the route — the navigation, the top bar — with the same
     * rules and selectors: what every page shares, read once per session (#272). An open overlay is
     * the outline's, not the shell's. Empty when no router marks a route, since there is then no
     * boundary to draw.
     */
    shell: (options?: OutlineOptions): string => {
        const route = typeof document === 'undefined' ? null : document.querySelector('[data-pdx-route]');
        return route ? outlineOf(document.body, options, [route, ...overlaysOutside(route)]) : '';
    },
    /**
     * The route graph (#272): each route's pattern, its params and their types, its title, its
     * guard, and whether the current user can enter it. Empty with no router.
     */
    map: (): DevtoolsMapRoute[] => (mapSource ? devSerialise(mapSource()) as DevtoolsMapRoute[] : []),
    /** PDX components on the page, nested as they are: `[{ id, tag, file, children }]`. */
    tree: (): DevtoolsTreeNode[] => (typeof document === 'undefined' ? [] : treeUnder(document.body)),
    props,
    /** One instance — by id, element or CSS selector — with its props, state and deriveds. */
    inspect,
    /** Explicit capture only. Polling the tree never measures the layout. */
    details(target: number | Element | string) {
        const el = resolveTarget(target);
        if (!el) return null;
        const info = inspect(el);
        if (!info) return null;
        const { x, y, width, height } = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const rec = instanceRecords.get(el);
        const graph = rec ? [...rec.state, ...rec.deriveds].map(([name, node]) => ({
            name, deps: __pdx_debug.deps(node), subscribers: __pdx_debug.subscribers(node),
        })) : [];
        return {
            ...info,
            layout: { x, y, width, height, direction: style.direction, display: style.display,
                boxSizing: style.boxSizing, position: style.position, writingMode: style.writingMode,
                margin: style.margin, border: style.borderWidth, padding: style.padding,
                clientWidth: el.clientWidth, clientHeight: el.clientHeight,
                overflowStyleX: style.overflowX, overflowStyleY: style.overflowY,
                overflowX: Math.max(0, el.scrollWidth - el.clientWidth), overflowY: Math.max(0, el.scrollHeight - el.clientHeight) },
            graph,
            members: devOwnedEntries(el).map(({ kind, name }) => ({ kind, name })),
        };
    },
    /** The last 50 errors the runtime saw. */
    errors: (): DevtoolsError[] => errorLog.map((e) => ({ ...e })),
    /** The current route, or null with no router. */
    route: (): DevtoolsRoute | null => (routeSource ? devSerialise(routeSource()) as DevtoolsRoute | null : null),
    /** The last 20 navigations. */
    navigations: (): DevtoolsNavigation[] => navigationLog.map((n) => ({ ...n })),
    /** The global stores and their state (filled at telemetry level 2, which the devtools set). */
    stores: (): unknown[] => devSerialise(__pdx_debug.stores()) as unknown[],
    /** Listen to runtime events; returns the disconnect. Several listeners may be connected. */
    connect: connectDevTools,
    /** The inspector, for a person in the console. */
    debug: __pdx_debug,
};

// DEV only: in production the global must not be part of the app's attack or fingerprint surface.
if (DEV && typeof window !== 'undefined') {
    (window as Window & { __PDX_DEVTOOLS__?: unknown }).__PDX_DEVTOOLS__ = devtoolsApi;
    // What nothing in the runtime caught: an uncaught exception, a rejected promise nobody awaited.
    // An error the runtime already listed — a render error rethrown to the browser — is not listed twice.
    window.addEventListener('error', (e: ErrorEvent) => devRecordError(e.error ?? e.message, 'global'));
    window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => devRecordError(e.reason, 'global'));
}
