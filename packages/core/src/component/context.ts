// Hierarchical provide/inject — DOM-tree scoped via W3C Context Protocol.
// Providers register on their host element, consumers dispatch context-request
// that bubbles up the DOM. Nearest ancestor provider wins (scoped override).
// Falls back to global registry for app-wide singletons (theme, auth, router).
//
// A value is keyed by a token, `context<T>(name)` (#495): the token IS the key, compared by identity
// here and by the context protocol, and it carries the value's type. Two calls with one name are two
// tokens. The runtime API is `provide(token, value, host)` and `inject(token, host, fallback?)`.
//
// Reference: https://github.com/webcomponents-cg/community-protocols/blob/main/proposals/context.md

import type { Signal } from '../utils/types';
import { effect, untracked } from '../reactivity/signal';

/**
 * A context token: the key a value of type `T` is provided and injected by. `T` is in the type only;
 * at runtime it is a frozen `{ name }`, compared by identity.
 */
export interface Context<T> {
    readonly name: string;
    /** The value's type, for TypeScript only: never set. */
    readonly __value?: T;
}

/** The value type of a token: `ContextValue<typeof CurrentUser>` is `User`. */
export type ContextValue<C> = C extends Context<infer T> ? T : never;

/**
 * A context token named `name`, for a value of type `T`. Declare it once, in a module, and import it
 * where the value is provided and where it is injected: `export const CurrentUser = context<User>('current-user');`.
 */
export function context<T>(name: string): Context<T> {
    return Object.freeze({ name }) as Context<T>;
}

// ─── Global Registry (fallback for app-wide providers) ──────────

interface Provider {
    value: unknown;
    // Allocated only for protocol consumers that subscribe to a signal.
    subscriptions?: Set<() => void>;
    destroy?: () => void;
}

function withdraw(entry?: Provider): void {
    entry?.subscriptions?.forEach(stop => stop());
}

const globalRegistry = new Map<Context<unknown>, Provider>();

// ─── Element-Scoped Providers ───────────────────────────────────

/** Map of element → map of key → value. Providers register here. */
const elementProviders = new WeakMap<HTMLElement, Map<Context<unknown>, Provider>>();

/**
 * Provide a value under `token` on an element (DOM-scoped): descendants inject it. Without an
 * element it is provided globally (app-wide). With a host it returns a cleanup function
 * that withdraws the value so descendants can resolve an outer provider again.
 *
 * It answers the Web Components context protocol's `context-request`, from any library: the
 * request's `context` is compared with the token by identity. A request with `subscribe: true` is
 * answered with the current value of a provided signal, and again on each change until it calls
 * the `unsubscribe` it was given, the provider is withdrawn or replaced, or its host is destroyed. A plain value is answered
 * once. A request without `subscribe` gets the value as provided. A
 * provided signal is writable by whoever injects it.
 */
export function provide<T>(token: Context<T>, value: T, host: HTMLElement): () => void;
export function provide<T>(token: Context<T>, value: T, host?: HTMLElement): void;
export function provide<T>(token: Context<T>, value: T, host?: HTMLElement): void | (() => void) {
    // A lookup that missed may find this one: the misses kept for this task are forgotten (#1287).
    misses.clear();
    if (host) {
        let map = elementProviders.get(host);
        if (!map) { map = new Map(); elementProviders.set(host, map); }
        const entry = { value };
        withdraw(map.get(token));
        map.set(token, entry);
        // Listen for context-request from descendants
        _ensureContextListener(host);
        return () => {
            if (map.get(token) !== entry) return;
            map.delete(token);
            withdraw(entry);
        };
    } else {
        withdraw(globalRegistry.get(token));
        globalRegistry.set(token, { value });
        // The global listener answers from this registry, so it is installed with its first value
        // (#1246): before one there is nothing to answer, and an app that provides nothing globally
        // installs no listener.
        installContextProtocol();
    }
}

/**
 * The value the nearest provider above `host` provides under `token`: a PDX provider, then any
 * provider that speaks the context protocol (a Lit one answers a request carrying the same token),
 * then the global one. With no provider it throws, naming the token and the component — unless a
 * `fallback` is passed, `undefined` included, which is returned instead.
 */
export function inject<T, F = never>(token: Context<T>, host?: HTMLElement, ...fallback: [F] | []): T | F {
    const value = _resolve(token, host);
    if (value !== undefined) return value as T;
    if (fallback.length > 0) return fallback[0] as F;
    const above = host ? ` above <${host.localName}>` : '';
    throw new Error(`No provider for context "${token.name}"${above}.`);
}

/** Clear all global providers (for testing). */
export function clearProviders(): void {
    globalRegistry.forEach(withdraw);
    globalRegistry.clear();
}

// ─── Internal: Resolution ───────────────────────────────────────

/** The next ancestor, crossing shadow boundaries through the host. */
function _parentOrHost(el: Element): HTMLElement | null {
    if (el.parentElement) return el.parentElement;
    const root = el.getRootNode();
    return root instanceof ShadowRoot ? (root.host as HTMLElement) : null;
}

/**
 * The lookups that found no provider, element → tokens, kept until the microtask after the first one
 * (#1287). A miss walks every ancestor and sends the protocol's request; `pdx-form-actions` outside a
 * form asked five times at mount, 4 µs per instance. A lookup from the same element under the same
 * parent skips both within one synchronous mount. Moving the consumer invalidates its miss. A `provide` forgets
 * them at once, and the next task looks again: a handler sees a provider attached since. Strong
 * references, held for one microtask: the first miss into an empty map schedules the clear.
 */
