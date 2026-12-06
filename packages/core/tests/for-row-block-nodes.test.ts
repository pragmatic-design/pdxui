// A `@for` row whose root is a block — `@for (…) { @if (…) {…} @else {…} }` — is removed and moved
// whole, the branch it shows now included (#1736).
//
// A row's nodes were captured once, when it was built: the block's two markers and the branch drawn
// then. A branch drawn later sat between the markers outside that list, so removing the row left it in
// the page (pdx-highlight showed `<mark>Milan</mark>` after its query was cleared) and moving the row
// left it behind. The row is the shape the compiler emits: an `eachRow` whose row is a `whenBlock`.

import { describe, it, expect, afterEach } from 'vitest';
import { signal, effect } from '../src/reactivity/signal';
import { eachRow, whenBlock } from '../src/renderer/helpers';

type Part = { key: string; mark: boolean; text: string };

afterEach(() => { document.body.innerHTML = ''; });

/** A list whose row is a block: a <mark> when the part is a match, its text otherwise. */
function mount(parts: () => Part[], key: 'index' | 'key'): HTMLElement {
    const host = document.createElement('p');
    host.appendChild(eachRow(parts, key === 'index' ? (_p: Part, i: number) => i : 'key', (part: () => Part) =>
        whenBlock(() => part().mark, () => {
            const m = document.createElement('mark');
            m.textContent = part().text;
            return m;
        }, () => {
            // Bound, as the compiler binds an interpolation: the text follows the item.
            const t = document.createTextNode('');
            effect(() => { t.data = part().text; });
            return t;
        })));
    document.body.appendChild(host);
    return host;
}

const marks = (host: Element) => [...host.querySelectorAll('mark')].map((m) => m.textContent);

describe('a @for row whose root is an @if (#1736)', () => {
    it('removed, takes the branch it shows now with it', () => {
        const parts = signal<Part[]>([
            { key: 'a', mark: true, text: 'Rome' }, { key: 'b', mark: false, text: ' and Milan' },
        ]);
        const host = mount(() => parts(), 'index');
        // The second row's block changes branch: its <mark> is drawn after the row was built.
        parts.set([{ key: 'a', mark: false, text: 'Rome and ' }, { key: 'b', mark: true, text: 'Milan' }]);
        expect(marks(host)).toEqual(['Milan']);
        // The list shrinks to one row: the second row, and its <mark>, go.
        parts.set([{ key: 'a', mark: false, text: 'Rome and Milan' }]);
        expect(marks(host)).toEqual([]);
        expect(host.textContent).toBe('Rome and Milan');
    });

    it('moved, takes the branch it shows now with it', () => {
        const parts = signal<Part[]>([
            { key: 'a', mark: false, text: 'A' }, { key: 'b', mark: false, text: 'B' },
        ]);
        const host = mount(() => parts(), 'key');
        parts.set([{ key: 'a', mark: false, text: 'A' }, { key: 'b', mark: true, text: 'B' }]);
        // Reordered by key: row b, now a <mark>, moves before row a.
        parts.set([{ key: 'b', mark: true, text: 'B' }, { key: 'a', mark: false, text: 'A' }]);
        expect(host.textContent).toBe('BA');
        expect(host.firstElementChild?.textContent).toBe('B');
    });

    it('control — a row whose root is an element is removed as before', () => {
        const rows = signal(['x', 'y']);
        const host = document.createElement('ul');
        host.appendChild(eachRow(() => rows(), (_v: string, i: number) => i, (v: () => string) => {
            const li = document.createElement('li');
            li.textContent = v();
            return li;
        }));
        document.body.appendChild(host);
        rows.set(['x']);
        expect(host.querySelectorAll('li')).toHaveLength(1);
    });
});
