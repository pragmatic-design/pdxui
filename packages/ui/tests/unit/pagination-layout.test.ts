// pdx-pagination's `layout` (#1615): which parts the pager draws, in what order, and split into a
// start and an end group by one `|`.
//
// Without `layout` the pager is what it always was: the parts are the nav's own children, in the order
// below, recorded from the pager before `layout` existed. With it, `layout` alone decides: a part it
// does not name is not drawn, and an unknown name draws nothing.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { tick, whenUpgraded } from './helpers';
import '../../src/pagination/pdx-pagination.pdx';
import '../../src/data-grid/pdx-data-grid.pdx';

async function mount(attrs: string): Promise<HTMLElement> {
    const host = document.createElement('div');
    host.innerHTML = `<pdx-pagination ${attrs} total="100" page="1" page-size="10"></pdx-pagination>`;
    document.body.appendChild(host);
    await tick(20);
    await whenUpgraded(host.querySelector('.pdx-pagination-size'));
    return host;
}

const nav = (host: HTMLElement) => host.querySelector('[data-part="nav"]')!;
/** The data-part of each child of `el`, in DOM order. */
const parts = (el: Element) => [...el.children].map((c) => c.getAttribute('data-part'));

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-pagination layout', () => {
    it('without layout, the nav\'s children are today\'s parts in today\'s order', async () => {
        const host = await mount('show-total show-page-size show-edges');
        // 10 pages, on page 1: 1 2 … 10.
        expect(parts(nav(host))).toEqual([
            'range', 'size', 'first', 'prev', 'page', 'page', 'ellipsis', 'page', 'next', 'last',
        ]);
    });

    it('"size | prev pages next": the size select starts the start group, next ends the end group', async () => {
        const host = await mount('layout="size | prev pages next"');
        const start = nav(host).querySelector(':scope > [data-part="start"]')!;
        const end = nav(host).querySelector(':scope > [data-part="end"]')!;
        expect(parts(nav(host))).toEqual(['start', 'end']);
        expect(parts(start)).toEqual(['size']);
        expect(parts(end)).toEqual(['prev', 'page', 'page', 'ellipsis', 'page', 'next']);
        // Not named, so not drawn, whatever the boolean props default to (show-edges is true).
        expect(nav(host).querySelector('[data-part="first"], [data-part="last"], [data-part="range"]')).toBeNull();
    });

    it('without a "|", every part is in the start group', async () => {
        const host = await mount('layout="prev next position"');
        expect(parts(nav(host))).toEqual(['start']);
        expect(parts(nav(host).querySelector('[data-part="start"]')!)).toEqual(['prev', 'next', 'position']);
    });

    it('"total" draws the range text, as show-total does', async () => {
        const host = await mount('layout="total | prev next"');
        const range = nav(host).querySelector('[data-part="start"] > [data-part="range"]');
        expect(range?.textContent).toBe('1–10 of 100');
    });

    it('an unknown token draws nothing, and the dev build says so once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const host = await mount('layout="prev bogus next"');
        expect(parts(nav(host).querySelector('[data-part="start"]')!)).toEqual(['prev', 'next']);
        expect(warn.mock.calls.filter((c) => String(c[0]).includes('bogus'))).toHaveLength(1);
        warn.mockRestore();
    });

    it('pdx-data-grid passes pagination-layout to its pager', async () => {
        const grid = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        grid.paginationLayout = 'total | prev pages next';
        grid.paginationPosition = 'bottom';
        grid.data = [{ id: 1, name: 'Ada' }];
        grid.columns = [{ field: 'name', header: 'Name' }];
        document.body.appendChild(grid);
        await vi.waitFor(() => expect(grid.querySelector('pdx-pagination')).not.toBeNull());
        const pager = grid.querySelector('pdx-pagination') as HTMLElement & { layout?: string };
        expect(pager.layout).toBe('total | prev pages next');
    });
});
