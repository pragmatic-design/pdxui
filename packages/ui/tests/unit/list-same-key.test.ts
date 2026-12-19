// pdx-list redraws an item the application replaced under the same key (#1957).
//
// An immutable update — `items = items.map(i => i.id === 2 ? { ...i, name: 'Bea' } : i)` — keeps the
// key and gives the row a new object. The list rendered its rows from values, so the reconciler kept
// the row and its old text: the application saw a stale name until the key changed. The rows see
// their current item now, and the row itself stays: its element, its selection, its focus.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/list/pdx-list.pdx';

type Person = { id: number; name: string };
type ListEl = HTMLElement & { items: Person[]; item?: (p: Person) => Node; selection?: string; value?: unknown };

const rows = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[data-part="item"]'));
const texts = (el: HTMLElement) => rows(el).map((r) => r.textContent?.trim());

async function mount(props: Partial<ListEl>): Promise<ListEl> {
    const el = document.createElement('pdx-list') as ListEl;
    Object.assign(el, props);
    document.body.appendChild(el);
    await tick(20);
    return el;
}

const people: Person[] = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }, { id: 3, name: 'Cy' }];
const renamed = (list: Person[]) => list.map((p) => (p.id === 2 ? { ...p, name: 'Bea' } : p));

describe('pdx-list, an item replaced under the same key', () => {
    beforeEach(() => cleanup());

    it('redraws its default text', async () => {
        const el = await mount({ items: people });
        expect(texts(el)).toEqual(['Ada', 'Bob', 'Cy']);
        const second = rows(el)[1];
        el.items = renamed(el.items);
        await tick(20);
        expect(texts(el)).toEqual(['Ada', 'Bea', 'Cy']);
        expect(rows(el)[1], 'the row is kept, not built again').toBe(second);
    });

    it('redraws what the item snippet draws', async () => {
        const el = await mount({
            items: people,
            item: (p: Person) => { const b = document.createElement('b'); b.textContent = p.name; return b; },
        });
        el.items = renamed(el.items);
        await tick(20);
        expect(rows(el).map((r) => r.querySelector('b')?.textContent)).toEqual(['Ada', 'Bea', 'Cy']);
    });

    it('keeps the row selected', async () => {
        const el = await mount({ items: people, selection: 'single' });
        rows(el)[1].click();
        await tick(20);
        expect(rows(el)[1].getAttribute('aria-selected')).toBe('true');
        el.items = renamed(el.items);
        await tick(20);
        expect(rows(el)[1].textContent?.trim()).toBe('Bea');
        expect(rows(el)[1].getAttribute('aria-selected')).toBe('true');
    });
});
