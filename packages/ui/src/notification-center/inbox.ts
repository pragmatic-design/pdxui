// ── The inbox behind pdx-notification-center (#1700) ───────────────
// What the bell and the panel read: the notifications loaded so far, how many are unread, whether a
// page is loading and whether there is another. Every change goes through the provider first and
// then here, so the badge and the list never disagree with what was sent.

import { signal, batch } from '@pdxui/core';
import type { ReadonlySignal } from '@pdxui/core';
import type { NotificationItem, NotificationProvider } from './provider';

export type InboxFilter = 'all' | 'unread';

export interface Inbox {
    /** The notifications loaded, newest first. */
    readonly items: ReadonlySignal<NotificationItem[]>;
    /** How many are unread: the source's count when the provider gives one, else the loaded ones'. */
    readonly unread: ReadonlySignal<number>;
    readonly loading: ReadonlySignal<boolean>;
    /** There is another page to load. */
    readonly hasMore: ReadonlySignal<boolean>;
    readonly filter: ReadonlySignal<InboxFilter>;
    /** The provider can delete a notification. */
    readonly canRemove: ReadonlySignal<boolean>;
    setFilter(f: InboxFilter): void;
    /** Load the next page, if there is one and none is loading. */
    more(): Promise<void>;
    markRead(item: NotificationItem): Promise<void>;
    markAllRead(): Promise<void>;
    remove(item: NotificationItem): Promise<void>;
    /**
     * Read from `provider`: reset, load the first page and listen for arrivals, each passed to
     * `onArrival`. Returns what stops listening; a page that answers after it is dropped.
     */
    connect(provider: NotificationProvider | null, onArrival: (item: NotificationItem) => void): () => void;
}

export function createInbox(): Inbox {
    const items = signal<NotificationItem[]>([]);
    const unread = signal(0);
    const loading = signal(false);
    const next = signal<string | undefined>(undefined);
    const hasMore = signal(false);
    const filter = signal<InboxFilter>('all');
    const canRemove = signal(false);
    let provider: NotificationProvider | null = null;
    /** Bumped by each connect: a page for an earlier provider is not added. */
    let generation = 0;

    async function load(cursor: string | undefined): Promise<void> {
        const from = provider;
        if (!from || loading.peek()) return;
        const mine = generation;
        loading.set(true);
        try {
            const page = await from.list(cursor);
            if (mine !== generation) return;
            batch(() => {
                const known = new Set(items.peek().map((i) => i.id));
                const merged = [...items.peek(), ...page.items.filter((i) => !known.has(i.id))];
                items.set(merged);
                unread.set(page.unread ?? merged.filter((i) => !i.read).length);
                next.set(page.next);
                hasMore.set(page.next !== undefined);
            });
        } finally {
            if (mine === generation) loading.set(false);
        }
    }

    const readCount = (ids: Set<string>) => items.peek().filter((i) => ids.has(i.id) && !i.read).length;

    return {
        items, unread, loading, hasMore, filter, canRemove,
        setFilter: (f) => filter.set(f),
        more: () => (hasMore.peek() ? load(next.peek()) : Promise.resolve()),
        async markRead(item) {
            if (!provider || item.read) return;
            await provider.markRead([item.id]);
            const ids = new Set([item.id]);
            batch(() => {
                unread.set((n) => Math.max(0, n - readCount(ids)));
                items.set((list) => list.map((i) => (ids.has(i.id) ? { ...i, read: true } : i)));
            });
        },
        async markAllRead() {
            if (!provider) return;
            await provider.markAllRead();
            batch(() => {
                unread.set(0);
                items.set((list) => list.map((i) => (i.read ? i : { ...i, read: true })));
            });
        },
        async remove(item) {
            if (!provider?.remove) return;
            await provider.remove(item.id);
            batch(() => {
                if (!item.read) unread.set((n) => Math.max(0, n - readCount(new Set([item.id]))));
                items.set((list) => list.filter((i) => i.id !== item.id));
            });
        },
        connect(given, onArrival) {
            generation++;
            provider = given;
            batch(() => {
                items.set([]);
                unread.set(0);
                next.set(undefined);
                hasMore.set(false);
                loading.set(false);
                canRemove.set(typeof given?.remove === 'function');
            });
            if (!given) return () => {};
            void load(undefined);
            const stop = given.subscribe?.((item) => {
                const had = items.peek().find((i) => i.id === item.id);
                batch(() => {
                    items.set((list) => [item, ...list.filter((i) => i.id !== item.id)]);
                    const delta = (item.read ? 0 : 1) - (had && !had.read ? 1 : 0);
                    if (delta) unread.set((n) => Math.max(0, n + delta));
                });
                onArrival(item);
            });
            return () => { stop?.(); if (provider === given) provider = null; };
        },
    };
}

/** A notification's time as a Date. */
export const timeOf = (item: NotificationItem): Date => new Date(item.time);

/** Midnight of `d`, local time, as a number: the key of its day. */
function dayKey(d: Date): number {
    const m = new Date(d);
    m.setHours(0, 0, 0, 0);
    return m.getTime();
}

export interface DayGroup {
    key: number;
    /** 0 today, 1 yesterday, more for older days. */
    daysAgo: number;
    items: { item: NotificationItem; index: number }[];
}

/** `items`, newest first, in groups by local day; `index` is each one's place in the whole list. */
export function groupByDay(items: NotificationItem[], now: Date = new Date()): DayGroup[] {
    const today = dayKey(now);
    const groups: DayGroup[] = [];
    items.forEach((item, index) => {
        const key = dayKey(timeOf(item));
        let last = groups[groups.length - 1];
        if (!last || last.key !== key) {
            last = { key, daysAgo: Math.round((today - key) / 86_400_000), items: [] };
            groups.push(last);
        }
        last.items.push({ item, index });
    });
    return groups;
}