const misses = new Map<HTMLElement, Map<Context<unknown>, ParentNode | null>>();

function rememberMiss(from: HTMLElement, key: Context<unknown>): void {
    const tokens = misses.get(from);
    if (tokens) { tokens.set(key, from.parentNode); return; }
    if (misses.size === 0) queueMicrotask(() => misses.clear());
    misses.set(from, new Map([[key, from.parentNode]]));
}

/**
 * Walk up the DOM tree looking for a provider, ask the context protocol from `from`, then fall back
 * to global.
 */
function _resolve(key: Context<unknown>, from?: HTMLElement): unknown {
    if (from && misses.get(from)?.get(key) !== from.parentNode) {
        // 1. PDX providers on the ancestors (DOM-scoped, nearest wins) — shadow-crossing
        let el: HTMLElement | null = _parentOrHost(from);
        while (el) {
            const map = elementProviders.get(el);
            const entry = map?.get(key);
            if (entry) return entry.value;
            el = _parentOrHost(el);
        }
        // 2. A provider of another library, through the protocol: a one-time request (no `subscribe`)
        // carrying the key itself. The global listener answers it too, from the registry below.
        let answer: unknown;
        const request = new Event('context-request', { bubbles: true, composed: true }) as ContextRequestEvent;
        request.context = key;
        request.contextTarget = from;
        request.callback = (value: unknown) => { answer = value; };
        request.subscribe = false;
        from.dispatchEvent(request);
        if (answer !== undefined) return answer;
        rememberMiss(from, key);
    }
    // 3. Global fallback
    return globalRegistry.get(key)?.value;
}

// ─── Internal: Context Protocol Listener ────────────────────────

const _listenersInstalled = new WeakSet<HTMLElement>();

function _ensureContextListener(element: HTMLElement): void {
    if (_listenersInstalled.has(element)) return;
    _listenersInstalled.add(element);

    element.addEventListener('context-request', ((e: Event) => {
        // A provider answers the elements below it, never a request its own host sent: a component
        // that provides a value and reads its parent's under the same token (a nested field group's
        // path) would otherwise read its own. PDX's walk starts at the parent, and Lit's provider
        // ignores its host's requests the same way.
        if (e.composedPath()[0] === element) return;
        const req = e as ContextRequestEvent;
        // The protocol allows any value as a key; PDX's are tokens. A lookup by identity simply does
        // not find a key of another kind.
        const key = req.context as Context<unknown>;
        const map = elementProviders.get(element);
        const entry = map?.get(key);
        if (!entry) return;
        e.stopPropagation();
        _answer(req, entry, element);
    }) as EventListener);
}

/** A provided value that changes: a signal (a callable with `.set`). */
function _isSignal(value: unknown): value is Signal<unknown> {
    return typeof value === 'function' && typeof (value as { set?: unknown }).set === 'function';
}

/**
 * Answer a request the provider holds a value for. A subscription to a signal is an effect that
 * passes each new value to the callback, read untracked so the callback's own reads do not
 * subscribe it; it ends on `unsubscribe`, or when the host component is destroyed.
 */
function _answer(req: ContextRequestEvent, entry: Provider, host?: HTMLElement): void {
    const { value } = entry;
    if (!req.subscribe || !_isSignal(value)) {
        req.callback(value);
        return;
    }
    // Register before the synchronous first answer, which may itself remove the provider.
    // Keep only the callback, never the request event and its target subtree.
    const { callback } = req;
    const stops = entry.subscriptions ??= new Set();
    const hooks = (host as { _destroyCallbacks?: (() => void)[] } | undefined)?._destroyCallbacks;
    if (hooks && !stops.size) hooks.push(entry.destroy = withdraw.bind(null, entry));
    let dispose: (() => void) | undefined;
    function unsubscribe() {
        if (!stops.delete(unsubscribe)) return;
        if (hooks && !stops.size && entry.destroy) {
            const index = hooks.indexOf(entry.destroy);
            if (index >= 0) hooks.splice(index, 1);
            entry.destroy = undefined;
        }
        dispose?.();
    }
    stops.add(unsubscribe);
    try {
        dispose = effect(() => {
            const current = value();
            if (stops.has(unsubscribe)) untracked(() => callback(current, unsubscribe));
        });
    } catch (error) {
        unsubscribe();
        throw error;
    }
    if (!stops.has(unsubscribe)) dispose();
}

// ─── W3C Context Protocol Types ─────────────────────────────────

/** The protocol's request: `context` IS the key, compared by identity. */
interface ContextRequestEvent extends Event {
    context: unknown;
    contextTarget?: Element | null;
    callback: (value: unknown, unsubscribe?: () => void) => void;
    subscribe?: boolean;
}

/**
 * Install global Context Protocol listener (for global providers).
 * Responds to context-request events with values from the global registry. The first global
 * {@link provide} installs it; calling it again does nothing.
 */
export function installContextProtocol(): void {
    if (_globalListenerInstalled || typeof document === 'undefined') return;
    _globalListenerInstalled = true;

    document.addEventListener('context-request', ((e: Event) => {
        const req = e as ContextRequestEvent;
        const entry = globalRegistry.get(req.context as Context<unknown>);
        if (!entry) return;
        e.stopPropagation();
        _answer(req, entry);
    }) as EventListener);
}

let _globalListenerInstalled = false;
