// Deep Reactive Store — Proxy-based state with automatic change tracking.
// Unlike signal (explicit .set()), store allows direct mutation:
//   state.items.push(item)   → triggers reactive update
//   state.filter = 'active'  → triggers reactive update
//
// Each property path gets its own fine-grained signal for targeted updates.

import { _getCurrentEffect, batch, observedSignal, signal } from './signal';
import type { Signal } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────────

/** Weak cache: source object → proxy (avoid creating duplicate proxies). */
const proxyCache = new WeakMap<object, unknown>();

/** Weak cache: source object → property signal map. */
const signalMap = new WeakMap<object, Map<string | symbol, Signal<unknown>>>();

/** Sentinel to detect tracked reads inside effects (iteration tracking). */
const STORE_BRAND = Symbol('pdx-store');

/** Monotonic version counter — avoids Math.random() allocation per mutation. */
let storeVersion = 0;

// ─── Array Method Interception ────────────────────────────────────

/** Array methods that mutate the array — must trigger reactive update. */
const ARRAY_MUTATING = new Set([
    'push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin',
]);

/** Map/Set methods that mutate — must trigger reactive update. */
const MAP_MUTATING = new Set(['set', 'delete', 'clear']);
const SET_MUTATING = new Set(['add', 'delete', 'clear']);

// ─── store() ──────────────────────────────────────────────────────

/**
 * Create a deep reactive proxy around an object.
 * Direct property mutations trigger fine-grained signal updates.
 *
 * @param initial - The initial state object
 * @returns A proxy that looks identical but tracks all reads/writes reactively
 */
export function store<T extends object>(initial: T): T {
    return createProxy(initial) as T;
}

/**
 * Create a SHALLOW reactive proxy — only top-level property changes are tracked.
 * Nested objects are NOT proxied. Ideal for large immutable datasets (DataTable, API responses).
 * Triggers reactivity only on reassignment, NOT on deep mutation.
 *
 * Usage:
 *   const data = store.raw({ items: hugeArray, meta: { total: 1000 } });
 *   data.items = newArray;     // reactive — triggers subscribers
 *   data.items.push(x);       // NOT reactive — no proxy on nested
 *   data.meta = { total: 5 }; // reactive
 *   data.meta.total = 5;      // NOT reactive
 */
/**
 * Create a SHALLOW reactive proxy — only top-level property changes are tracked.
 * Nested objects are NOT proxied. Ideal for large immutable datasets (DataTable, API responses).
 *
 * Usage:
 *   const data = shallowStore({ items: hugeArray, meta: { total: 1000 } });
 *   data.items = newArray;     // reactive
 *   data.items.push(x);       // NOT reactive (no deep proxy)
 */
export function shallowStore<T extends object>(initial: T): T {
    const signals = new Map<string | symbol, Signal<unknown>>();
    const proxy = new Proxy(initial, {
        get(obj, prop, receiver) {
            if (prop === STORE_BRAND) return true;
            const value = Reflect.get(obj, prop, receiver);
            getOrCreateSignal(signals, prop, value);
            return value; // NO recursive proxy
        },
        set(obj, prop, newValue, receiver) {
            const oldValue = Reflect.get(obj, prop, receiver);
            const result = Reflect.set(obj, prop, newValue, receiver);
            if (!Object.is(oldValue, newValue)) bumpSignal(signals, prop, newValue);
            return result;
        },
        deleteProperty(obj, prop) {
            const result = Reflect.deleteProperty(obj, prop);
            bumpSignal(signals, prop, undefined);
            return result;
        },
    });
    return proxy;
}

