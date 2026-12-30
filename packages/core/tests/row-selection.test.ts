// A selection in a list, followed by the list: `row.id === selected` on a row's element is written
// when the row is built and again when the selection reaches or leaves that row, by one follower of the
// selector for the whole list. Read through `selector.is()` instead, every row held an effect and a
// signal of its own for a change that touches two rows: 640 of the bytes a js-framework-benchmark row
// added to the heap (bench-retainers.mjs).

import { describe, it, expect } from 'vitest';
import { eachStatic } from '../src/renderer/helpers';
import { selectRow, rowSelections, type SelectionSite } from '../src/renderer/row-selection';
import { selector } from '../src/reactivity/selector';
import { signal, collectDisposers, effect } from '../src/reactivity/signal';

interface Row { id: number; label: string }

const rows = (n: number, from = 1): Row[] => Array.from({ length: n }, (_, i) => ({ id: from + i, label: `row ${from + i}` }));

/** A list of <li class="on"> for the selected row, bound as the compiler binds a selection. */
function mount(initial: Row[], start = 0) {
    const items = signal(initial);
    const selected = signal(start);
    const ul = document.createElement('ul');
    let writes = 0;
    const [frag, dispose] = collectDisposers(() => {
        const sel = selector(() => selected());
        const site: SelectionSite = (el, on) => { writes++; el.classList.toggle('on', on); };
        return eachStatic(() => items(), 'id', (item) => {
            const li = document.createElement('li');
            li.textContent = item().label;
            selectRow(li, site, sel, item().id);
            return li;
        }, undefined, undefined, rowSelections([[sel, site]]));
    });
    ul.appendChild(frag);
    const on = () => [...ul.querySelectorAll('li.on')].map((li) => li.textContent);
    return { items, selected, ul, on, dispose, writes: () => writes, resetWrites: () => { writes = 0; } };
}

describe('a selection followed by its list', () => {
    it('shows the selection a row is built with', () => {
        const list = mount(rows(5), 3);
        expect(list.on()).toEqual(['row 3']);
        list.dispose();
    });

    it('writes the row it leaves and the row it reaches, and no other', () => {
        const list = mount(rows(1000), 3);
        list.resetWrites();
        list.selected.set(700);
        expect(list.on()).toEqual(['row 700']);
        expect(list.writes()).toBe(2);
        list.dispose();
    });

    it('shows the selection on a row built after it was made', () => {
        const list = mount(rows(3), 9);
        expect(list.on()).toEqual([]);
        list.items.set([...list.items(), ...rows(10, 4)]);
        expect(list.on()).toEqual(['row 9']);
        list.dispose();
    });

    it('follows a selection to a key that has no row, and back', () => {
        const list = mount(rows(3), 2);
        list.selected.set(99);
        expect(list.on()).toEqual([]);
        list.selected.set(1);
        expect(list.on()).toEqual(['row 1']);
        list.dispose();
    });

    it('keeps the selection on a row whose key is given a new item', () => {
        const list = mount(rows(3), 2);
        const before = list.items();
        list.items.set([before[0], { id: 2, label: 'changed' }, before[2]]);
        expect(list.ul.querySelectorAll('li.on').length).toBe(1);
        expect(list.ul.querySelector('li.on')!.textContent).toBe('changed');
        list.dispose();
    });

    it('follows the selection after the rows are moved', () => {
        const list = mount(rows(4), 1);
        list.items.set(list.items().slice().reverse());
        list.selected.set(4);
        expect(list.on()).toEqual(['row 4']);
        expect([...list.ul.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['row 4', 'row 3', 'row 2', 'row 1']);
        list.dispose();
    });

    it('stops following when the list is disposed', () => {
        const list = mount(rows(3), 1);
        list.dispose();
        list.resetWrites();
        list.selected.set(2);
        expect(list.writes()).toBe(0);
    });

    it('writes an element below the row, and only the sites of its own list', () => {
        const items = signal(rows(3));
        const selected = signal(1);
        const ul = document.createElement('ul');
        const foreign: string[] = [];
        const [frag, dispose] = collectDisposers(() => {
            const sel = selector(() => selected());
            const site: SelectionSite = (el, on) => { el.setAttribute('aria-selected', String(on)); };
            // A site of another list, on an element inside this list's row: a child component's own row.
            const other: SelectionSite = (el) => { foreign.push(el.localName); };
            return eachStatic(() => items(), 'id', (item) => {
                const li = document.createElement('li');
                const a = li.appendChild(document.createElement('a'));
                const b = li.appendChild(document.createElement('b'));
                selectRow(a, site, sel, item().id);
                selectRow(b, other, sel, item().id);
                return li;
            }, undefined, undefined, rowSelections([[sel, site]]));
        });
        ul.appendChild(frag);
        foreign.length = 0;
        selected.set(3);
        expect([...ul.querySelectorAll('a')].map((a) => a.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true']);
        expect(foreign).toEqual([]);
        dispose();
    });

    it('carries two sites on one element', () => {
        const items = signal(rows(2));
        const selected = signal(1);
        const ul = document.createElement('ul');
        const [frag, dispose] = collectDisposers(() => {
            const sel = selector(() => selected());
            const cls: SelectionSite = (el, on) => { el.classList.toggle('on', on); };
            const aria: SelectionSite = (el, on) => { el.setAttribute('aria-current', String(on)); };
            return eachStatic(() => items(), 'id', (item) => {
                const li = document.createElement('li');
                selectRow(li, cls, sel, item().id);
                selectRow(li, aria, sel, item().id);
                return li;
            }, undefined, undefined, rowSelections([[sel, cls, aria]]));
        });
        ul.appendChild(frag);
        selected.set(2);
        expect([...ul.querySelectorAll('li')].map((li) => `${li.className}/${li.getAttribute('aria-current')}`)).toEqual(['/false', 'on/true']);
        dispose();
    });

    it('still answers a row that reads the selector in an effect', () => {
        const selected = signal(1);
        const seen: boolean[] = [];
        const [, dispose] = collectDisposers(() => {
            const sel = selector(() => selected());
            effect(() => { seen.push(sel.is(2)); });
        });
        selected.set(2);
        expect(seen).toEqual([false, true]);
        dispose();
    });
});
