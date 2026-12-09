// The floating list of suggestions a typed trigger opens, shared by pdx-mention's textarea and
// pdx-rich-text's mentions and variables (#1699): the listbox and its live region, and its rows for
// the suggestions found, the search under way or none. What a key does to it is suggestion-keys.ts.
// The field keeps the focus throughout; it points at the active option with aria-activedescendant.

import { getComponentString } from '@pdxui/core';
import type { MentionItem } from './mention-types';
import { uiString, uiAttr, uiText, format } from '../shared/i18n';
import './mention-strings';

/** The listbox, hidden until it shows suggestions, and the live region that says how many. */
export interface SuggestionList {
    readonly list: HTMLElement;
    readonly status: HTMLElement;
}

/** A listbox with `id`, named `label` (the mention strings' `label` by default), and its polite live region. */
export function buildSuggestionList(id: string, label: () => string = () => uiString('mention', 'label')): SuggestionList {
    const list = document.createElement('div');
    list.className = 'pdx-mention-dropdown';
    list.dataset.part = 'list';
    // role=listbox: the children have role=option → without a listbox parent they would be orphans (axe).
    list.setAttribute('role', 'listbox');
    uiAttr(list, 'aria-label', label);
    list.id = id;
    list.style.display = 'none';

    // How many suggestions there are, or that there are none: said once each time it changes.
    const status = document.createElement('div');
    status.className = 'pdx-sr-only';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    return { list, status };
}

/** Say `text` in the live region, once: re-renders for the active option repeat nothing. */
export function announceSuggestions(status: HTMLElement, text: string): void {
    if (status.textContent !== text) status.textContent = text;
}

/** What the open list shows. */
export interface SuggestionView {
    readonly items: readonly MentionItem[];
    readonly active: number;
    readonly loading: boolean;
    readonly query: string;
    readonly snippet?: (item: MentionItem, index: number, active: boolean) => Node;
    readonly onPick: (item: MentionItem) => void;
}

/**
 * Fill the shown list: its rows with the active one marked, or a line that says it is searching or
 * found nothing, and the count said in the live region. Returns the active option's id, for the
 * field's aria-activedescendant, or null when no option is there.
 */
export function fillSuggestionList(ui: SuggestionList, view: SuggestionView): string | null {
    const { list, status } = ui;
    list.style.display = '';
    list.innerHTML = '';
    announceSuggestions(status, view.loading ? '' : view.items.length
        ? format(uiString('mention', 'suggestions'), { n: view.items.length })
        : getComponentString('mention', 'noResults')());
    if (view.loading || view.items.length === 0) {
        const note = document.createElement('div');
        note.className = view.loading ? 'pdx-mention-loading' : 'pdx-mention-empty';
        uiText(note, () => getComponentString('mention', view.loading ? 'loading' : 'noResults')());
        list.appendChild(note);
        return null;
    }
    const rowOpts = { listId: list.id, query: view.query, snippet: view.snippet, onPick: view.onPick };
    view.items.forEach((entry, i) => list.appendChild(suggestionRow(entry, i, i === view.active, rowOpts)));
    return `${list.id}-${Math.min(view.active, view.items.length - 1)}`;
}

/**
 * One suggestion's row: the parent's snippet, or its label with the query marked and its
 * description. A mousedown picks it — before the field's blur closes the list.
 */
export function suggestionRow(entry: MentionItem, i: number, active: boolean, opts: {
    listId: string;
    query: string;
    snippet: ((item: MentionItem, index: number, active: boolean) => Node) | undefined;
    onPick: (item: MentionItem) => void;
}): HTMLElement {
    const row = document.createElement('div');
    row.className = 'pdx-mention-item' + (active ? ' active' : '');
    row.dataset.part = 'option';
    row.id = `${opts.listId}-${i}`;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', active ? 'true' : 'false');

    // Content: slot > default
    if (opts.snippet) {
        row.appendChild(opts.snippet(entry, i, active));
    } else {
        const text = document.createElement('span');
        text.className = 'pdx-mention-item-label';
        const q = opts.query.toLowerCase();
        const matchIdx = q ? entry.label.toLowerCase().indexOf(q) : -1;
        if (matchIdx >= 0) {
            text.appendChild(document.createTextNode(entry.label.substring(0, matchIdx)));
            const mark = document.createElement('span');
            mark.className = 'pdx-mention-highlight';
            mark.textContent = entry.label.substring(matchIdx, matchIdx + q.length);
            text.appendChild(mark);
            text.appendChild(document.createTextNode(entry.label.substring(matchIdx + q.length)));
        } else {
            text.textContent = entry.label;
        }
        row.appendChild(text);
        if (entry.description) {
            const desc = document.createElement('span');
            desc.className = 'pdx-mention-item-desc';
            desc.textContent = entry.description;
            row.appendChild(desc);
        }
    }
    row.addEventListener('mousedown', (e) => { e.preventDefault(); opts.onPick(entry); });
    return row;
}

/** Hide the list and silence its live region. */
export function hideSuggestionList(ui: SuggestionList): void {
    ui.list.style.display = 'none';
    announceSuggestions(ui.status, '');
}
