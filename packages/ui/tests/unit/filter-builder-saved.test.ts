// pdx-filter-builder keeps named filters (#1621). With `saved-key`, a «Saved filters» menu in its bar
// lists them, saves the current one under a name («Save as…», asking before it overwrites one),
// renames and deletes them; choosing one sets `value` and `logic`. They are kept by an adapter:
// localStorage under `pdx-filters:<saved-key>` with none, or the app's own (`saved-store`), which
// then receives every call and the built-in storage none.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/filter-builder/pdx-filter-builder.pdx';
import type { SavedFilter, SavedFiltersStore } from '../../src/filter-builder/saved-filters';

const FIELDS = [
    { field: 'status', label: 'Status', type: 'string' },
    { field: 'total', label: 'Total', type: 'number' },
];
const OPEN = [{ field: 'status', operator: 'eq', value: 'open' }];

type Builder = HTMLElement & { fields: unknown; value: unknown; logic: string; savedStore: SavedFiltersStore | null };

async function mountFB(attrs: Record<string, string>, value?: unknown[], store?: SavedFiltersStore): Promise<Builder> {
    const el = await mount('pdx-filter-builder', attrs) as Builder;
    el.fields = FIELDS;
    if (store) el.savedStore = store;
    if (value) el.value = value;
    await tick(200);
    return el;
}

const q = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const menuButton = (el: HTMLElement) => q<HTMLButtonElement>('[data-part="saved"]', el);
const menu = () => q<HTMLElement>('.pdx-fb-saved');
const names = () => [...document.querySelectorAll('.pdx-fb-saved-item')].map(b => b.textContent?.trim());

// The menu is a part loaded the first time it opens: waited for, since a fixed pause is too short
// on a loaded machine (seen in the pre-push gate, with the menu's «Save as» not there yet).
async function openMenu(el: HTMLElement): Promise<void> {
    menuButton(el)!.click();
    await vi.waitFor(() => expect(q('.pdx-fb-saved-save')).not.toBeNull());
}

/** «Save as…», a name, then Save. */
async function saveAs(el: HTMLElement, name: string): Promise<void> {
    if (!menu()) await openMenu(el);
    q<HTMLButtonElement>('.pdx-fb-saved-save')!.click();
    await vi.waitFor(() => expect(q('.pdx-fb-saved-name')).not.toBeNull());
    const input = q<HTMLInputElement>('.pdx-fb-saved-name')!;
    input.value = name;
    q<HTMLButtonElement>('.pdx-fb-saved-ok')!.click();
    await tick(30);
}

const stored = (key: string): SavedFilter[] => JSON.parse(localStorage.getItem(`pdx-filters:${key}`) ?? '[]');

beforeEach(() => { cleanup(); localStorage.clear(); document.querySelectorAll('.pdx-fb-saved').forEach(p => p.remove()); });

