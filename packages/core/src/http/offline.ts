// Offline middleware — queues mutations when offline, replays on reconnect.
//
// Security:
//   - Queue size capped to prevent memory exhaustion
//   - Requests are deep-cloned before queueing (no reference leaks)
//   - Headers are preserved as-is for auth token replay
//
// Performance:
//   - GET requests pass through (cache layer handles offline reads)
//   - Queue stored in-memory by default; IndexedDB optional for persistence
//   - Replay is sequential FIFO (preserves causal ordering)

import type { HttpMiddleware, HttpRequest, HttpResponse, HttpHandler } from './types';
import { AbortError, OfflineError } from './types';
import { dispatchGlobalError } from '../component/global-error';

// ─── Types ─────────────────────────────────────────────────────────

export interface OfflineMiddlewareOptions {
    /** End this queue's subscription and cancel replay on logout or disposal. Persisted entries remain in dbName. */
    signal?: AbortSignal;
    /** Report older writes as expired without sending them. No expiry by default. */
    maxAgeMs?: number;
    /** Max queued requests (default: 50). Oldest discarded when exceeded. */
    maxQueueSize?: number;
    /** Persist queue to IndexedDB across page reloads (default: false). */
    persist?: boolean;
    /** IndexedDB database name (default: 'pdx-offline'). */
    dbName?: string;
    /** Called for each replayed request (success or error). */
    onReplay?: (request: HttpRequest, result: HttpResponse | Error) => void;
    /** Called when a request is queued. */
    onQueued?: (request: HttpRequest, queueSize: number) => void;
}

