// A selection in a list, followed by the list: `row.id === selected` on a row's element is written
// when the row is built and again when the selection reaches or leaves that row, by one effect of the
// list. Read through a keyed selector's `is()` instead, every row held an effect and a signal of its
// own for a change that touches two rows: 640 of the bytes a js-framework-benchmark row added to the
// heap (bench-retainers.mjs).

import { describe, it, expect } from 'vitest';
import { eachStatic } from '../src/renderer/helpers';
import { selectRow, rowSelections, type SelectionSite } from '../src/renderer/row-selection';
import { signal, collectDisposers, effect } from '../src/reactivity/signal';

interface Row { id: number; label: string }

const rows = (n: number, from = 1): Row[] => Array.from({ length: n }, (_, i) => ({ id: from + i, label: `row ${from + i}` }));

/** A list of <li class="on"> for the selected row, bound as the compiler binds a selection. */
function mount(initial: Row[], start = 0, idle?: boolean) {
    const items = signal(initial);
    const selected = signal(start);
    const ul = document.createElement('ul');
    let writes = 0;
    let reads = 0;
    const [frag, dispose] = collectDisposers(() => {
        const source = () => { reads++; return selected(); };
        const site: SelectionSite = (el, on) => { writes++; el.classList.toggle('on', on); };
        return eachStatic(() => items(), 'id', (item) => {
            const li = document.createElement('li');
            li.textContent = item().label;
            selectRow(li, site, item().id, source, idle);
            return li;
        }, undefined, undefined, rowSelections([[source, site]]));
    });
    ul.appendChild(frag);
    const on = () => [...ul.querySelectorAll('li.on')].map((li) => li.textContent);
    return {
        items, selected, ul, on, dispose,
        writes: () => writes, reads: () => reads, reset: () => { writes = 0; reads = 0; },
    };
}

describe('a selection followed by its list', () => {
    it('shows the selection a row is built with', () => {
        const list = mount(rows(5), 3);
        expect(list.on()).toEqual(['row 3']);
        list.dispose();
    });

    it('writes the row it leaves and the row it reaches, and no other', () => {
        const list = mount(rows(1000), 3);
        list.reset();
        list.selected.set(700);
        expect(list.on()).toEqual(['row 700']);
        expect(list.writes()).toBe(2);
        list.dispose();
    });

    it('is followed by one effect, however many rows there are: a change reads the signal once', () => {
        const list = mount(rows(1000), 3);
        list.reset();
        list.selected.set(4);
        expect(list.reads()).toBe(1);
        list.dispose();
    });

    it('does not subscribe what builds a row to the selection', () => {
        const items = signal(rows(2));
        const selected = signal(1);
        let builds = 0;
        const site: SelectionSite = (el, on) => { el.classList.toggle('on', on); };
        const [, dispose] = collectDisposers(() => {
            // A row built inside an effect, as a hand-written caller might build one.
            effect(() => {
                builds++;
                for (const item of items()) selectRow(document.createElement('li'), site, item.id, () => selected());
            });
        });
        selected.set(2);
        expect(builds).toBe(1);
        dispose();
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

    it('stops following when the scope the list was rendered in is disposed', () => {
        const list = mount(rows(3), 1);
        list.dispose();
        list.reset();
        list.selected.set(2);
        expect(list.writes()).toBe(0);
        expect(list.reads()).toBe(0);
    });

    it('writes an element below the row, and only the sites of its own list', () => {
        const items = signal(rows(3));
        const selected = signal(1);
        const ul = document.createElement('ul');
        const foreign: string[] = [];
        const [frag, dispose] = collectDisposers(() => {
            const source = () => selected();
            const site: SelectionSite = (el, on) => { el.setAttribute('aria-selected', String(on)); };
            // A site of another list, on an element inside this list's row: a child component's own row.
            const other: SelectionSite = (el) => { foreign.push(el.localName); };
            return eachStatic(() => items(), 'id', (item) => {
                const li = document.createElement('li');
                const a = li.appendChild(document.createElement('a'));
                const b = li.appendChild(document.createElement('b'));
                selectRow(a, site, item().id, source);
                selectRow(b, other, item().id, source);
                return li;
            }, undefined, undefined, rowSelections([[source, site]]));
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
            const source = () => selected();
            const cls: SelectionSite = (el, on) => { el.classList.toggle('on', on); };
            const aria: SelectionSite = (el, on) => { el.setAttribute('aria-current', String(on)); };
            return eachStatic(() => items(), 'id', (item) => {
                const li = document.createElement('li');
                selectRow(li, cls, item().id, source);
                selectRow(li, aria, item().id, source);
                return li;
            }, undefined, undefined, rowSelections([[source, cls, aria]]));
        });
        ul.appendChild(frag);
        selected.set(2);
        expect([...ul.querySelectorAll('li')].map((li) => `${li.className}/${li.getAttribute('aria-current')}`)).toEqual(['/false', 'on/true']);
        dispose();
    });

    it('follows two signals, each with its own sites', () => {
        const items = signal(rows(3));
        const selected = signal(1);
        const hovered = signal(2);
        const ul = document.createElement('ul');
        const [frag, dispose] = collectDisposers(() => {
            const sel = () => selected(), hov = () => hovered();
            const on: SelectionSite = (el, v) => { el.classList.toggle('on', v); };
            const hot: SelectionSite = (el, v) => { el.classList.toggle('hot', v); };
            return eachStatic(() => items(), 'id', (item) => {
                const li = document.createElement('li');
                selectRow(li, on, item().id, sel);
                selectRow(li, hot, item().id, hov);
                return li;
            }, undefined, undefined, rowSelections([[sel, on], [hov, hot]]));
        });
        ul.appendChild(frag);
        hovered.set(3);
        expect([...ul.querySelectorAll('li')].map((li) => li.className)).toEqual(['on', '', 'hot']);
        dispose();
    });
});

// A site the compiler knows does nothing to a row just built that is not selected — it adds classes the
// markup does not have — is written at the build only for the selected row.
describe('a site that is idle on an unselected row', () => {
    it('is written once for 1,000 rows built with one of them selected', () => {
        const list = mount(rows(1000), 3, true);
        expect(list.writes(), 'writes at the build').toBe(1);
        expect(list.on()).toEqual(['row 3']);
        list.dispose();
    });

    it('and not at all with none selected; the control writes every row', () => {
        const idle = mount(rows(50), 0, true);
        expect(idle.writes()).toBe(0);
        expect(idle.on()).toEqual([]);
        idle.dispose();
        const control = mount(rows(50), 0);
        expect(control.writes()).toBe(50);
        control.dispose();
    });

    it('still follows the selection: the row it leaves and the row it reaches are written', () => {
        const list = mount(rows(100), 3, true);
        list.reset();
        list.selected.set(70);
        expect(list.on()).toEqual(['row 70']);
        expect(list.writes()).toBe(2);
        list.selected.set(0);
        expect(list.on()).toEqual([]);
        list.dispose();
    });

    it('a row built after the selection was made shows it', () => {
        const list = mount(rows(3), 5, true);
        expect(list.on()).toEqual([]);
        list.items.set(rows(6));
        expect(list.on()).toEqual(['row 5']);
        list.dispose();
    });
});
