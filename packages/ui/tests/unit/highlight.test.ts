// pdx-highlight (#1680): a text with a query's matches wrapped in <mark>, by the matcher pdx-autocomplete
// shares. The text is text, never markup.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/highlight/pdx-highlight.pdx';

async function mount(attrs: Record<string, string>, props: Record<string, unknown> = {}): Promise<HTMLElement & Record<string, any>> {
    const el = document.createElement('pdx-highlight') as HTMLElement & Record<string, any>;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(20);
    return el;
}

const marks = (el: Element) => [...el.querySelectorAll('mark')].map((m) => m.textContent);

describe('pdx-highlight (#1680)', () => {
    beforeEach(cleanup);

    it('marks every occurrence, case- and accent-insensitive, and keeps the text whole', async () => {
        const el = await mount({ text: 'Café, café et CAFE', query: 'cafe' });
        expect(marks(el)).toEqual(['Café', 'café', 'CAFE']);
        expect(el.textContent).toBe('Café, café et CAFE');
    });

    it('several terms, as an array', async () => {
        const el = await mount({ text: 'red green blue' }, { query: ['blue', 'red'] });
        expect(marks(el)).toEqual(['red', 'blue']);
    });

    it('match-all false marks the first only; ignore-case false keeps case apart', async () => {
        const el = await mount({ text: 'Milan, Milano', query: 'mil', 'match-all': 'false' });
        expect(marks(el)).toEqual(['Mil']);
        const cased = await mount({ text: 'Mil mil', query: 'mil', 'ignore-case': 'false' });
        expect(marks(cased)).toEqual(['mil']);
    });

    it('follows the query as it changes, and an empty query marks nothing', async () => {
        const el = await mount({ text: 'Rome and Milan', query: 'rome' });
        expect(marks(el)).toEqual(['Rome']);
        el.query = 'milan';
        await tick(20);
        expect(marks(el)).toEqual(['Milan']);
        el.query = '';
        await tick(20);
        expect(marks(el)).toEqual([]);
        expect(el.textContent).toBe('Rome and Milan');
    });

    it('the text is text: markup in it is shown, not parsed', async () => {
        const el = await mount({ text: 'a <b>bold</b> claim', query: 'bold' });
        expect(el.querySelector('b')).toBeNull();
        expect(el.textContent).toBe('a <b>bold</b> claim');
        expect(marks(el)).toEqual(['bold']);
    });
});