interface QueueEntry {
    request: HttpRequest;
    timestamp: number;
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// ─── offlineMiddleware ─────────────────────────────────────────────

/**
 * Queues mutations made while offline and replays them, in order, on reconnect.
 *
 * Only POST/PUT/PATCH/DELETE are queued: a GET fails fast so the cache can answer it instead of
 * being replayed later against a page that has moved on. Replay is sequential FIFO, because the
 * order of two writes to the same record is the difference between the right value and the wrong
 * one.
 *
 * The queue is capped (50 by default) and drops the OLDEST when full — bounded memory beats a
 * complete history, and a request from an hour ago is the one most likely to conflict. Requests are
 * deep-cloned on the way in, so a caller mutating its own object afterwards cannot change what gets
 * replayed. `persist: true` survives a reload via IndexedDB.
 *
 * Replayed requests carry their ORIGINAL headers, including a bearer token that may have expired by
 * the time they are sent. `onReplay` is where you find out.
 */
export function offlineMiddleware(options: OfflineMiddlewareOptions = {}): HttpMiddleware {
    const maxSize = Math.max(1, Math.trunc(options.maxQueueSize ?? 50) || 1);
    const persist = options.persist ?? false;
    const dbName = options.dbName ?? 'pdx-offline';

    const owner = options.signal;
    const queue: QueueEntry[] = [];
    let pendingWrites: Promise<void> = Promise.resolve();
    let draining: Promise<void> | null = null;
    let listenerAttached = false;

    // Deep-clone a request for safe queueing (no shared references)
    function cloneRequest(req: HttpRequest): HttpRequest {
        return {
            method: req.method,
            url: req.url,
            headers: { ...req.headers },
            body: req.body !== undefined ? structuredClone(req.body) : undefined,
            signal: undefined, // signals can't be cloned — will use fresh controller on replay
            meta: { ...req.meta },
        };
    }

    // Only keep entries in memory if persistence is disabled or unavailable.
    // Append in a single transaction: replacing a snapshot loses other tabs' writes.
    async function enqueue(request: HttpRequest, entry: QueueEntry): Promise<void> {
        if (owner?.aborted) return;
        if (persist && 'indexedDB' in globalThis) {
            let size: number | undefined;
            try {
                size = await append(dbName, entry, maxSize);
            } catch (error) {
                dispatchGlobalError(error, { source: 'async' });
            }
            if (owner?.aborted) return;
            if (size !== undefined) {
                options.onQueued?.(request, size);
                return;
            }
        }
        while (queue.length >= maxSize) queue.shift();
        queue.push(entry);
        options.onQueued?.(request, queue.length);
    }

    async function send(next: HttpHandler, { request, timestamp }: QueueEntry): Promise<HttpResponse | Error> {
        if (options.maxAgeMs !== undefined && Date.now() - timestamp >= options.maxAgeMs) {
            return new Error('Offline request expired');
        }
        try {
            return await next(owner ? { ...request, signal: owner } : request);
        } catch (err) {
            return err instanceof Error ? err : new Error(String(err));
        }
    }

    function report(request: HttpRequest, result: HttpResponse | Error): void {
        if (owner?.aborted) return;
        try {
            options.onReplay?.(request, result);
        } catch (error) {
            dispatchGlobalError(error, { source: 'async' });
        }
    }

    const online = () => typeof navigator === 'undefined' || navigator.onLine;

    async function drainStorage(next: HttpHandler): Promise<void> {
        const db = await openDb(dbName);
        try {
            // Read only once we own the lock. A tab may have drained the whole
            // queue while we waited. Never hold an IDB transaction across fetch.
            const entries = await promisify<(QueueEntry & { id: number })[]>(
                db.transaction('queue').objectStore('queue').getAll(),
            );
            for (const entry of entries) {
                if (owner?.aborted || !online()) break;
                const { id, request } = entry;
                const result = await send(next, entry);
                const tx = db.transaction('queue', 'readwrite');
                tx.objectStore('queue').delete(id);
                await committed(tx);
                report(request, result);
            }
        } finally {
            db.close();
        }
    }

    async function drain(next: HttpHandler): Promise<void> {
        if (persist && 'indexedDB' in globalThis) {
            await pendingWrites;
            try {
                const locks = typeof navigator !== 'undefined' && navigator.locks;
                if (locks) await locks.request('pdx-offline:' + dbName, () => drainStorage(next));
                else await drainStorage(next);
            } catch (error) {
                // Storage may be disabled by browser policy. A best-effort
                // restore must not report a failed online save in that case.
                if (!(error instanceof DOMException && error.name === 'SecurityError')) {
                    dispatchGlobalError(error, { source: 'async' });
                }
            }
        }
        while (queue.length && !owner?.aborted && online()) {
            const entry = queue.shift()!;
            report(entry.request, await send(next, entry));
        }
    }

    function replayQueue(next: HttpHandler): Promise<void> {
        return draining ??= Promise.resolve().then(() => drain(next)).finally(() => { draining = null; });
    }

    // Restore once on startup, then only after an offline write or reconnect.
    let restore = persist;
    return async (request, next) => {
        if (owner?.aborted) throw new AbortError(request.url);
        if (!listenerAttached && typeof window !== 'undefined') {
            listenerAttached = true;
            const resume = () => { restore = false; void replayQueue(next); };
            window.addEventListener('online', resume);
            owner?.addEventListener('abort', () => {
                window.removeEventListener('online', resume);
                queue.length = 0;
            }, { once: true });
        }

        // Even a read on an already-online page must resume a persisted backlog.
        const mutation = MUTATION_METHODS.has(request.method);
        if (online() && (restore || (mutation && queue.length))) {
            restore = false;
            await replayQueue(next);
        } else if (draining && (persist || mutation)) {
            await draining;
        }
        if (owner?.aborted) throw new AbortError(request.url);
        if (!mutation || online()) return next(request);

        const entry = { request: cloneRequest(request), timestamp: Date.now() };
        // Register the write before an online event can race its IDB commit.
        if (persist) {
            restore = true;
            const write = pendingWrites.then(() => enqueue(request, entry));
            pendingWrites = write.catch(error => { dispatchGlobalError(error, { source: 'async' }); });
            await write;
        } else {
            await enqueue(request, entry);
        }
        if (owner?.aborted) throw new AbortError(request.url);
        throw new OfflineError(request);
    };
}

function committed(tx: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
    });
}

async function append(name: string, entry: QueueEntry, maxSize: number): Promise<number> {
    const db = await openDb(name);
    try {
        const tx = db.transaction('queue', 'readwrite');
        const store = tx.objectStore('queue');
        const keys = await promisify(store.getAllKeys());
        const id = Number(keys.at(-1) ?? -1) + 1;
        store.add({ id, ...entry });
        for (let i = 0; i <= keys.length - maxSize; i++) store.delete(keys[i]);
        await committed(tx);
        return Math.min(maxSize, keys.length + 1);
    } finally {
        db.close();
    }
}

// ─── IndexedDB helpers ─────────────────────────────────────────────

function openDb(name: string): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(name, 1);
        req.onupgradeneeded = () => {
            req.result.createObjectStore('queue', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function promisify<T = unknown>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}
