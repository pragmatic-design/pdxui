// pdx-nav-menu's `filter` (#1689): which entries a search shows. Pure, so the menu builds from its
// result and a test reads it without a DOM. Matching is the library's shared matcher
// (shared/text-match.ts), case- and accent-insensitive, as pdx-highlight marks it.
//
// The menu imports this module dynamically, the first time its filter is not empty: a menu nobody
// searches does not carry the matcher. So what the menu needs to mark a match comes from here too.

import { textMatches, highlightParts } from '../shared/text-match';
import type { NavMenuItem } from './nav-menu-types';

/** Render the marks only for a menu using the filter. */
export function writeMatches(el: HTMLElement, text: string, query: string): void {
    for (const part of highlightParts(text, query)) {
        if (part.match) {
            const mark = document.createElement('mark');
            mark.textContent = part.text;
            el.appendChild(mark);
        } else {
            el.appendChild(document.createTextNode(part.text));
        }
    }
}

/** What a filter leaves of a menu. */
export interface NavFilterResult {
    /** The entries to draw: the matches, the groups above them, a matched group's own entries. */
    items: NavMenuItem[];
    /** The groups to draw open: every group the result keeps, so each match is in view. */
    open: Set<string>;
    /** How many of the drawn entries match by their own label: what the live region announces. */
    matches: number;
}

/**
 * The menu as `query` filters it. An entry is kept when its label matches, or when an entry below
 * it does; a group that matches by its own label keeps all its entries, as a search for «Forms» is
 * a search for the forms. A separator, and a heading that folds nothing, say where a section starts
 * in the whole menu and nothing in a filtered one: they are left out.
 */
export function filterNav(list: readonly NavMenuItem[], query: string): NavFilterResult {
    const open = new Set<string>();
    let matches = 0;

    function keepAll(entry: NavMenuItem): NavMenuItem {
        if (entry.type !== 'separator' && textMatches(entry.label ?? '', query)) matches++;
        if (!entry.children?.length) return entry;
        open.add(entry.key);
        return { ...entry, children: entry.children.map(keepAll) };
    }

    function walk(level: readonly NavMenuItem[]): NavMenuItem[] {
        const out: NavMenuItem[] = [];
        for (const entry of level) {
            if (entry.type === 'separator') continue;
            const children = entry.children?.length ? entry.children : null;
            if (entry.type === 'header' && !children) continue;
            if (textMatches(entry.label ?? '', query)) {
                out.push(keepAll(entry));
                continue;
            }
            const kept = children ? walk(children) : [];
            if (kept.length) {
                open.add(entry.key);
                out.push({ ...entry, children: kept });
            }
        }
        return out;
    }

    const items = walk(list);
    return { items, open, matches };
}