/** Create a reactive proxy for an object (recursive for nested). */
function createProxy<T extends object>(target: T): T {
    // Return cached proxy if already created
    const cached = proxyCache.get(target);
    if (cached) return cached as T;

    const signals = new Map<string | symbol, Signal<unknown>>();
    signalMap.set(target, signals);
    // Collection keys are independent of property names (including 'size').
    // Sweep inactive keys periodically so a long-lived store does not keep every
    // object ever looked up. Untracked reads are never inserted.
    let keys: Map<unknown, ReturnType<typeof observedSignal<number>>> | undefined;
    let sweepAt = 64;

    const proxy = new Proxy(target, {
        get(obj, prop, receiver) {
            // Brand check
            if (prop === STORE_BRAND) return true;

            // Use obj directly (not receiver) for Map/Set to avoid "incompatible receiver" errors
            const value = (obj instanceof Map || obj instanceof Set)
                ? Reflect.get(obj, prop)
                : Reflect.get(obj, prop, receiver);

            // Intercept mutating array methods — fine-grained index notification
            if (Array.isArray(obj) && typeof prop === 'string' && ARRAY_MUTATING.has(prop)) {
                return (...args: unknown[]) => {
                    const prevLen = obj.length;
                    const result = (value as (...a: unknown[]) => unknown).apply(obj, args);
                    const newLen = obj.length;
                    // Notify length if changed
                    batch(() => {
                        if (prevLen !== newLen) bumpSignal(signals, 'length', newLen);
                        notifyArrayMutation(signals, obj, prop, prevLen, args);
                        bumpSignal(signals, STORE_BRAND, ++storeVersion);
                    });
                    return result === obj ? receiver : result;
                };
            }

            if (typeof prop === 'string' && ((obj instanceof Map && MAP_MUTATING.has(prop))
                || (obj instanceof Set && SET_MUTATING.has(prop)))) {
                return (...args: unknown[]) => {
                    const size = obj.size;
                    const replaces = obj instanceof Map && prop === 'set' && !Object.is(obj.get(args[0]), args[1]);
                    const result = (value as (...a: unknown[]) => unknown).apply(obj, args);
                    if (size !== obj.size || replaces) {
                        batch(() => {
                            if (prop === 'clear') {
                                keys?.forEach(entry => entry.signal.set(++storeVersion));
                                keys?.clear();
                            } else {
                                const entry = keys?.get(args[0]);
                                if (entry?.observed()) entry.signal.set(++storeVersion);
                                else keys?.delete(args[0]);
                            }
                            if (size !== obj.size) bumpSignal(signals, 'size', obj.size);
                            bumpSignal(signals, STORE_BRAND, ++storeVersion);
                        });
                    }
                    return result === obj ? receiver : result;
                };
            }

            // Non-mutating Map/Set methods (get, has, forEach, keys, values,
            // entries, Symbol.iterator…) are native and need `this` bound to the
            // raw target — calling them with the proxy as receiver throws
            // "incompatible receiver". Track iteration via STORE_BRAND so reads
            // re-run after mutations bump the version.
            if ((obj instanceof Map || obj instanceof Set) && typeof value === 'function') {
                if (prop === 'has' || prop === 'get') {
                    return (key: unknown) => {
                        if (!_getCurrentEffect()) return value.call(obj, key);
                        const known = keys?.get(key);
                        const entry = known ?? observedSignal(0);
                        entry.signal();
                        if (!known && entry.observed()) {
                            keys ??= new Map();
                            if (keys.size >= sweepAt) {
                                keys.forEach((v, k) => { if (!v.observed()) keys!.delete(k); });
                                sweepAt = Math.max(64, keys.size * 2);
                            }
                            keys.set(key, entry);
                        }
                        return value.call(obj, key);
                    };
                }
                getOrCreateSignal(signals, STORE_BRAND, storeVersion);
                return (value as (...a: unknown[]) => unknown).bind(obj);
            }

            // Track read — get or create a signal for this property
            getOrCreateSignal(signals, prop, value);

            // Recursively proxy nested objects — but ONLY plain objects/arrays.
            // Native instances (Map/Set/Date/RegExp/Promise/typed arrays) are
            // returned raw: proxying them breaks methods bound to the real receiver.
            if (value !== null && typeof value === 'object' && !isSignal(value) && isProxyableObject(value)) {
                return createProxy(value as object);
            }

            return value;
        },

        set(obj, prop, newValue, receiver) {
            // `arr.length = n` (the clear/truncation idiom): it notifies the truncated indexes
            // and the iteration version — bumping 'length' alone would leave the effects
            // subscribed to specific indexes stale.
            if (Array.isArray(obj) && prop === 'length') {
                const prevLen = obj.length;
                const result = Reflect.set(obj, prop, newValue, receiver);
                const newLen = obj.length;
                if (newLen !== prevLen) batch(() => {
                    // Truncating a sparse array must not walk its (possibly billions of) holes.
                    if (newLen < prevLen) for (const key of signals.keys()) {
                        if (typeof key === 'string' && +key >= newLen && +key < prevLen && String(+key) === key)
                            bumpSignal(signals, key, undefined);
                    }
                    bumpSignal(signals, 'length', newLen);
                    bumpSignal(signals, STORE_BRAND, ++storeVersion);
                });
                return result;
            }

            // Prototype pollution guard: assigning these via Reflect.set(receiver)
            // would mutate the prototype chain. Define an OWN data property instead.
            if (prop === '__proto__' || prop === 'constructor' || prop === 'prototype') {
                const oldValue = (obj as Record<string, unknown>)[prop as string];
                Object.defineProperty(obj, prop, {
                    value: newValue,
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
                if (!Object.is(oldValue, newValue)) bumpSignal(signals, prop, newValue);
                return true;
            }

            // A brand-new key (not present before) changes the key set, so any
            // effect enumerating keys (Object.keys / for…in / ownKeys trap) must
            // re-run. Per-property bumpSignal can't cover that — bump the shared
            // STORE_BRAND signal that ownKeys tracks (mirrors array iteration).
            const isNewKey = !Object.hasOwn(obj, prop);
            const length = Array.isArray(obj) ? obj.length : undefined;

            const oldValue = Reflect.get(obj, prop, receiver);
            const result = Reflect.set(obj, prop, newValue, receiver);

            if (!result) return false;
            if (isNewKey) {
                batch(() => {
                    bumpSignal(signals, prop, newValue);
                    // Setting an array index can grow length without invoking its set trap.
                    if (length !== undefined && Array.isArray(obj) && obj.length !== length) {
                        bumpSignal(signals, 'length', obj.length);
                    }
                    bumpSignal(signals, STORE_BRAND, ++storeVersion);
                });
            } else if (!Object.is(oldValue, newValue)) {
                bumpSignal(signals, prop, newValue);
            }

            return result;
        },

        // Track key enumeration (Object.keys, for…in, spread) via STORE_BRAND so
        // adding/removing a key re-runs effects that read the key set.
        ownKeys(obj) {
            getOrCreateSignal(signals, STORE_BRAND, storeVersion);
            return Reflect.ownKeys(obj);
        },

        deleteProperty(obj, prop) {
            const existed = Object.hasOwn(obj, prop);
            const result = Reflect.deleteProperty(obj, prop);
            if (result && existed) batch(() => {
                bumpSignal(signals, prop, undefined);
                bumpSignal(signals, STORE_BRAND, ++storeVersion);
            });
            return result;
        },
    });

    proxyCache.set(target, proxy);
    return proxy;
}

// ─── Signal Helpers ───────────────────────────────────────────────

/** Get or create a signal for a property, and read it (to track in current effect). */
function getOrCreateSignal(
    signals: Map<string | symbol, Signal<unknown>>,
    prop: string | symbol,
    currentValue: unknown
): Signal<unknown> {
    let sig = signals.get(prop);
    if (!sig) {
        sig = signal(currentValue);
        signals.set(prop, sig);
    }
    // Read the signal to establish dependency tracking
    sig();
    return sig;
}

/**
 * Update a property signal to notify subscribers.
 * Uses setRaw so a function value is stored verbatim — `signal.set` would
 * interpret a function argument as an updater and execute it.
 */
function bumpSignal(
    signals: Map<string | symbol, Signal<unknown>>,
    prop: string | symbol,
    newValue: unknown
): void {
    const sig = signals.get(prop);
    if (sig) {
        sig.setRaw(newValue);
    }
}

/** Notify fine-grained index signals for array mutations. */
function notifyArrayMutation(
    signals: Map<string | symbol, Signal<unknown>>,
    arr: unknown[],
    method: string,
    prevLen: number,
    args: unknown[],
): void {
    switch (method) {
        case 'push':
            // New elements at end: notify indices prevLen..newLen-1
            for (let i = prevLen; i < arr.length; i++) bumpSignal(signals, String(i), arr[i]);
            break;
        case 'pop':
            // Removed last element
            if (prevLen > 0) bumpSignal(signals, String(prevLen - 1), undefined);
            break;
        case 'unshift':
            // All indices shifted — notify all existing
            for (let i = 0; i < arr.length; i++) bumpSignal(signals, String(i), arr[i]);
            break;
        case 'shift':
            // All indices shifted down
            for (let i = 0; i < prevLen; i++) bumpSignal(signals, String(i), arr[i]);
            break;
        case 'splice': {
            // The native call already coerced the argument. Avoid coercing user objects twice.
            const offset = typeof args[0] === 'number' ? Math.trunc(args[0]) || 0 : 0;
            const start = offset < 0 ? Math.max(0, prevLen + offset) : offset;
            const end = Math.max(arr.length, prevLen);
            for (let i = start; i < end; i++) bumpSignal(signals, String(i), arr[i]);
            break;
        }
        case 'sort':
        case 'reverse':
        case 'fill':
        case 'copyWithin':
            // Potentially any index changed — notify all
            for (let i = 0; i < arr.length; i++) bumpSignal(signals, String(i), arr[i]);
            break;
    }
}

/** Check if a value is already a signal (don't proxy signals). */
function isSignal(value: unknown): boolean {
    return typeof value === 'function' && 'set' in (value as object) && 'peek' in (value as object);
}

/**
 * Whether a nested value is safe to wrap in a reactive Proxy.
 *
 * Plain objects, arrays, Map and Set are proxied: the get-trap intercepts their
 * mutating methods, so reactivity works (Map/Set have dedicated interception).
 *
 * Native objects with internal slots (Date, RegExp, Promise, WeakMap/WeakSet,
 * typed arrays) must be returned RAW: their methods need the real receiver
 * (`this`), otherwise calls throw "incompatible receiver" / "this is not a Date".
 */
function isProxyableObject(value: unknown): boolean {
    if (value === null || typeof value !== 'object') return false;
    if (Array.isArray(value)) return true;
    if (value instanceof Map || value instanceof Set) return true;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}
