// pdx-filter-builder's saved filters (#1621): a filter kept under a name, listed, chosen, renamed and
// deleted from a «Saved filters» menu in the builder's bar. They are kept by an adapter — the app's
// own (a server), or with none localStorage under `pdx-filters:<saved-key>`.

import type { FilterDescriptor, CompositeFilter } from '@pdxui/core';
import { uiString, uiText, uiAttr } from '../shared/i18n';
import './filter-builder-strings';
import { makeFilterDialog } from '../shared/filter-popover';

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
}

const same = (f: SavedFilter, c: ReturnType<SavedMenuHost['current']>) =>
    f.logic === c.logic && JSON.stringify(f.value) === JSON.stringify(c.value);

function button(className: string, text: () => string, onClick: () => void, label?: () => string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    uiText(b, text);
    if (label) uiAttr(b, 'aria-label', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
}

/**
 * The «Saved filters» button and its menu: a named dialog, like the field picker's, with the filters
 * by name (the one on screen marked `aria-current`), each with Rename and Delete, and «Save as…».
 * A name is typed in a small inline form; a name in use asks before it is overwritten.
 */
export function savedFiltersMenu(host: SavedMenuHost): { button: HTMLButtonElement; close: () => void } {
    let pop: HTMLElement | null = null;
    let list: SavedFilter[] = [];

    const opener = button('pdx-fb-saved-btn', () => '', () => (pop ? close() : void open()));
    // The button stays in the bar, open or not: its text follows the language.
    uiText(opener, () => uiString('filter-builder', 'saved'));
    opener.dataset.part = 'saved';
    opener.setAttribute('aria-haspopup', 'dialog');
    opener.setAttribute('aria-expanded', 'false');

    const onOutside = (e: PointerEvent) => { if (pop && !pop.contains(e.target as Node) && e.target !== opener) close(); };

    function close(): void {
        pop?.remove();
        pop = null;
        opener.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', onOutside, true);
    }

    async function refresh(): Promise<void> {
        list = await host.store().list(host.key());
        if (pop) render();
    }

    async function open(): Promise<void> {
        pop = document.createElement('div');
        pop.className = 'pdx-fb-popover pdx-fb-saved';
        pop.style.position = 'fixed';
        pop.style.zIndex = '1000';
        const dialog = makeFilterDialog(pop, () => uiString('filter-builder', 'saved'), opener, () => dialog.closing(close));
        const rect = opener.getBoundingClientRect();
        pop.style.top = `${rect.bottom + 4}px`;
        pop.style.left = `${rect.left}px`;
        document.body.appendChild(pop);
        opener.setAttribute('aria-expanded', 'true');
        setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
        render();
        await refresh();
    }

    /** Save `filter`; with `replacing`, the name it had is removed (a rename). */
    async function store(filter: SavedFilter, replacing?: string): Promise<void> {
        await host.store().save(host.key(), filter);
        if (replacing && replacing !== filter.name) await host.store().remove(host.key(), replacing);
        host.saved(filter.name);
        await refresh();
    }

    /** The inline name form: «Save as…» (no `from`) or Rename (`from`, the filter renamed). */
    function nameForm(from?: SavedFilter): void {
        if (!pop) return;
        const form = document.createElement('form');
        form.className = 'pdx-fb-saved-form';
        const input = document.createElement('input');
        input.className = 'pdx-fb-saved-name';
        uiAttr(input, 'aria-label', () => uiString('filter-builder', 'name'));
        input.value = from?.name ?? '';
        const submit = async () => {
            const name = input.value.trim();
            if (!name) { input.focus(); return; }
            const c = host.current();
            const next: SavedFilter = from
                ? { ...from, name, savedAt: new Date().toISOString() }
                : { name, value: c.value, logic: c.logic, savedAt: new Date().toISOString() };
            if (name !== from?.name && list.some(f => f.name === name)) { confirmOverwrite(next, from?.name); return; }
            await store(next, from?.name);
        };
        form.addEventListener('submit', (e) => { e.preventDefault(); void submit(); });
        const ok = button('pdx-fb-saved-ok', () => uiString('filter-builder', 'save'), () => void submit());
        const cancel = button('pdx-fb-saved-cancel', () => uiString('filter-builder', 'cancel'), render);
        form.append(input, ok, cancel);
        pop.querySelector('.pdx-fb-actions')?.replaceChildren(form);
        input.focus();
        input.select();
    }

    function confirmOverwrite(next: SavedFilter, replacing?: string): void {
        if (!pop) return;
        const box = document.createElement('div');
        box.className = 'pdx-fb-saved-overwrite';
        box.setAttribute('role', 'alert');
        const text = document.createElement('span');
        uiText(text, () => uiString('filter-builder', 'overwrite').replace('{name}', next.name));
        const yes = button('pdx-fb-saved-ok', () => uiString('filter-builder', 'overwriteYes'), () => void store(next, replacing));
        box.append(text, yes, button('pdx-fb-saved-cancel', () => uiString('filter-builder', 'cancel'), render));
        pop.querySelector('.pdx-fb-actions')?.replaceChildren(box);
        yes.focus();
    }

    function render(): void {
        if (!pop) return;
        const title = document.createElement('div');
        title.className = 'pdx-fb-popover-title';
        uiText(title, () => uiString('filter-builder', 'saved'));
        const items: HTMLElement[] = [title];
        const c = host.current();
        if (!list.length) {
            const empty = document.createElement('div');
            empty.className = 'pdx-fb-saved-empty';
            uiText(empty, () => uiString('filter-builder', 'savedEmpty'));
            items.push(empty);
        }
        for (const f of list) {
            const row = document.createElement('div');
            row.className = 'pdx-fb-saved-row';
            const pick = button('pdx-fb-field-item pdx-fb-saved-item', () => f.name, () => { close(); opener.focus(); host.choose(f); });
            if (same(f, c)) pick.setAttribute('aria-current', 'true');
            const rename = button('pdx-fb-saved-rename', () => uiString('filter-builder', 'renameShort'), () => nameForm(f),
                () => uiString('filter-builder', 'rename').replace('{name}', f.name));
            const remove = button('pdx-fb-saved-delete', () => uiString('filter-builder', 'deleteShort'), async () => {
                await host.store().remove(host.key(), f.name);
                host.deleted(f.name);
                await refresh();
                (pop?.querySelector('.pdx-fb-saved-item, .pdx-fb-saved-save') as HTMLElement | null)?.focus();
            }, () => uiString('filter-builder', 'delete').replace('{name}', f.name));
            row.append(pick, rename, remove);
            items.push(row);
        }
        const actions = document.createElement('div');
        actions.className = 'pdx-fb-actions';
        actions.appendChild(button('pdx-fb-saved-save', () => uiString('filter-builder', 'saveAs'), () => nameForm()));
        items.push(actions);
        // A list arriving from a slow adapter replaces what had the focus: it goes to the first filter.
        const hadFocus = pop.contains(document.activeElement);
        pop.replaceChildren(...items);
        if (hadFocus) (pop.querySelector('.pdx-fb-saved-item, .pdx-fb-saved-save') as HTMLElement | null)?.focus();
    }

    return { button: opener, close };
}
