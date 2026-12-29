/** A small, explicitly saved JSON document shared by cooperating tabs of this origin. */
export interface LocalRecord<T> {
    /** Read the latest version. A missing record has a null value. */
    load(): { ok: true; value: T | null } | LocalRecordFailure;
    /** Save only if the stored version still matches the last successful load or write. */
    save(value: T): Promise<{ ok: true } | LocalRecordFailure>;
    /** Forget the saved document under the same version check. */
    remove(): Promise<{ ok: true } | LocalRecordFailure>;
}

/** Another writer committed, the document failed validation, or the browser denied storage or locking. */
export interface LocalRecordFailure {
    ok: false;
    reason: 'conflict' | 'invalid' | 'unavailable';
}

/**
 * Open a versioned localStorage record. Call load before editing. A stale writer
 * gets a conflict and can keep its draft until the user chooses to reload.
 * Writes require Web Locks, and all writers must use this protocol. Use a
 * dedicated key for small, non-sensitive JSON data. No listeners or timers.
 */
export function createLocalRecord<T extends object>(
    key: string, accepts: (value: unknown) => value is T,
): LocalRecord<T> {
    let previous: string | null | undefined;
    const unavailable = { ok: false, reason: 'unavailable' } as const;
    const invalid = { ok: false, reason: 'invalid' } as const;
    const conflict = { ok: false, reason: 'conflict' } as const;

    function parse(raw: string): T | undefined {
        const record: unknown = JSON.parse(raw);
        if (!record || typeof record !== 'object' ||
            !('revision' in record) || typeof record.revision !== 'string' || !record.revision ||
            !('value' in record) || !accepts(record.value)) return;
        return record.value;
    }

    function load(): ReturnType<LocalRecord<T>['load']> {
        previous = undefined;
        if (typeof window === 'undefined') return unavailable;
        let raw: string | null;
        try {
            raw = window.localStorage.getItem(key);
        } catch {
            return unavailable;
        }
        try {
            const value = raw === null ? null : parse(raw);
            if (value === undefined) return invalid;
            previous = raw;
            return { ok: true, value };
        } catch {
            return invalid;
        }
    }

    async function commit(operation: { value: T } | null): Promise<{ ok: true } | LocalRecordFailure> {
        const expected = previous;
        if (typeof window === 'undefined') return unavailable;
        if (expected === undefined) return invalid;
        let next: string | null = null;
        if (operation) {
            if (typeof crypto === 'undefined' || !crypto.randomUUID) return unavailable;
            const { value } = operation;
            try {
                next = JSON.stringify({ revision: crypto.randomUUID(), value });
                if (!parse(next)) return invalid;
            } catch {
                return invalid;
            }
        }
        try {
            return await window.navigator.locks.request('pdx-record:' + key, () => {
                const store = window.localStorage;
                if (previous !== expected || store.getItem(key) !== expected) return conflict;
                if (next === null) store.removeItem(key);
                else store.setItem(key, next);
                previous = next;
                return { ok: true } as const;
            });
        } catch {
            return unavailable;
        }
    }

    return { load, save: value => commit({ value }), remove: () => commit(null) };
}
