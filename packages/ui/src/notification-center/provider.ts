// ── The notifications provider (#1700) ─────────────────────────────
// pdx-notification-center talks to a provider, never to a URL: the app hands it an object that lists,
// marks read and, when it can, pushes what arrives. The in-memory one (`memory-provider.ts`) is for
// tests and demos; a backend's adapter maps its own payload onto these shapes.

/** How a notification is tinted: the semantic colours of the design system. */
export type NotificationTone = 'info' | 'success' | 'warning' | 'danger';

/** One notification, as the provider gives it. */
export interface NotificationItem {
    id: string;
    title: string;
    /** A line under the title. */
    body?: string;
    /** When it happened: an ISO string, a timestamp in milliseconds, or a Date. */
    time: string | number | Date;
    read: boolean;
    /** Where a click takes the user. Without it the item only marks itself read. */
    href?: string;
    /** An icon name from the library's set. */
    icon?: string;
    tone?: NotificationTone;
}

/** One page of the list, newest first. */
export interface NotificationPage {
    items: NotificationItem[];
    /** The cursor of the next page; none on the last. */
    next?: string;
    /**
     * How many are unread at the source, across every page. Without it the badge counts the unread
     * among the pages loaded so far.
     */
    unread?: number;
}

/** What pdx-notification-center needs from a backend. */
export interface NotificationProvider {
    /** A page of notifications, newest first: the first without a cursor, then each `next`. */
    list(cursor?: string): Promise<NotificationPage>;
    markRead(ids: string[]): Promise<void>;
    markAllRead(): Promise<void>;
    /** Delete one. Without it the panel offers no remove button. */
    remove?(id: string): Promise<void>;
    /** Call `onItem` for each notification that arrives; returns what stops it. Without it nothing arrives live. */
    subscribe?(onItem: (item: NotificationItem) => void): () => void;
}
