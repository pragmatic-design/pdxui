// A number interpolated as text is handed to the text node as a number.
//
// `{{ row.id }}` was written as `String(id)`. V8 remembers what a number turned into, in a table of
// its own that grows and is never given back: a list of a thousand ids took it from 1 kB to 64 kB, for
// the life of the page (measured in Chromium, two fresh processes: 1,032 → 65,544 B with `String(n)`,
// 1,032 → 1,032 B with the number handed to the node). The DOM turns a number into the same text,
// outside that table.
//
// happy-dom cannot show the table; what is held here is that the node is given the number, and that
// the text is the one `String(n)` gives.

import { describe, it, expect } from 'vitest';
import { bindInterpolation } from '../src/renderer/template';
import { bindGroup, bindText, type BindGroup } from '../src/renderer/bound-attribute';
import { signal } from '../src/reactivity/signal';

/** A text node in a paragraph, that records the type of every value its `data` is given. */
function watched(): { host: HTMLElement; anchor: Text; given: string[] } {
    const host = document.createElement('p');
    const anchor = host.appendChild(document.createTextNode(''));
    const given: string[] = [];
    const own = Object.getOwnPropertyDescriptor(CharacterData.prototype, 'data');
    if (!own?.set || !own.get) throw new Error('this DOM has no data accessor to watch');
    const { get, set } = own;
    Object.defineProperty(anchor, 'data', {
        configurable: true,
        get() { return get.call(this) as string; },
        set(value: unknown) { given.push(typeof value); set.call(this, value); },
    });
    return { host, anchor, given };
}

const NUMBERS = [0, 7, 1000, -3, 1.5, 1e21, NaN, Infinity, -0];

describe('a number interpolated as text', () => {
    it('is handed to the node as a number, and reads as String(n)', () => {
        for (const n of NUMBERS) {
            const { host, anchor, given } = watched();
            bindInterpolation(anchor, () => n, true);
            expect(given, `${String(n)} was turned into a string before the node had it`).toEqual(['number']);
            expect(host.textContent).toBe(String(n));
        }
    });

    it('is handed as a number at every later value too', () => {
        const id = signal<unknown>(1);
        const { host, anchor, given } = watched();
        bindInterpolation(anchor, () => id());
        id.set(2);
        id.set('two');
        id.set(null);
        id.set(3);
        expect(given).toEqual(['number', 'number', 'string', 'string', 'number']);
        expect(host.textContent).toBe('3');
    });

    it('is handed as a number by a block\'s grouped text binding', () => {
        const id = signal(41);
        const { host, anchor, given } = watched();
        const group: BindGroup = [];
        bindText(anchor, () => id(), group);
        bindGroup(group);
        id.set(42);
        expect(given).toEqual(['number', 'number']);
        expect(host.textContent).toBe('42');
    });

    it('leaves the other values to the rule they had: no text for null, undefined and false', () => {
        for (const [value, text] of [[null, ''], [undefined, ''], [false, ''], [true, 'true'], ['a', 'a'], [10n, '10']] as const) {
            const { host, anchor, given } = watched();
            bindInterpolation(anchor, () => value, true);
            expect(given).toEqual(['string']);
            expect(host.textContent).toBe(text);
        }
    });
});
