import { signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

/** One ordered stream of full snapshots, shared by live events and HTTP responses. */
export interface RevisionFeed<T> {
    readonly current: ReadonlySignal<{ readonly revision: number; readonly value: T }>;
    /** Returns true only for a newer, safe integer revision. */
    accept(revision: number, value: T): boolean;
    /** Replace the current subscription. Its own disconnect cannot close a subsequent one. */
    connect(subscribe: (accept: RevisionFeed<T>['accept']) => () => void): () => void;
    /** Permanently stop receiving updates. The last confirmed value remains readable. */
    dispose(): void;
}

/**
 * Keep the newest snapshot for one record or ordered topic. Use a separate feed for
 * each independent sequence. The transport owns retries and parsing. Return its
 * cleanup from connect and dispose the feed when its owner leaves.
 */
export function createRevisionFeed<T>(revision: number, value: T): RevisionFeed<T> {
    if (!Number.isSafeInteger(revision) || revision < 0) throw new RangeError('Invalid initial feed revision');
    const current = signal({ revision, value });
    let disposed = false;
    let disconnect: (() => void) | undefined;

    function accept(next: number, data: T): boolean {
        if (disposed || !Number.isSafeInteger(next) || next <= current.peek().revision) return false;
        current.set({ revision: next, value: data });
        return true;
    }

    return {
        current, accept,
        connect(subscribe) {
            if (disposed) return () => {};
            const previous = disconnect;
            let cleanup: (() => void) | undefined;
            function stop() {
                if (disconnect === stop) disconnect = undefined;
                const release = cleanup;
                cleanup = undefined;
                release?.();
            }
            disconnect = stop;
            try {
                previous?.();
                if (disconnect === stop) {
                    cleanup = subscribe((id, data) => disconnect === stop && accept(id, data));
                    // A synchronous first notification may close or replace this subscription.
                    if (disconnect !== stop) stop();
                }
            } catch (error) {
                if (disconnect === stop) disconnect = undefined;
                throw error;
            }
            return stop;
        },
        dispose() {
            disposed = true;
            disconnect?.();
        },
    };
}
