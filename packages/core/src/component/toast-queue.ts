// Toast Queue — signal-based notification queue with auto-dismiss.
// Pure queue primitive — no rendering. Consumed by <pdx-toast-container> in Tier 1.
// Used by: all user feedback flows (save, error, info, warning).

import { signal, computed, batch } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────

export type ToastType = 'info' | 'success' | 'warning' | 'error';
export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface ToastData {
    /** Unique ID (auto-generated if omitted). */
    id?: string;
    /** Toast title (bold, optional). */
    title?: string;
    /** Toast message / description. */
    message: string;
    /** Toast type. Default: 'info'. */
    type?: ToastType;
    /** Visual variant: filled (default), bordered (subtle border+bg), minimal (text only). */
    variant?: 'filled' | 'bordered' | 'minimal';
    /** Custom icon name (overrides type-based icon). null = no icon. */
    icon?: string | null;
    /** Size: compact, default, large. */
    size?: 'compact' | 'default' | 'large';
    /** Auto-dismiss duration in ms. 0 = persistent. Default: from queue options. */
    duration?: number;
    /** Whether the user can dismiss this toast. Default: true. */
    dismissible?: boolean;
    /** Optional action button. */
    action?: { label: string; onClick: () => void };
    /** Arbitrary metadata for custom rendering. */
    meta?: Record<string, unknown>;
}

export interface Toast extends Required<Pick<ToastData, 'id' | 'message' | 'type' | 'dismissible'>> {
    title?: string;
    variant: 'filled' | 'bordered' | 'minimal';
    icon?: string | null;
    size: 'compact' | 'default' | 'large';
    duration: number;
    action?: { label: string; onClick: () => void };
    meta?: Record<string, unknown>;
    /** Timestamp when this toast was added. */
    createdAt: number;
}

export interface ToastQueueOptions {
    /** Screen position for the toast stack. Default: 'top-right'. */
    position?: ToastPosition;
    /** Max visible toasts; the ones past it wait, in order, and are shown as places free up. Default: 5. */
    maxVisible?: number;
    /** Default auto-dismiss duration in ms. Default: 4000. */
    defaultDuration?: number;
    /** Called when a toast is added. */
    onAdd?: (toast: Toast) => void;
    /** Called when a toast is dismissed. */
    onDismiss?: (toast: Toast) => void;
}

export interface ToastQueue {
    /** All visible toasts (reactive, newest last). */
    items: ReadonlySignal<Toast[]>;
    /** Number of visible toasts (reactive). */
    count: ReadonlySignal<number>;
    /** Number of toasts waiting for a place past `maxVisible` (reactive). */
    waiting: ReadonlySignal<number>;
    /** Queue position setting. */
    position: ToastPosition;
    /** Add a toast. Reusing an explicit ID replaces that notification in place. */
    add(data: ToastData): string;
    /** Convenience: add with type preset. */
    success(message: string, opts?: Partial<ToastData>): string;
    info(message: string, opts?: Partial<ToastData>): string;
    warning(message: string, opts?: Partial<ToastData>): string;
    error(message: string, opts?: Partial<ToastData>): string;
    /** Dismiss a specific toast by ID. */
    dismiss(id: string): void;
    /** Dismiss all toasts. */
    clear(): void;
    /** Update a toast's message/type in place. */
    update(id: string, data: Partial<Pick<ToastData, 'message' | 'type' | 'duration'>>): void;
    /** Promise-based toast: loading → success/error. */
    promise<T>(p: Promise<T>, messages: { loading: string; success: string | ((data: T) => string); error: string | ((err: unknown) => string) }, opts?: Partial<ToastData>): Promise<T>;
    /** Pause auto-dismiss (e.g., on hover). */
    pause(id: string): void;
    /** Resume auto-dismiss. */
    resume(id: string, remainingMs?: number): void;
}

// ─── Implementation ───────────────────────────────────────────

let _nextId = 1;

/**
 * The state behind a toast stack: a capped list, per-toast auto-dismiss timers, and pause/resume.
 *
 * `maxVisible` (5) is a cap, not a limit on what you may push — the overflow waits its turn, because
 * twenty stacked toasts communicate less than five. A waiting toast is not shown and its timer does
 * not run: it starts when the toast takes a place, so a message is never timed out unread (#1703;
 * the oldest one used to be dropped instead).
 *
 * `pause`/`resume` exist for hover: a message that disappears while it is being read is a message
 * that was not delivered. A component using this should pause on pointer-enter and on focus.
 */
