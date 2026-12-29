import type { SavedFilter, SavedMenuHost } from './saved-filters';
import { uiString, uiText, uiAttr } from '../shared/i18n';
import { followFilter, makeFilterDialog } from '../shared/filter-popover';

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
export function bindSavedMenu(host: SavedMenuHost, opener: HTMLButtonElement) {
    let pop: HTMLElement | null = null;
    let list: SavedFilter[] = [];
    let revision = 0;

    let stop: (() => void) | undefined;
    const onOutside = (e: PointerEvent) => { if (pop && !pop.contains(e.target as Node) && e.target !== opener) close(); };

    function close(): void {
        stop?.();
        stop = undefined;
        pop?.remove();
        pop = null;
        opener.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', onOutside, true);
    }

    async function refresh(): Promise<void> {
        const ticket = ++revision;
        const panel = pop;
        const filters = await host.store().list(host.key());
        if (!panel || panel !== pop || ticket !== revision) return;
        list = filters;
        render();
    }

    async function open(): Promise<void> {
        list = [];
        pop = document.createElement('div');
        pop.className = 'pdx-fb-popover pdx-fb-saved';
        pop.style.position = 'fixed';
        pop.style.zIndex = '1000';
        const dialog = makeFilterDialog(pop, () => uiString('filter-builder', 'saved'), opener, () => dialog.closing(close));
        document.body.appendChild(pop);
        stop = followFilter(pop, opener, opener);
        opener.setAttribute('aria-expanded', 'true');
        document.addEventListener('pointerdown', onOutside, true);
        render();
        await refresh();
    }

    /** Save `filter`; with `replacing`, the name it had is removed (a rename). */
    async function store(filter: SavedFilter, replacing?: string): Promise<void> {
        const panel = pop;
        const adapter = host.store();
        const key = host.key();
        await adapter.save(key, filter);
        if (replacing && replacing !== filter.name) await adapter.remove(key, replacing);
        if (!panel || panel !== pop) return;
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
                const panel = pop;
                await host.store().remove(host.key(), f.name);
                if (!panel || panel !== pop) return;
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

    return { close, toggle: () => pop ? close() : open() };
}
