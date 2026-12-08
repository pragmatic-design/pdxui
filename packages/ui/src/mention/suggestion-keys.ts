// What a suggestion list does with a key, and which suggestions a query keeps: the logic of the list
// pdx-mention and pdx-rich-text share (#1699), apart from its DOM (suggestion-list.ts). No imports, so
// the editor holds it without loading the list before a trigger is typed.

import type { MentionItem } from './mention-types';

/** What a key does to an open list of `count` suggestions whose active one is `active`. */
export type SuggestionKey = { move: number } | 'pick' | 'close' | null;

/**
 * ↓ and ↑ move the active suggestion, wrapping; Enter and Tab pick it, when there is one; Escape
 * closes the list. Any other key is the field's.
 */
export function suggestionKey(key: string, active: number, count: number): SuggestionKey {
    switch (key) {
        case 'ArrowDown': return { move: count > 0 ? (active + 1) % count : 0 };
        case 'ArrowUp': return { move: count > 0 ? (active - 1 + count) % count : 0 };
        case 'Enter': case 'Tab': return count > 0 ? 'pick' : null;
        case 'Escape': return 'close';
        default: return null;
    }
}

/** The suggestions whose label or value holds `query`, case aside, at most `most` of them. */
export function filterSuggestions(all: readonly MentionItem[], query: string, most: number): MentionItem[] {
    const q = query.toLowerCase();
    const found = q ? all.filter(i => i.label.toLowerCase().includes(q) || i.value.toLowerCase().includes(q)) : all;
    return found.slice(0, most);
}
