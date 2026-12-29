// Toast service — the global queue `<pdx-toast>` draws, and the programmatic API that adds to it.
// Usage: import { toast } from '@pdxui/ui/toast';
// Its own module since pdx-toast moved to .pdx (#1210): a component's script holds no module state,
// and the entry re-exports both from here (#1352).

import { createToastQueue } from '@pdxui/core';
import type { ToastData, ToastQueue, ToastQueueOptions } from '@pdxui/core';

let _globalQueue: ToastQueue | null = null;

export function getToastQueue(): ToastQueue {
    if (!_globalQueue) _globalQueue = createToastQueue();
    return _globalQueue;
}

/** The global queue's limits and opt-in notification callbacks, owned by the app. */
export type ToastConfig = Pick<ToastQueueOptions, 'maxVisible' | 'defaultDuration' | 'onAdd' | 'onDismiss'>;

/**
 * Configure the global toast queue. Call it once, at startup, before the first toast: the queue is
 * created by the first toast or the first `<pdx-toast>`, and options given after that would apply to
 * nothing, so a late call throws instead of being ignored (#1703). Where the stack sits and which way
 * a toast swipes away are the `<pdx-toast>` element's (`position`, `swipe-direction`).
 */
export function configureToasts(config: ToastConfig): void {
    if (_globalQueue) {
        throw new Error('[pdx-toast] configureToasts() must run before the first toast or <pdx-toast> is created.');
    }
    _globalQueue = createToastQueue(config);
}

/** Global toast API. */
export const toast = {
    success: (msg: string, opts?: Partial<ToastData>) => getToastQueue().success(msg, opts),
    error: (msg: string, opts?: Partial<ToastData>) => getToastQueue().error(msg, opts),
    warning: (msg: string, opts?: Partial<ToastData>) => getToastQueue().warning(msg, opts),
    info: (msg: string, opts?: Partial<ToastData>) => getToastQueue().info(msg, opts),
    promise: <T>(p: Promise<T>, msgs: { loading: string; success: string | ((data: T) => string); error: string | ((err: unknown) => string) }, opts?: Partial<ToastData>): Promise<T> =>
        getToastQueue().promise(p, msgs, opts),
    dismiss: (id: string) => getToastQueue().dismiss(id),
    clear: () => getToastQueue().clear(),
    /** Add with full options. */
    add: (data: ToastData) => getToastQueue().add(data),
};
