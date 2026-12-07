// pdx-nav-menu loads its filter's code only when the filter is not empty (#1689).
//
// The filter brings the library's matcher (shared/text-match.ts) and the tree walk. Imported
// statically, every menu paid for them, a sidebar nobody searches included: the showcase's js and
// first-paint bytes grew by the filter alone. The module is mocked over its real self only to see
// WHEN it is loaded: its factory runs the first time something imports it, and not before.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

const loads = vi.hoisted(() => ({ n: 0 }));
vi.mock('../../src/nav-menu/nav-filter', async (importOriginal) => {
    loads.n++;
    return await importOriginal();
});

import '../../src/nav-menu/pdx-nav-menu.pdx';

const items = [
    { key: 'forms', label: 'Forms', children: [{ key: 'select', label: 'Select' }] },
    { key: 'home', label: 'Home' },
];

describe('pdx-nav-menu filter code', () => {
    beforeEach(cleanup);

    it('is not loaded by a menu without a filter, and is when the filter is set', async () => {
        const el = document.createElement('pdx-nav-menu');
        (el as any).items = items;
        document.body.appendChild(el);
        await tick(50);
        (el as any).filter = '   ';
        await tick(50);
        expect(loads.n, 'a menu without a filter (or a blank one) loaded the filter').toBe(0);

        (el as any).filter = 'sel';
        await vi.waitFor(() => expect(el.querySelector('mark')?.textContent).toBe('Sel'));
        expect(loads.n).toBe(1);
        const shown = [...el.querySelectorAll<HTMLElement>('.pdx-nav-item')].map((e) => e.dataset.navKey);
        expect(shown).toEqual(['forms', 'select']);
    });
});
