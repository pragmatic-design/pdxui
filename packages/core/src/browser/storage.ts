// useStorage — reactive localStorage/sessionStorage with cross-tab sync.

import { signal, effect, onDispose } from '../reactivity/signal';
import type { Signal } from '../utils/types';

const isBrowser = typeof window !== 'undefined';

/**
 * Reactive localStorage signal with automatic persistence and cross-tab sync.
 *
 * @param key - Storage key
 * @param defaultValue - Default value if key doesn't exist
 * @param storage - 'local' (default) or 'session' for sessionStorage
 * @returns Signal that reads/writes to storage
 */
export function useStorage<T>(
    key: string,
    defaultValue: T,
    storage: 'local' | 'session' = 'local'
): Signal<T> {
    // The browser can deny access to the storage property before getItem runs.
    if (!isBrowser) return signal(defaultValue);
    let store: Storage;
    try {
        store = storage === 'session' ? sessionStorage : localStorage;
    } catch {
        return signal(defaultValue);
    }

    if (!store) return signal(defaultValue);

    // Read initial value from storage
    let initial = defaultValue;
    try {
        const raw = store.getItem(key);
        if (raw !== null) initial = JSON.parse(raw) as T;
    } catch {
        // Invalid JSON — use default
    }

    const sig = signal<T>(initial);

    // A cross-tab update is already persisted. Echoing it could overwrite a
    // newer write or recreate a key another tab just removed.
    let remote: { value: T } | undefined;
    effect(() => {
        const value = sig();
        const incoming = remote;
        remote = undefined;
        if (incoming && Object.is(incoming.value, value)) return;
        try {
            store.setItem(key, JSON.stringify(value));
        } catch {
            // Storage full or blocked — ignore
        }
    });

    // Cross-tab sync (localStorage only — sessionStorage is per-tab)
    if (storage === 'local') {
        const sync = (e: StorageEvent) => {
            if ((e.key !== null && e.key !== key) || (e.storageArea && e.storageArea !== store)) return;
            let value: T;
            try {
                // Storage events are queued. Ignore an obsolete change, including
                // a clear() that has already been followed by a new write.
                if (e.storageArea && store.getItem(key) !== e.newValue) return;
                value = e.newValue === null ? defaultValue : JSON.parse(e.newValue) as T;
            } catch {
                // Invalid JSON or storage permission revoked since setup.
                return;
            }
            remote = { value };
            sig.set(value);
        };
        window.addEventListener('storage', sync);
        onDispose(() => window.removeEventListener('storage', sync));
    }

    return sig;
}