export function createToastQueue(options?: ToastQueueOptions): ToastQueue {
    const maxVisible = options?.maxVisible ?? 5;
    const defaultDuration = options?.defaultDuration ?? 4000;
    const position = options?.position ?? 'top-right';

    const _items = signal<Toast[]>([]);
    const _waiting = signal<Toast[]>([]);
    const _count = computed(() => _items().length);
    const _waitingCount = computed(() => _waiting().length);
    interface Entry {
        toast: Toast;
        remaining: number;
        started: number;
        paused: boolean;
        timer?: ReturnType<typeof setTimeout>;
    }
    const entries = new Map<string, Entry>();

    function start(entry: Entry, ms: number): void {
        clearTimeout(entry.timer);
        entry.remaining = ms;
        entry.started = Date.now();
        entry.timer = !entry.paused && entry.toast.duration > 0
            ? setTimeout(() => dismiss(entry.toast.id), ms) : undefined;
    }

    function add(data: ToastData): string {
        return enqueue(data).toast.id;
    }

    function enqueue(data: ToastData): Entry {
        let id = data.id;
        if (id === undefined) {
            do { id = `toast-${_nextId++}`; } while (entries.has(id));
        }
        const duration = data.duration ?? defaultDuration;
        const toast: Toast = {
            ...data, id, duration,
            type: data.type ?? 'info',
            variant: data.variant ?? 'filled',
            size: data.size ?? 'default',
            dismissible: data.dismissible ?? true,
            createdAt: Date.now(),
        };
        const old = entries.get(id);
        const entry: Entry = { toast, remaining: duration, started: 0, paused: old?.paused ?? false };
        entries.set(id, entry);
        if (old) {
            clearTimeout(old.timer);
            const list = _items.peek().includes(old.toast) ? _items : _waiting;
            if (list === _items) start(entry, duration);
            list.set(list.peek().map(item => item === old.toast ? toast : item));
        } else if (_items.peek().length < maxVisible) {
            start(entry, duration);
            _items.set([..._items.peek(), toast]);
        } else {
            _waiting.set([..._waiting.peek(), toast]);
        }
        options?.onAdd?.(toast);
        return entry;
    }

    function dismiss(id: string): void {
        const entry = entries.get(id);
        if (!entry) return;
        entries.delete(id);
        clearTimeout(entry.timer);
        const current = _items.peek();
        const waiting = _waiting.peek();
        if (current.includes(entry.toast)) {
            const next = current.filter(item => item !== entry.toast);
            if (waiting.length) {
                const first = waiting[0];
                start(entries.get(first.id)!, first.duration);
                next.push(first);
            }
            batch(() => {
                if (waiting.length) _waiting.set(waiting.slice(1));
                _items.set(next);
            });
        } else {
            _waiting.set(waiting.filter(item => item !== entry.toast));
        }
        options?.onDismiss?.(entry.toast);
    }

    function clear(): void {
        for (const entry of entries.values()) clearTimeout(entry.timer);
        entries.clear();
        const all = [..._items.peek(), ..._waiting.peek()];
        batch(() => {
            _items.set([]);
            _waiting.set([]);
        });
        for (const t of all) options?.onDismiss?.(t);
    }

    function update(id: string, data: Partial<Pick<ToastData, 'message' | 'type' | 'duration'>>): void {
        const entry = entries.get(id);
        if (!entry) return;
        const before = entry.toast;
        const list = _items.peek().includes(before) ? _items : _waiting;
        entry.toast = { ...before, ...data, id };
        if (list === _items && data.duration !== undefined) start(entry, data.duration);
        list.set(list.peek().map(item => item === before ? entry.toast : item));
    }

    function withType(type: ToastType) {
        return (message: string, opts?: Partial<ToastData>) => add({ ...opts, message, type });
    }

    /** Promise-based toast: shows loading → success/error automatically. */
    function promise<T>(
        p: Promise<T>,
        messages: { loading: string; success: string | ((data: T) => string); error: string | ((err: unknown) => string) },
        opts?: Partial<ToastData>,
    ): Promise<T> {
        // onAdd and either formatter can synchronously replace this ID.
        const owner = enqueue({ ...opts, message: messages.loading, type: 'info', duration: 0 });
        const id = owner.toast.id;
        return p.then(
            (data) => {
                if (entries.get(id) !== owner) return data;
                const msg = typeof messages.success === 'function' ? messages.success(data) : messages.success;
                if (entries.get(id) === owner) update(id, { message: msg, type: 'success', duration: opts?.duration ?? defaultDuration });
                return data;
            },
            (err) => {
                if (entries.get(id) !== owner) throw err;
                const msg = typeof messages.error === 'function' ? messages.error(err) : messages.error;
                if (entries.get(id) === owner) update(id, { message: msg, type: 'error', duration: opts?.duration ?? defaultDuration });
                throw err;
            },
        );
    }

    /** Pause auto-dismiss timer for a toast (e.g., on hover). */
    function pause(id: string): void {
        const entry = entries.get(id);
        if (!entry || entry.paused || !_items.peek().includes(entry.toast)) return;
        entry.paused = true;
        clearTimeout(entry.timer);
        entry.remaining = Math.max(0, entry.remaining - (Date.now() - entry.started));
    }

    function resume(id: string, remainingMs?: number): void {
        const entry = entries.get(id);
        if (!entry || (!entry.paused && remainingMs === undefined) || !_items.peek().includes(entry.toast)) return;
        entry.paused = false;
        start(entry, remainingMs ?? entry.remaining);
    }

    return {
        items: _items as ReadonlySignal<Toast[]>,
        count: _count,
        waiting: _waitingCount,
        position,
        add,
        success: withType('success'),
        info: withType('info'),
        warning: withType('warning'),
        error: withType('error'),
        promise,
        pause,
        resume,
        dismiss,
        clear,
        update,
    };
}
