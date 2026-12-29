// pdx-filter-builder's saved filters (#1621): a filter kept under a name, listed, chosen, renamed and
// deleted from a «Saved filters» menu in the builder's bar. They are kept by an adapter — the app's
// own (a server), or with none localStorage under `pdx-filters:<saved-key>`.

import type { FilterDescriptor, CompositeFilter } from '@pdxui/core';
import { uiString, uiText } from '../shared/i18n';
import './filter-builder-strings';

/** A filter kept under a name: the builder's `value` and `logic`, and when it was saved (ISO). */
export interface SavedFilter {
    name: string;
    value: (FilterDescriptor | CompositeFilter)[];
    logic: 'and' | 'or';
    savedAt: string;
}

/**
 * Where saved filters are kept. `key` is the builder's `saved-key`; `save` replaces a filter of the
 * same name. An app that keeps them on its server passes its own as `saved-store`.
 */
export interface SavedFiltersStore {
    list(key: string): Promise<SavedFilter[]>;
    save(key: string, filter: SavedFilter): Promise<void>;
    remove(key: string, name: string): Promise<void>;
}

/** The built-in adapter: `storage` (localStorage by default) under `pdx-filters:<key>`, as JSON. */
export function localSavedFilters(storage: () => Storage | undefined = () => (typeof localStorage === 'undefined' ? undefined : localStorage)): SavedFiltersStore {
    const read = (key: string): SavedFilter[] => {
        const raw = storage()?.getItem(`pdx-filters:${key}`);
        if (!raw) return [];
        try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed as SavedFilter[] : [];
        } catch (err) {
            // A value that is not JSON is no list: start again rather than break the menu.
            if (err instanceof SyntaxError) return [];
            throw err;
        }
    };
    const write = (key: string, list: SavedFilter[]) => storage()?.setItem(`pdx-filters:${key}`, JSON.stringify(list));
    return {
        async list(key) { return read(key); },
        async save(key, filter) {
            const list = read(key).filter(f => f.name !== filter.name);
            write(key, [...list, filter]);
        },
        async remove(key, name) { write(key, read(key).filter(f => f.name !== name)); },
    };
}

/** What the menu needs from its builder. */
export interface SavedMenuHost {
    key: () => string;
    store: () => SavedFiltersStore;
    /** The filter on screen: what «Save as…» saves, and what marks a saved one as current. */
    current: () => { value: (FilterDescriptor | CompositeFilter)[]; logic: 'and' | 'or' };
    choose: (filter: SavedFilter) => void;
    saved: (name: string) => void;
    deleted: (name: string) => void;
    onLoadError: (error: unknown) => void;
}

/** Only a builder with a saved key prepares the editor. Its trigger is ready
 * immediately, even when the module is still in flight. */
export function savedFiltersMenu(host: SavedMenuHost) {
    const opener = document.createElement('button');
    opener.type = 'button';
    opener.className = 'pdx-fb-saved-btn';
    uiText(opener, () => uiString('filter-builder', 'saved'));
    opener.dataset.part = 'saved';
    opener.setAttribute('aria-haspopup', 'dialog');
    opener.setAttribute('aria-expanded', 'false');
    let menu: ReturnType<typeof import('./saved-menu').bindSavedMenu> | undefined;
    let generation = 0;
    // A browser may cache a failed module request for the document's lifetime.
    // Share the in-flight import and tell the visitor when a reload is needed.
    const ready = import('./saved-menu').then(m => menu = m.bindSavedMenu(host, opener)).catch(error => {
        opener.disabled = true;
        uiText(opener, () => uiString('filter-builder', 'savedReload'));
        if (opener.isConnected) host.onLoadError(error);
    });
    opener.addEventListener('click', async e => {
        e.stopPropagation();
        const current = ++generation;
        try {
            const panel = menu ?? await ready;
            if (panel && current === generation && opener.isConnected) await panel.toggle();
        } catch (error) {
            if (current === generation && opener.isConnected) host.onLoadError(error);
        }
    });
    return { button: opener, close() { generation++; menu?.close(); } };
}
