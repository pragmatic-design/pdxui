// ── An in-memory notifications provider (#1700) ────────────────────
// For tests and demos: the notifications live in an array, pages are slices of it, and `push` plays
// the part of the server sending one.

import type { NotificationItem, NotificationPage, NotificationProvider } from './provider';

export interface MemoryNotificationOptions {
    /** The notifications it starts with, in any order: it lists them newest first. */
    items?: NotificationItem[];
    /** How many a page holds. Default 20. */
    pageSize?: number;
}

/** The in-memory provider, and `push` to make a notification arrive. */
export interface MemoryNotificationProvider extends NotificationProvider {
    /** A notification arrives: added to the list and sent to every subscriber. */
    push(item: NotificationItem): void;
    /** What it holds now, newest first. */
    readonly items: readonly NotificationItem[];
}

const timeOf = (item: NotificationItem): number => new Date(item.time).getTime();

export function createMemoryNotificationProvider(options: MemoryNotificationOptions = {}): MemoryNotificationProvider {
    const pageSize = Math.max(1, options.pageSize ?? 20);
    let items = (options.items ?? []).map((i) => ({ ...i })).sort((a, b) => timeOf(b) - timeOf(a));
    const listeners = new Set<(item: NotificationItem) => void>();

    return {
        get items() { return items; },
        async list(cursor?: string): Promise<NotificationPage> {
            const start = cursor ? Number(cursor) : 0;
            const page = items.slice(start, start + pageSize).map((i) => ({ ...i }));
            const end = start + page.length;
            return { items: page, next: end < items.length ? String(end) : undefined, unread: items.filter((i) => !i.read).length };
        },
        async markRead(ids: string[]): Promise<void> {
            const set = new Set(ids);
            items = items.map((i) => (set.has(i.id) ? { ...i, read: true } : i));
        },
        async markAllRead(): Promise<void> {
            items = items.map((i) => ({ ...i, read: true }));
        },
        async remove(id: string): Promise<void> {
            items = items.filter((i) => i.id !== id);
        },
        subscribe(onItem: (item: NotificationItem) => void): () => void {
            listeners.add(onItem);
            return () => { listeners.delete(onItem); };
        },
        push(item: NotificationItem): void {
            items = [{ ...item }, ...items.filter((i) => i.id !== item.id)];
            for (const fn of [...listeners]) fn({ ...item });
        },
    };
}
