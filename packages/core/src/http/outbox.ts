import { onDispose, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';
import { dispatchGlobalError } from '../component/global-error';
import { createBaseFetcher } from './client';
import { createOfflineQueue, type OfflineMiddlewareOptions, type OfflineQueueItem } from './offline';
import { OfflineError, type HttpHandler } from './types';

export interface OutboxOptions extends Omit<OfflineMiddlewareOptions, 'signal' | 'onQueued'> {
    /** Replace the default HTTP transport. Reject failed writes and respect the request signal. */
    transport?: HttpHandler;
}

export type WriteReceipt<T> = { queued: true } | { queued: false; data: T };

/** A FIFO for one session. A queued receipt is local acceptance, never server confirmation. */
export interface Outbox {
    readonly pending: ReadonlySignal<readonly OfflineQueueItem[]>;
    send<T = unknown>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<WriteReceipt<T>>;
    /** Restore on startup or resume after an application-specific connectivity check. */
    sync(): Promise<void>;
    /** Abort in-flight work and release the listener. Persisted entries survive disposal. */
    dispose(): void;
}

/**
 * Send edits now or keep them for reconnect. Call sync() to load a persisted
 * queue on startup. Give each account its own dbName. Inside a component
 * disposal is automatic. Outside a scope the caller owns dispose().
 */
export function createOutbox(options: OutboxOptions = {}): Outbox {
    const owner = new AbortController();
    const { signal: lifetime } = owner;
    const transport = options.transport ?? createBaseFetcher({});
    const pending = signal<readonly OfflineQueueItem[]>([]);
    const queue = createOfflineQueue({ ...options, signal: lifetime }, false);
    let version = 0;

    async function refresh() {
        const read = ++version;
        const items = await queue.middleware.pending();
        if (read === version && !lifetime.aborted) pending.set(items);
    }

    // A snapshot read must not turn a confirmed write into an apparent failure.
    function report(error: unknown) {
        if (!lifetime.aborted) dispatchGlobalError(error, { source: 'async' });
    }

    async function sync() {
        await queue.sync(transport);
        await refresh();
    }

    function resume() {
        void sync().catch(report);
    }

    function dispose() {
        if (lifetime.aborted) return;
        owner.abort();
        if (typeof window !== 'undefined') window.removeEventListener('online', resume);
        pending.set([]);
    }

    if (typeof window !== 'undefined') window.addEventListener('online', resume);
    onDispose(dispose);
    return {
        pending, sync, dispose,
        async send<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<WriteReceipt<T>> {
            const request = { method, url, body, signal: lifetime, headers: {}, meta: {} };
            let queued = false;
            try {
                const response = await queue.middleware(request, transport);
                lifetime.throwIfAborted();
                return { queued: false, data: response.data as T };
            } catch (error) {
                if (!(error instanceof OfflineError) || error.request !== request) throw error;
                queued = true;
                return { queued: true };
            } finally {
                // A write can itself have triggered replay, even when it fails.
                if ((queued || pending.peek().length) && !lifetime.aborted) await refresh().catch(report);
            }
        },
    };
}