describe('saved filters', () => {
    it('without saved-key there is no menu', async () => {
        const el = await mountFB({}, OPEN);
        expect(menuButton(el)).toBeNull();
    });

    it('a saved-key set after the bar is built puts the menu in it', async () => {
        const el = await mountFB({}, OPEN);
        el.setAttribute('saved-key', 'orders');
        await tick(30);
        expect(menuButton(el)).not.toBeNull();
    });

    it('«Save as» stores the filter in localStorage under pdx-filters:<saved-key>, and says so', async () => {
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN);
        const saved: unknown[] = [];
        el.addEventListener('pdx-filter-save', (e) => saved.push((e as CustomEvent).detail));
        await saveAs(el, 'Open');
        const list = stored('orders');
        expect(list.map(f => [f.name, f.value, f.logic])).toEqual([['Open', OPEN, 'and']]);
        expect(typeof list[0].savedAt).toBe('string');
        expect(saved).toEqual([{ name: 'Open' }]);
    });

    it('a new builder with the same key lists it; choosing it sets value and logic', async () => {
        localStorage.setItem('pdx-filters:orders', JSON.stringify([
            { name: 'Open', value: OPEN, logic: 'or', savedAt: '2026-12-04T10:00:00Z' },
        ]));
        const el = await mountFB({ 'saved-key': 'orders' });
        await openMenu(el);
        expect(names()).toEqual(['Open']);
        q<HTMLButtonElement>('.pdx-fb-saved-item')!.click();
        await tick(60);
        expect(el.value).toEqual(OPEN);
        expect(el.logic).toBe('or');
        expect(menu(), 'choosing closes the menu').toBeNull();
        expect([...el.querySelectorAll('.pdx-fb-chip-label')].map(c => c.textContent)).toHaveLength(1);
    });

    it('the filter on screen is marked in the list', async () => {
        localStorage.setItem('pdx-filters:orders', JSON.stringify([
            { name: 'Open', value: OPEN, logic: 'and', savedAt: 'x' },
            { name: 'Big', value: [{ field: 'total', operator: 'gt', value: 1000 }], logic: 'and', savedAt: 'x' },
        ]));
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN);
        await openMenu(el);
        const marked = [...document.querySelectorAll('.pdx-fb-saved-item')].map(b => b.getAttribute('aria-current'));
        expect(marked).toEqual(['true', null]);
    });

    it('a name in use asks before it overwrites', async () => {
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN);
        await saveAs(el, 'Open');
        el.value = [{ field: 'status', operator: 'eq', value: 'closed' }];
        await tick(30);
        await saveAs(el, 'Open');
        expect(q('.pdx-fb-saved-overwrite'), 'asked').not.toBeNull();
        expect(stored('orders')[0].value, 'not yet').toEqual(OPEN);
        q<HTMLButtonElement>('.pdx-fb-saved-overwrite button')!.click();
        await tick(30);
        expect(stored('orders').map(f => f.value)).toEqual([[{ field: 'status', operator: 'eq', value: 'closed' }]]);
    });

    it('renames one', async () => {
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN);
        await saveAs(el, 'Open');
        q<HTMLButtonElement>('.pdx-fb-saved-rename')!.click();
        await tick(10);
        const input = q<HTMLInputElement>('.pdx-fb-saved-name')!;
        expect(input.value).toBe('Open');
        input.value = 'Mine';
        q<HTMLButtonElement>('.pdx-fb-saved-ok')!.click();
        await tick(30);
        expect(stored('orders').map(f => [f.name, f.value])).toEqual([['Mine', OPEN]]);
        expect(names()).toEqual(['Mine']);
    });

    it('deletes one, and says so', async () => {
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN);
        const deleted: unknown[] = [];
        el.addEventListener('pdx-filter-delete', (e) => deleted.push((e as CustomEvent).detail));
        await saveAs(el, 'Open');
        q<HTMLButtonElement>('.pdx-fb-saved-delete')!.click();
        await tick(30);
        expect(stored('orders')).toEqual([]);
        expect(names()).toEqual([]);
        expect(deleted).toEqual([{ name: 'Open' }]);
    });

    it('an app\'s adapter receives the save, and the built-in storage nothing', async () => {
        const calls: unknown[] = [];
        const kept: SavedFilter[] = [];
        const store: SavedFiltersStore = {
            async list(key) { calls.push(['list', key]); return kept.slice(); },
            async save(key, filter) { calls.push(['save', key, filter.name, filter.value]); kept.push(filter); },
            async remove(key, name) { calls.push(['remove', key, name]); },
        };
        const el = await mountFB({ 'saved-key': 'orders' }, OPEN, store);
        await saveAs(el, 'Open');
        expect(calls).toContainEqual(['save', 'orders', 'Open', OPEN]);
        expect(localStorage.getItem('pdx-filters:orders')).toBeNull();
        expect(names()).toEqual(['Open']);
    });
});

it('can dismiss a pending list and never surfaces a response from a previous key', async () => {
    cleanup();
    let finish!: (list: SavedFilter[]) => void;
    const saved = (name: string): SavedFilter => ({ name, value: [], logic: 'and', savedAt: '2026-01-01' });
    const el = await mountFB({ 'saved-key': 'first' }, [], {
        list: key => key === 'first' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve([saved(key)]),
        save: async () => {}, remove: async () => {},
    });
    await openMenu(el);
    expect(menu()).toBeTruthy();
    menuButton(el)!.click();
    expect(menu()).toBeNull();
    el.setAttribute('saved-key', 'second');
    await tick();
    await openMenu(el);
    expect(names()).toEqual(['second']);
    finish([saved('old')]);
    await tick();
    expect(names()).toEqual(['second']);
    el.setAttribute('saved-key', 'third');
    await tick();
    expect(menu()).toBeNull();
});
