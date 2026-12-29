import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDataSource, pivotMatrix, pivotView, registerComponentStrings } from '@pdxui/core';
import { pivotWidths } from '../../src/pivot-grid/pivot-widths';
import { cleanup, tick } from './helpers';
import '../../src/pivot-grid/pdx-pivot-grid.pdx';

const items = [
    { id: 1, region: 'North', store: 'Lyon', quarter: 'Q1', amount: 40 },
    { id: 2, region: 'North', store: 'Nice', quarter: 'Q1', amount: 60 },
    { id: 3, region: 'South', store: 'Rome', quarter: 'Q2', amount: 0 },
];
const layout = { rows: ['region', 'store'], columns: ['quarter'], measures: ['amount', { aggregate: 'count' }] };
function mount() {
    const grid = Object.assign(document.createElement('pdx-pivot-grid'), {
        data: items, layout, configurable: true, labels: ['Sales', 'Orders'], label: 'Revenue',
    });
    document.body.append(grid);
    return grid;
}

describe('pdx-pivot-grid', () => {
    afterEach(cleanup);

    it('round-trips an isolated report state including collapsed axes, filters and widths', async () => {
        const grid = Object.assign(mount(), { sort: [{ field: 'label', dir: 'desc' }], frozenColumns: ['0:[]'],
            hiddenColumns: ['1:[]'], columnWidths: { '0:[]': 205 }, searchTerm: 'North' });
        await tick();
        grid.querySelector<HTMLButtonElement>('[role=rowheader] button')!.click();
        await tick();
        const api = grid as typeof grid & { getState(): object; applyState(value: object): void };
        const saved = JSON.parse(JSON.stringify(api.getState()));
        expect(saved.collapsedRows).toEqual(['["North"]']);
        expect(saved.searchTerm).toBe('North');
        Object.assign(grid, { layout: {}, sort: [], columnWidths: {}, searchTerm: '' });
        await tick();
        api.applyState(saved);
        await tick();
        expect(api.getState()).toEqual(saved);
        saved.columnWidths['0:[]'] = 300;
        expect(grid.columnWidths['0:[]']).toBe(205);
        expect(grid.querySelector('[role=rowheader] button')?.getAttribute('aria-expanded')).toBe('false');
        expect(() => api.applyState({ version: 99 })).toThrow();
    });

    it('keeps measure labels aligned when adding and moving an average', async () => {
        const grid = mount();
        await tick();
        grid.querySelector<HTMLButtonElement>('.pdx-pivot-tools button')!.click();
        await tick();
        const option = grid.querySelector<HTMLSelectElement>('[aria-label="Add measure"]')!;
        expect(option).toBeTruthy();
        const avg = [...option.options].find(o => o.textContent?.includes('Average'))!;
        option.value = avg.value;
        option.dispatchEvent(new Event('change'));
        await tick();
        expect(grid.querySelector('[title="Q1 · amount (Average)"]')).toBeTruthy();
        expect(grid.querySelector('[aria-rowindex="2"] [aria-colindex="4"]')?.textContent?.trim()).toBe('50');
        grid.querySelector<HTMLButtonElement>('[aria-label="Move earlier amount (Average)"]')!.click();
        await tick();
        expect(grid.querySelector('[aria-colindex="3"]')?.getAttribute('title')).toBe('Q1 · amount (Average)');
        expect(grid.querySelector('[aria-colindex="4"]')?.getAttribute('title')).toBe('Q1 · Orders');
    });

    it('does not finish a remote export after unmounting', async () => {
        const view = pivotView(pivotMatrix(items, { rows: ['region'] }));
        const reads: AbortSignal[] = [];
        const remote = (_query: unknown, signal: AbortSignal) => {
            reads.push(signal);
            return reads.length === 1 ? Promise.resolve(view.slice()) : new Promise<never>(() => {});
        };
        const grid = Object.assign(document.createElement('pdx-pivot-grid'), { remote, exportable: true });
        document.body.append(grid);
        await tick();
        grid.querySelector<HTMLButtonElement>('.pdx-pivot-tools button')!.click();
        await tick();
        expect(reads.length).toBe(2);
        grid.remove();
        await tick();
        expect(reads[1].aborted).toBe(true);
    });

    it('retains the previous window at its actual indices during a remote scroll', async () => {
        const layout = { rows: ['region'], columns: ['quarter'], measures: ['amount'] } as const;
        const data = Array.from({ length: 60 }, (_, i) => ({ ...items[0], region: 'Depot ' + String(i).padStart(2, '0') }));
        const view = pivotView(pivotMatrix(data, layout));
        const pending: (() => void)[] = [];
        const remote = ({ range }: { range: Parameters<typeof view.slice>[0] }) =>
            new Promise(resolve => pending.push(() => resolve(view.slice(range))));
        const grid = Object.assign(document.createElement('pdx-pivot-grid'), { layout, remote, maxHeight: 180 });
        document.body.append(grid);
        await tick();
        pending.shift()!();
        await tick();
        const table = grid.querySelector<HTMLElement>('[role=grid]')!;
        const row = () => table.querySelector('[aria-rowindex="2"] [role=rowheader]');
        expect(row()?.textContent).toContain('Depot 00');
        table.scrollTop = 132;
        table.dispatchEvent(new Event('scroll'));
        await tick();
        expect(pending.length).toBe(1);
        expect(table.getAttribute('data-loading')).toBe('refresh');
        expect(row()?.textContent).toContain('Depot 00');
        pending.shift()!();
        await tick();
        expect(table.querySelector('[aria-rowindex="4"] [role=rowheader]')?.textContent).toContain('Depot 02');
        Object.assign(grid, { searchTerm: 'other' });
        await tick();
        expect(table.querySelector('[role=rowheader]')).toBeNull();
    });

    it('requests remote slices, ignores stale replies and aborts on disconnect', async () => {
        const view = pivotView(pivotMatrix(items, { rows: ['region'], columns: ['quarter'], measures: ['amount'] }));
        const reads: { signal: AbortSignal; resolve: (slice: ReturnType<typeof view.slice>) => void }[] = [];
        const remote = vi.fn((_query: unknown, signal: AbortSignal) =>
            new Promise<ReturnType<typeof view.slice>>(resolve => reads.push({ signal, resolve })));
        const grid = Object.assign(document.createElement('pdx-pivot-grid'), {
            layout: { rows: ['region'], columns: ['quarter'], measures: ['amount'] }, remote,
        });
        document.body.append(grid);
        await tick();
        expect(reads.length).toBe(1);
        Object.assign(grid, { searchTerm: 'North' });
        await tick();
        expect(reads[0].signal.aborted).toBe(true);
        expect(remote.mock.calls[1][0]).toMatchObject({ searchTerm: 'North', range: { rowStart: 0, columnStart: 0 } });
        reads[1].resolve(view.slice());
        await tick();
        reads[0].resolve({ ...view.slice(), rows: [], rowCount: 0 });
        await tick();
        expect(grid.querySelector('[role=grid]')?.getAttribute('aria-rowcount')).toBe('4');
        expect(grid.querySelector('[role=rowheader]')?.textContent?.trim()).toBe('North');
        Object.assign(grid, { searchTerm: 'South' });
        await tick();
        grid.remove();
        await tick();
        expect(reads.at(-1)?.signal.aborted).toBe(true);
    });

    it('locates both sides of each variable boundary, including the total and the minimum clamp', () => {
        const view = pivotView(pivotMatrix(items, { rows: ['region'], columns: ['quarter'], measures: ['amount'] }));
        const tracks = pivotWidths(view, 3, 152, { '0:["Q1"]': 207, '0:["Q2"]': 1, '0:[]': NaN });
        expect([0, 1, 2, 3].map(tracks.offset)).toEqual([0, 207, 313, 465]);
        expect([0, 206.5, 207, 312, 313, 464.9].map(tracks.locate)).toEqual([0, 0, 1, 1, 2, 2]);
        expect(tracks.pair(0, 200)).toEqual([207, 106]);
        expect(tracks.pair(0, -200)).toEqual([106, 207]);
    });

    it('keeps projected header, drill and value coordinates together when a total moves first', async () => {
        const grid = mount();
        Object.assign(grid, { frozenColumns: ['1:[]', '1:[]', '0:["missing"]'], hiddenColumns: ['0:["Q1"]'] });
        await tick();
        const titles = () => [...grid.querySelectorAll('[role=columnheader]')].slice(1).map(el => el.getAttribute('title'));
        expect(titles()).toEqual(['Total · Orders', 'Q1 · Orders', 'Q2 · Sales', 'Q2 · Orders', 'Total · Sales']);
        const drill = vi.fn();
        grid.addEventListener('pdx-drill', drill);
        grid.querySelector<HTMLButtonElement>('[role=gridcell] button')!.click();
        expect(drill.mock.calls[0][0].detail).toMatchObject({ columnId: '[]', measure: 1, records: items.slice(0, 2) });
        grid.data = items.slice(2);
        await tick();
        expect(titles()).toEqual(['Total · Orders', 'Q2 · Sales', 'Q2 · Orders', 'Total · Sales']);
    });

    it('sizes two measures by stable path and resets them after a change of records', async () => {
        const grid = mount();
        await tick();
        const press = (key: string) => grid.querySelector('[aria-colindex="2"] .pdx-pivot-sort')!
            .dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, cancelable: true, bubbles: true }));
        expect(press('ArrowRight')).toBe(true);
        const changes = vi.fn();
        const resized = vi.fn();
        grid.addEventListener('pdx-column-resize', resized);
        grid.addEventListener('column-widths-change', changes);
        Object.assign(grid, { resizable: true });
        await tick();
        expect(press('ArrowRight')).toBe(false);
        await tick();
        const widths = { '0:["Q1"]': 162, '1:["Q1"]': 142 };
        expect(Reflect.get(grid, 'columnWidths')).toEqual(widths);
        expect(changes).toHaveBeenCalledTimes(1);
        expect(resized.mock.calls[0][0].detail).toEqual({ field: '0:["Q1"]', width: 162, columnWidths: widths });
        grid.data = items.slice(2);
        await tick();
        expect(Reflect.get(grid, 'columnWidths')).toEqual(widths);
        grid.data = items;
        await tick();
        press('Home');
        await tick();
        expect(Reflect.get(grid, 'columnWidths')).toEqual({});
        expect(changes).toHaveBeenCalledTimes(2);
        expect(resized).toHaveBeenCalledTimes(1);
    });

    it('can collapse a subtotal, inspect original records and transfer a dimension', async () => {
        const grid = mount();
        await tick();
        expect(grid.querySelector('[role=grid]')?.getAttribute('aria-label')).toBe('Revenue');
        const rows = () => [...grid.querySelectorAll('[role=rowheader]')].map(e => e.textContent?.trim());
        expect(rows()).toContain('North / Lyon');
        const drill = vi.fn();
        grid.addEventListener('pdx-drill', drill);
        grid.querySelector<HTMLButtonElement>('[role=gridcell] button')!.click();
        expect(drill.mock.calls[0][0].detail.records).toEqual(items.slice(0, 2));
        const collapse = grid.querySelector<HTMLButtonElement>('[role=rowheader] button')!;
        collapse.click();
        await tick();
        expect(rows()).not.toContain('North / Lyon');
        expect(grid.querySelector('[role=rowheader] button')?.getAttribute('aria-expanded')).toBe('false');
        grid.querySelector<HTMLButtonElement>('[data-part=toolbar] button')!.click();
        await tick();
        grid.querySelector<HTMLButtonElement>('[data-move="store"]')!.click();
        await tick();
        expect(grid.layout.columns).toEqual(['quarter', 'store']);
        expect(layout.columns).toEqual(['quarter']);
        expect(grid.textContent).toContain('Q1 / Lyon');
    });

    it('uses the live page, follows edits, releases a replaced source and falls back to data', async () => {
        const grid = mount();
        const a = createDataSource({ data: items.slice(), pageSize: 1, autoLoad: false });
        const b = createDataSource({ data: items.slice(), pageSize: 0, autoLoad: false });
        await a.refresh();
        await b.refresh();
        Object.assign(grid, { source: a });
        await tick();
        expect(grid.textContent).toContain('Loaded');
        expect(grid.textContent).not.toContain('Nice');
        Object.assign(grid, { source: b });
        b.update({ ...items[1], store: 'Paris' });
        await tick();
        expect(grid.textContent).toContain('Paris');
        expect(grid.textContent).not.toContain('Loaded');
        a.update({ ...items[0], store: 'Prague' });
        await tick();
        expect(grid.textContent).not.toContain('Prague');
        Object.assign(grid, { source: null });
        await tick();
        expect(grid.textContent).toContain('Nice');
        grid.remove();
        await b.refresh();
        expect(b.error()).toBeNull();
    });

    it('orders sibling groups by measure, toggles with Shift and leaves raw records in input order', async () => {
        const grid = mount();
        await tick();
        const header = () => grid.querySelector<HTMLElement>('[role=columnheader][aria-colindex="6"]')!;
        const label = () => grid.querySelector<HTMLElement>('[role=rowheader]')!.textContent;
        const click = () => header().querySelector('button')!.click();
        click();
        await tick();
        expect(header().getAttribute('aria-sort')).toBe('ascending');
        expect(label()).toContain('South');
        grid.querySelector('[role=columnheader] button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
        await tick();
        expect(Reflect.get(grid, 'sort')).toHaveLength(2);
        click();
        await tick();
        expect(header().getAttribute('aria-sort')).toBe('descending');
        expect(label()).toContain('North');
        click();
        await tick();
        expect(Reflect.get(grid, 'sort')).toEqual([]);
        expect(grid.data.map(r => r.id)).toEqual([1, 2, 3]);
    });

    it('combines quick search with local filters before totals and restores the filtered set', async () => {
        const grid = mount();
        expect(grid.querySelector('input[type=search]')).toBeNull();
        Object.assign(grid, { search: true, searchTerm: 'north', filter: [{ field: 'amount', operator: 'gte', value: 40 }] });
        await tick();
        const input = grid.querySelector<HTMLInputElement>('input[type=search]')!;
        expect(input.value).toBe('north');
        expect(grid.textContent).not.toContain('Rome');
        expect(grid.textContent).toContain('Lyon');
        input.value = ' niCe ';
        input.dispatchEvent(new Event('input'));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await tick();
        expect(grid.textContent).not.toContain('Lyon');
        expect(grid.querySelector('.pdx-pivot-total [data-margin]')?.textContent?.trim()).toBe('60');
        expect(Reflect.get(grid, 'searchTerm')).toBe('niCe');
        Object.assign(grid, { searchTerm: '' });
        await tick();
        expect(input.value).toBe('');
        expect(grid.textContent).toContain('Lyon');
        expect(grid.textContent).not.toContain('Rome');
    });

    it('issues one query after composition and cancels pending searches on rebind and removal', async () => {
        const hidden = { field: 'account', operator: 'eq', value: 'A' } as const;
        const requests: unknown[] = [];
        const source = createDataSource<typeof items[number]>({
            filter: [hidden], autoLoad: false,
            transport: { async read(query) {
                requests.push(query.filter);
                return { data: items, total: items.length };
            } },
        });
        const grid = mount();
        Object.assign(grid, { source, search: true, searchFields: ['store'] });
        await tick();
        const input = grid.querySelector<HTMLInputElement>('input[type=search]')!;
        const type = (value: string) => {
            input.value = value;
            input.dispatchEvent(new Event('input'));
        };
        vi.useFakeTimers();
        try {
            type('r');
            input.dispatchEvent(new Event('compositionstart'));
            type('ro');
            await vi.advanceTimersByTimeAsync(500);
            expect(requests).toEqual([]);
            input.dispatchEvent(new Event('compositionend'));
            type('rom');
            await vi.advanceTimersByTimeAsync(250);
            type('rome');
            await vi.advanceTimersByTimeAsync(299);
            expect(requests).toEqual([]);
            await vi.advanceTimersByTimeAsync(1);
            expect(requests).toEqual([[hidden, { logic: 'or', filters: [{ field: 'store', operator: 'contains', value: 'rome' }] }]]);
            type('old');
            const other = createDataSource(items);
            Object.assign(grid, { source: other });
            await vi.advanceTimersByTimeAsync(500);
            expect(other.search()).toBe('');
            expect(input.value).toBe('');
            other.setSearch('North', ['region']);
            await vi.advanceTimersByTimeAsync(0);
            expect(input.value).toBe('North');
            type('late');
            grid.remove();
            await vi.advanceTimersByTimeAsync(500);
            expect(other.search()).toBe('North');
            expect(requests).toHaveLength(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps strict keys in single-choice fields and includes missing keys in the blank band', async () => {
        const grid = mount();
        Object.assign(grid, { columnMenu: true, filterable: true, fields: [{ field: 'quarter', filterSet: true, multiple: false }],
            data: [1, '1', null, undefined].map((quarter, i) => ({ ...items[0], id: i, quarter })) });
        await tick();
        async function keep(index: number) {
            grid.querySelector<HTMLButtonElement>('[aria-colindex="' + index + '"] [aria-haspopup="menu"]')!.click();
            await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeTruthy());
            const item = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')]
                .find(item => item.textContent?.startsWith('Keep only'));
            item!.click();
            await tick();
        }
        await keep(2);
        expect(Reflect.get(grid, 'filter')).toEqual([{ field: 'quarter', operator: 'eq', value: 1 }]);
        Object.assign(grid, { filter: [] });
        await tick();
        await keep(6);
        expect(Reflect.get(grid, 'filter')).toEqual([{ field: 'quarter', operator: 'isnull', value: null }]);
        expect(grid.querySelector('[aria-label="Total · Total · Orders · 2"]')).toBeTruthy();
    });

    it('omits equality for a restricted field and cancels opening on Escape during import', async () => {
        const grid = mount();
        Object.assign(grid, { columnMenu: true, filterable: true,
            fields: [{ field: 'quarter', filterSet: true, filterOperators: ['neq'] }] });
        await tick();
        const trigger = grid.querySelector<HTMLButtonElement>('[aria-colindex="2"] [aria-haspopup="menu"]')!;
        trigger.click();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await vi.dynamicImportSettled();
        await tick();
        expect(document.querySelector('[role=menu]')).toBeNull();
        trigger.click();
        await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeTruthy());
        expect(document.querySelector('[role=menu]')!.textContent).not.toContain('Keep only');
    });

    it('restores a distinct dimension as one typed value even when its label contains a separator', async () => {
        const { filterToState } = await import('../../src/shared/filter-state');
        const { stateToFilter } = await import('../../src/shared/filter-popover');
        for (const value of ['a|b', 0, false]) {
            const filter = { field: 'quarter', operator: 'eq', value } as const;
            const state = filterToState(filter, { field: 'quarter', label: 'Quarter', type: 'text', setFilter: true })!;
            expect(state.selected?.map(item => item.value)).toEqual([value]);
            expect(stateToFilter('quarter', state)).toEqual(filter);
        }
    });

    it('keeps report-only group conditions independent of the DataSource, including drill and reset', async () => {
        const grid = mount();
        const source = createDataSource(items);
        const change = vi.spyOn(source, 'setFilter');
        Object.assign(grid, { source, filterable: true, columnMenu: true,
            having: [{ field: '0:[]', operator: 'gte', value: 50 }] });
        await tick();
        const drill = vi.fn();
        grid.addEventListener('pdx-drill', drill);
        const total = () => grid.querySelector<HTMLButtonElement>('[aria-label="Total · Total · Sales · 60"]');
        expect(total()).toBeTruthy();
        total()!.click();
        expect(drill.mock.calls[0][0].detail.records).toEqual([items[1]]);
        expect(grid.querySelectorAll('[role=rowheader]')).toHaveLength(3);
        const clear = [...grid.querySelectorAll<HTMLButtonElement>('[data-part=toolbar] button')]
            .find(button => button.textContent?.includes('Clear group filters'))!;
        clear.click();
        await tick();
        expect(Reflect.get(grid, 'having')).toEqual([]);
        expect(grid.querySelectorAll('[role=rowheader]')).toHaveLength(6);
        expect(grid.querySelector('[aria-label="Total · Total · Sales · 100"]')).toBeTruthy();
        expect(change).not.toHaveBeenCalled();
    });

    it('offers typed distinct values to the filter builder with an array, even after filtering', async () => {
        const grid = mount();
        Object.assign(grid, { filterable: true, fields: [{ field: 'quarter', filterSet: true }],
            filter: [{ field: 'quarter', operator: 'eq', value: 'Q2' }] });
        await tick();
        grid.querySelectorAll<HTMLButtonElement>('[data-part=toolbar] button')[1].click();
        await vi.waitFor(() => expect(grid.querySelector('pdx-filter-builder')).toBeTruthy());
        const source = Reflect.get(grid.querySelector('pdx-filter-builder')!, 'source');
        expect(await source?.distinctValues('quarter')).toEqual(['Q1', 'Q2']);
    });

    it('filters a nested column path once with typed keys and clears just the path', async () => {
        const grid = mount();
        const hidden = { field: 'account', operator: 'eq', value: 'mine' } as const;
        const source = createDataSource(items.map((r, i) => ({ ...r, account: 'mine', year: i === 1 ? 2025 : 2026 })));
        source.setFilter([hidden]);
        Object.assign(grid, { source, columnMenu: true, filterable: true,
            layout: { ...layout, columns: ['year', 'quarter'] } });
        await tick();
        const open = async () => {
            const trigger = grid.querySelector<HTMLButtonElement>('[aria-colindex="4"] [aria-haspopup="menu"]')!;
            trigger.click();
            await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeTruthy());
        };
        const command = (label: string) => [...document.querySelectorAll<HTMLElement>('[role=menuitem]')]
            .find(item => item.textContent === label)!;
        const change = vi.spyOn(source, 'setFilter');
        await open();
        command('Keep only 2026 / Q1').click();
        await tick();
        expect(change).toHaveBeenCalledTimes(1);
        expect(source.filter()).toEqual([hidden, { field: 'year', operator: 'eq', value: 2026 },
            { field: 'quarter', operator: 'eq', value: 'Q1' }]);
        expect(source.data().map(r => r.id)).toEqual([1]);
        await open();
        command('Clear column filters').click();
        await tick();
        expect(change).toHaveBeenCalledTimes(2);
        expect(source.filter()).toEqual([hidden]);
        expect(source.data()).toHaveLength(3);
    });

    it('opens the cell menu only on values and dismisses it when the record set changes', async () => {
        const grid = mount();
        await tick();
        const open = (cell: Element) => cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        const first = grid.querySelector('[role=gridcell] button')!;
        expect(open(first)).toBe(true);
        Object.assign(grid, { cellMenu: true, copyable: false });
        await tick();
        const missing = [...grid.querySelectorAll('[role=gridcell]')].find(cell => !cell.querySelector('button'))!;
        expect(open(missing)).toBe(true);
        expect(open(first)).toBe(false);
        await vi.waitFor(() => expect(document.querySelector('[role=menuitem]')?.textContent).toBe('View records'));
        expect(document.querySelectorAll('[role=menuitem]')).toHaveLength(1);
        grid.data = items.slice(2);
        await tick();
        expect(document.querySelector('[role=menu]')).toBeNull();
    });

    it('offers retry without an empty total after a failed first load', async () => {
        let reads = 0;
        const source = createDataSource<typeof items[number]>({ autoLoad: false, transport: { async read() {
            if (++reads === 1) throw new Error('test unavailable');
            return { data: items, total: items.length };
        } } });
        const grid = mount();
        Object.assign(grid, { source });
        await source.refresh();
        await tick();
        const retry = grid.querySelector<HTMLButtonElement>('[role=alert] button')!;
        expect(retry).toBeTruthy();
        expect(grid.querySelector('[role=gridcell]')).toBeNull();
        expect(grid.querySelector('[role=status]')?.textContent?.trim()).toBe('');
        retry.click();
        await vi.waitFor(() => expect(grid.textContent).toContain('Lyon'));
        expect(grid.querySelector('[role=alert]')).toBeNull();
        expect(reads).toBe(2);
        source.dispose();
    });

    it('shows a skeleton instead of a zero total during initial load and retains rows during refresh', async () => {
        let deliver!: (value: { data: typeof items; total: number }) => void;
        const source = createDataSource<typeof items[number]>({
            autoLoad: false, transport: { read: () => new Promise<{ data: typeof items; total: number }>(resolve => { deliver = resolve; }) },
        });
        const grid = mount();
        Object.assign(grid, { source });
        const first = source.refresh();
        await tick();
        expect(grid.querySelector('[role=grid]')?.getAttribute('aria-busy')).toBe('true');
        expect(grid.querySelector('[data-loading=skeleton]')).toBeTruthy();
        expect(grid.querySelector('[role=gridcell]')).toBeNull();
        deliver({ data: items, total: items.length });
        await first;
        await tick();
        expect(grid.querySelector('[data-loading]')).toBeNull();
        const again = source.refresh();
        await tick();
        expect(grid.querySelector('[data-loading=refresh]')).toBeTruthy();
        expect(grid.textContent).toContain('Lyon');
        deliver({ data: items.slice(2), total: 1 });
        await again;
        await tick();
        expect(grid.textContent).not.toContain('Lyon');
        expect(grid.querySelector('[data-loading]')).toBeNull();
        source.dispose();
    });

    it('uses the declared row label and opens the same commands from a header context click only when enabled', async () => {
        const grid = mount();
        Object.assign(grid, { fields: [{ field: 'region', label: 'Area' }] });
        await tick();
        const header = grid.querySelector<HTMLElement>('[role=columnheader]')!;
        const open = () => header.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        expect(open()).toBe(true);
        Object.assign(grid, { columnMenu: true });
        await tick();
        expect(open()).toBe(false);
        await vi.waitFor(() => expect(document.querySelector('[role=menu]')?.getAttribute('aria-label')).toBe('Area / store'));
    });

    it('keeps the menu open as a lazy editor registers strings, but closes on column changes', async () => {
        const grid = mount();
        Object.assign(grid, { columnMenu: true });
        await tick();
        const trigger = grid.querySelector<HTMLButtonElement>('[aria-colindex="2"] [aria-haspopup="menu"]')!;
        trigger.click();
        await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeTruthy());
        registerComponentStrings('test-pivot-editor', { apply: 'Apply' });
        await tick();
        expect(document.querySelector('[role=menu]')).toBeTruthy();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        Object.assign(grid, { layout: { ...layout, columns: ['store'] } });
        await tick();
        expect(document.querySelector('[role=menu]')).toBeNull();
    });

    it('keeps the menu out of a plain report and closes it on removal or changed fields', async () => {
        const grid = mount();
        await tick();
        const trigger = () => grid.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]');
        const menu = () => document.querySelector('[role=menu]');
        expect(trigger()).toBeNull();
        Object.assign(grid, { columnMenu: true });
        await tick();
        trigger()!.click();
        await vi.waitFor(() => expect(menu()).toBeTruthy());
        Object.assign(grid, { layout: { ...layout, rows: ['store'] } });
        await tick();
        expect(menu()).toBeNull();
        trigger()!.click();
        await vi.waitFor(() => expect(menu()).toBeTruthy());
        grid.remove();
        await tick();
        expect(menu()).toBeNull();
    });

    it('filters records before grouping and clears filters without mutating data', async () => {
        const grid = mount();
        Object.assign(grid, { filterable: true, filter: [{ field: 'amount', operator: 'gte', value: 50 }] });
        await tick();
        expect(grid.textContent).not.toContain('Lyon');
        expect(grid.querySelector('.pdx-pivot-total [data-margin]')?.textContent?.trim()).toBe('60');
        Object.assign(grid, { filter: [] });
        await tick();
        expect(grid.textContent).toContain('Lyon');
        expect(grid.querySelector('.pdx-pivot-total [data-margin]')?.textContent?.trim()).toBe('100');
        expect(grid.data).toHaveLength(3);
    });

    it('sends one remote query per filter edit, preserving constraints owned by another view', async () => {
        const hidden = { field: 'account', operator: 'eq', value: 'A' } as const;
        const requests: unknown[] = [];
        const source = createDataSource<typeof items[number]>({
            filter: [hidden], autoLoad: false,
            transport: { async read(query) {
                requests.push(query.filter);
                return { data: items, total: items.length };
            } },
        });
        await source.refresh();
        const grid = mount();
        Object.assign(grid, { source, fields: [{ field: 'store' }], filterable: true });
        await tick();
        grid.querySelectorAll<HTMLButtonElement>('[data-part=toolbar] button')[1].click();
        await vi.waitFor(() => expect(grid.querySelector('pdx-filter-builder')).toBeTruthy());
        const edit = (value: unknown[]) => grid.querySelector('pdx-filter-builder')!
            .dispatchEvent(new CustomEvent('value-change', { bubbles: true, detail: { value } }));
        expect(requests).toEqual([[hidden]]);
        const store = { field: 'store', operator: 'eq', value: 'Rome' };
        edit([store]);
        await tick();
        expect(requests).toEqual([[hidden], [hidden, store]]);
        edit([]);
        await tick();
        expect(requests).toEqual([[hidden], [hidden, store], [hidden]]);
    });

    it('keeps a selection when captions change and clears it when siblings move', async () => {
        const grid = mount();
        Object.assign(grid, { cellSelection: true });
        await tick();
        const cell = () => grid.querySelector('[aria-rowindex="2"] [aria-colindex="2"]')!;
        cell().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0 }));
        document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
        await tick();
        expect(cell().getAttribute('aria-selected')).toBe('true');
        grid.labels = ['Amount', 'Quantity'];
        await tick();
        expect(cell().getAttribute('aria-selected')).toBe('true');
        Object.assign(grid, { sort: [{ field: 'label', dir: 'desc' }] });
        await tick();
        expect(cell().getAttribute('aria-selected')).toBeNull();
    });

    it('extends the pointer rectangle on Shift, ignores another pointer and releases a cancelled drag', async () => {
        const grid = mount();
        Object.assign(grid, { cellSelection: true });
        await tick();
        const cell = (r: number, c: number) => grid.querySelector('[aria-rowindex="' + r + '"] [aria-colindex="' + c + '"]')!;
        const pointer = (type: string, id = 1, shift = false) => new PointerEvent(type, { bubbles: true, pointerId: id, shiftKey: shift, button: 0 });
        const count = () => grid.querySelectorAll('[aria-selected=true]').length;
        cell(2, 2).dispatchEvent(pointer('pointerdown'));
        cell(3, 3).dispatchEvent(pointer('pointerover', 2));
        await tick();
        expect(count()).toBe(1);
        cell(3, 3).dispatchEvent(pointer('pointerover'));
        await tick();
        expect(count()).toBe(4);
        document.dispatchEvent(pointer('pointercancel'));
        cell(4, 4).dispatchEvent(pointer('pointerover'));
        await tick();
        expect(count()).toBe(4);
        cell(4, 4).dispatchEvent(pointer('pointerdown', 1, true));
        await tick();
        expect(count()).toBe(9);
        const box = grid.querySelector('[role=grid]')!;
        grid.remove();
        expect(box.hasAttribute('data-ranging')).toBe(false);
    });

    it('retries failed reads without losing the source or starting an implicit request', async () => {
        let calls = 0;
        const source = createDataSource<typeof items[number]>({
            autoLoad: false, transport: { async read() {
                if (++calls === 1) throw new Error('unavailable');
                return { data: items, total: items.length };
            } },
        });
        const grid = mount();
        Object.assign(grid, { source });
        await tick();
        expect(calls).toBe(0);
        await source.refresh();
        await tick();
        grid.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
        await tick();
        expect(grid.querySelector('[role=alert]')).toBeNull();
        expect(calls).toBe(2);
        expect(grid.textContent).toContain('Nice');
    });
});
