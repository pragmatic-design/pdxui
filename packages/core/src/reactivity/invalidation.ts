// What a cache invalidates, told to whoever listens by tag without holding a cache entry: a
// DataSource that names `tags` (#1957). Its own module so a source does not import the cache, whose
// weight an app that never fetches would pay.

import type { Dispose } from '../utils/types';

/** Matcher for invalidation: exact key, wildcard pattern, tag array, or predicate. */
export type InvalidationMatcher =
    | string                         // exact key or wildcard pattern: '/api/users/*'
    | string[]                       // tag match: invalidate entries with ANY of these tags
    | ((key: string, tags: readonly string[]) => boolean);  // predicate

// Supports: '/api/users/*' matches '/api/users/42', '/api/users/42/roles'
// No regex — simple prefix + suffix matching for performance.
export function matchesWildcard(key: string, pattern: string): boolean {
    const starIdx = pattern.indexOf('*');
    if (starIdx === -1) return key === pattern; // exact match

    const prefix = pattern.slice(0, starIdx);
    const suffix = pattern.slice(starIdx + 1);

    if (!key.startsWith(prefix)) return false;
    if (suffix && !key.endsWith(suffix)) return false;
    return key.length >= prefix.length + suffix.length;
}

export function matchesTags(entryTags: readonly string[], matchTags: string[]): boolean {
    for (let i = 0; i < matchTags.length; i++) {
        if (entryTags.indexOf(matchTags[i]) !== -1) return true;
    }
    return false;
}

/** Whether `matcher` takes in what `key` names, tagged `tags`: the test a cache entry is held to. */
export function invalidationMatches(matcher: InvalidationMatcher, key: string, tags: readonly string[]): boolean {
    if (typeof matcher === 'function') return matcher(key, tags);
    if (Array.isArray(matcher)) return matchesTags(tags, matcher);
    return matchesWildcard(key, matcher);
}

/** `null` is everything: an `invalidateAll()`. */
type InvalidationListener = (matcher: InvalidationMatcher | null) => void;

const listeners = new Set<InvalidationListener>();

/** Called with every invalidation any cache makes, `null` for an `invalidateAll()`. Returns the stop. */
export function onInvalidation(listener: InvalidationListener): Dispose {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** A cache tells the listeners what it invalidated. */
export function notifyInvalidation(matcher: InvalidationMatcher | null): void {
    if (listeners.size === 0) return;
    for (const listener of [...listeners]) listener(matcher);
}
