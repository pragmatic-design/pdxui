// useMediaQuery — reactive matchMedia signal.

import { signal, computed, onDispose, unowned } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

interface MediaEntry {
    read: ReadonlySignal<boolean>;
    users: number;
    stop(): void;
}

const queries = new Map<string, MediaEntry>();

// The first consumer can be a short-lived control. It does not own the
// computed shared by other controls or the page's permanent screen preferences.
function acquire(query: string): MediaEntry {
    const current = queries.get(query);
    if (current) return current;
    const media = typeof window !== 'undefined' && window.matchMedia?.(query);
    const value = signal(media ? media.matches : false);
    const update = (event: MediaQueryListEvent) => value.set(event.matches);
    if (media) media.addEventListener('change', update);
    const entry = {
        read: unowned(() => computed(() => value())),
        users: 0,
        stop() {
            if (media) media.removeEventListener('change', update);
            queries.delete(query);
        },
    };
    queries.set(query, entry);
    return entry;
}

/** The fixed screen preferences live for the page, from their first read. */
export function screenQuery(query: string): ReadonlySignal<boolean> {
    const entry = acquire(query);
    entry.users = Infinity;
    return entry.read;
}

/**
 * Create a reactive signal from a CSS media query.
 * Updates automatically when the media query match state changes.
 *
 * Usage:
 *   const isDark = useMediaQuery('(prefers-color-scheme: dark)');
 *   const isWide = useMediaQuery('(min-width: 1200px)');
 */
export function useMediaQuery(query: string): ReadonlySignal<boolean> {
    if (typeof window === 'undefined') return computed(() => false);
    const entry = acquire(query);
    entry.users++;
    onDispose(() => { if (--entry.users === 0) entry.stop(); });
    return entry.read;
}

/** Shared by the renderer and the viewport facade. Acquire it only when needed. */
export function reducedMotion() {
    return screenQuery('(prefers-reduced-motion: reduce)');
}
