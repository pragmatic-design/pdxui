// The showcase sidebar's search is pdx-nav-menu's `filter` (#1689). The sidebar filtered its entries
// by hand into a flat list, which lost the group an entry is in; it now binds its search to the menu,
// and the menu keeps the group above each match, open. This mounts the menu with the sidebar's real
// entries and reads the shell's binding from its source.

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, tick } from './helpers';
import { componentItems } from '../../../compiler/demo/showcase-new/nav-items';
import '../../src/nav-menu/pdx-nav-menu.pdx';

const APP = join(__dirname, '../../../compiler/demo/showcase-new/app.pdx');

// The menu loads the filter's code the first time a filter is set: a first load slower than a tick,
// as under the pre-push gate's load, left the menu unfiltered (#1998, as #1817 in nav-menu-filter).
// The module is loaded here first, so the menu's own import() resolves from the cache.
beforeAll(async () => {
    await import('../../src/nav-menu/nav-filter');
});

describe('the showcase sidebar search', () => {
    beforeEach(cleanup);

    it('binds the search to the menu, and filters nothing by hand', () => {
        const app = readFileSync(APP, 'utf8');
        expect(app).toMatch(/<pdx-nav-menu :items="currentItems" :filter="searchQuery"/);
        expect(app).not.toContain('_filterNavItems');
    });

    it('keeps the group of what it finds, open', async () => {
        const el = document.createElement('pdx-nav-menu');
        (el as any).items = componentItems;
        (el as any).filter = 'signature';
        document.body.appendChild(el);
        await tick(50);
        const keys = [...el.querySelectorAll<HTMLElement>('.pdx-nav-item')].map((e) => e.dataset.navKey);
        expect(keys).toContain('/components/signature-pad');
        const group = keys.find((k) => k !== '/components/signature-pad' && !k?.startsWith('/'));
        expect(group, 'the group of Signature Pad is drawn').toBeDefined();
        expect(el.querySelector(`[data-nav-key="${group}"]`)?.getAttribute('aria-expanded')).toBe('true');
        expect(el.querySelector('[data-nav-key="/components/signature-pad"] mark')?.textContent).toBe('Signature');
    });
});
