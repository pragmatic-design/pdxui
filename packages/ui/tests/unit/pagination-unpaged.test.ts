// An unpaged source is one page (#1523).
//
// `pageSize: 0` is a source that does not cut pages, and pdx-data-grid makes one for every grid given
// plain `data`. pdx-pagination read its 0 as "unset" and paged by 10: "1–10 of 40" and four page
// buttons under a body drawing all 40 rows, and page 2 asked the source for a page it does not cut.
// It reads 0 as one page now; the grid hides the pager of an unpaged source unless
// `pagination-position` asks for it, and keeps its row count.
import { describe, it, expect, beforeEach } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/pagination/pdx-pagination.pdx';
import '../../src/data-grid/pdx-data-grid.pdx';

const ITEMS = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(20); };

beforeEach(cleanup);

describe('pdx-pagination over an unpaged source', () => {
    it('reads "1–40 of 40" and draws no page buttons', async () => {
        const el = document.createElement('pdx-pagination') as HTMLElement & { source: unknown };
        el.setAttribute('show-total', '');
        el.source = createDataSource({ data: ITEMS.slice(), pageSize: 0 });
        document.body.appendChild(el);
        await settle();
        expect(el.querySelector('[data-part="range"]')?.textContent).toBe('1–40 of 40');
        expect(el.querySelectorAll('[data-part="page"], .pdx-page-btn').length).toBe(0);
        expect(el.querySelector('[data-part="next"]')).toBeNull();
    });

    it('a source with no pageSize at all still pages by 10', async () => {
        const el = document.createElement('pdx-pagination') as HTMLElement & { total: number };
        el.setAttribute('show-total', '');
        el.total = 40;
        document.body.appendChild(el);
        await settle();
        expect(el.querySelector('[data-part="range"]')?.textContent).toBe('1–10 of 40');
    });
});

describe('pdx-data-grid with plain data', () => {
    it('draws its 40 rows and no pager, and keeps the row count', async () => {
        const grid = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        grid.columns = [{ field: 'name', header: 'Name' }];
        grid.data = ITEMS.slice();
        document.body.appendChild(grid);
        await settle();
        await settle();
        expect(grid.querySelectorAll('.pdx-dg-body [role="row"]').length).toBe(40);
        const pager = grid.querySelector('pdx-pagination') as HTMLElement | null;
        expect(!pager || pager.hidden, 'no pager over an unpaged grid').toBe(true);
        expect(grid.querySelector('.pdx-dg-footer-info')?.textContent).toContain('40');
    });

    it('pagination-position shows it all the same, as one page', async () => {
        const grid = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        grid.columns = [{ field: 'name', header: 'Name' }];
        grid.data = ITEMS.slice();
        grid.setAttribute('pagination-position', 'bottom');
        document.body.appendChild(grid);
        await settle();
        await settle();
        const pager = grid.querySelector('pdx-pagination') as HTMLElement;
        expect(pager.hidden).toBe(false);
        expect(pager.querySelector('[data-part="range"]')?.textContent).toBe('1–40 of 40');
    });
});
