// pdx-nav-menu's `filter` (#1689): a search box over a long menu, the tree filtering every app with
// one wrote by hand. A non-empty filter shows the entries whose label matches and the groups above
// them, open; the match is marked; nothing matched says so; clearing it gives back the groups that
// were open before. Matching is the library's shared matcher (shared/text-match.ts): case- and
// accent-insensitive.

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/nav-menu/pdx-nav-menu.pdx';

// The menu loads the filter's code the first time a filter is set (#1817): a first load slower than
// a tick, as under the pre-push gate's load, left the first tests looking at an unfiltered menu. The
// module is loaded here first, so the menu's own import() resolves from the cache.
beforeAll(async () => {
    await import('../../src/nav-menu/nav-filter');
});

const items = () => [
    { key: 'forms', label: 'Forms', children: [
        { key: 'input', label: 'Input', href: '/input' },
        { key: 'select', label: 'Select', href: '/select' },
    ] },
    { key: 'data', label: 'Data', expanded: true, children: [
        { key: 'grid', label: 'Data grid', href: '/grid' },
        { key: 'calendar', label: 'Calendário', href: '/calendar' },
    ] },
    { key: 'home', label: 'Home', href: '/' },
];

async function mount(filter = ''): Promise<HTMLElement> {
    const el = document.createElement('pdx-nav-menu');
    (el as any).items = items();
    if (filter) (el as any).filter = filter;
    document.body.appendChild(el);
    await tick(50);
    return el;
}

async function setFilter(el: HTMLElement, value: string): Promise<void> {
    (el as any).filter = value;
    await tick(50);
}

const entry = (el: HTMLElement, key: string) => el.querySelector<HTMLElement>(`.pdx-nav-item[data-nav-key="${key}"]`);
const shown = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.pdx-nav-item')].map((e) => e.dataset.navKey);
const live = (el: HTMLElement) => el.querySelector<HTMLElement>('[aria-live]');

describe('pdx-nav-menu filter', () => {
    beforeEach(cleanup);

    it('a child that matches keeps its group, open, and nothing else', async () => {
        const el = await mount('sel');
        expect(shown(el)).toEqual(['forms', 'select']);
        expect(entry(el, 'forms')?.getAttribute('aria-expanded')).toBe('true');
    });

    it('marks the matched text', async () => {
        const el = await mount('sel');
        const mark = entry(el, 'select')?.querySelector('mark');
        expect(mark?.textContent).toBe('Sel');
        expect(entry(el, 'select')?.textContent).toContain('Select');
    });

    it('an unaccented query matches an accented label', async () => {
        const el = await mount('calendario');
        expect(shown(el)).toEqual(['data', 'calendar']);
    });

    it('a group whose own label matches keeps its entries', async () => {
        const el = await mount('forms');
        expect(shown(el)).toEqual(['forms', 'input', 'select']);
    });

    it('clearing the filter gives back the groups that were open before', async () => {
        const el = await mount();
        expect(entry(el, 'forms')?.getAttribute('aria-expanded')).toBe('false');
        expect(entry(el, 'data')?.getAttribute('aria-expanded')).toBe('true');
        await setFilter(el, 'input');
        expect(entry(el, 'forms')?.getAttribute('aria-expanded')).toBe('true');
        await setFilter(el, '');
        expect(entry(el, 'forms')?.getAttribute('aria-expanded'), 'Forms was closed before the filter').toBe('false');
        expect(entry(el, 'data')?.getAttribute('aria-expanded'), 'Data was open before the filter').toBe('true');
        expect(shown(el)).toEqual(['forms', 'data', 'grid', 'calendar', 'home']);
    });

    it('no match shows the registry\'s string, and the live region says how many matched', async () => {
        const el = await mount();
        await setFilter(el, 'zzz');
        expect(shown(el)).toEqual([]);
        expect(el.querySelector('.pdx-nav-empty')?.textContent).toBe('No results');
        // As pdx-autocomplete announces it: nothing found is «No results», not «0 results».
        expect(live(el)?.textContent).toBe('No results');
        await setFilter(el, 'a');
        // The entries whose own label has an «a»: Data, Data grid, Calendário.
        expect(live(el)?.textContent).toBe('3 results available');
        expect(el.querySelector('.pdx-nav-empty')).toBeNull();
        await setFilter(el, 'home');
        expect(live(el)?.textContent, 'one match is singular').toBe('1 result available');
    });

    it('without a filter there is no live text and no empty state', async () => {
        const el = await mount();
        expect(live(el)?.textContent ?? '').toBe('');
        expect(el.querySelector('.pdx-nav-empty')).toBeNull();
    });
});
