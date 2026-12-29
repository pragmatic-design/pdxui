import { createServer } from 'node:http';
import { test, expect, hydrated } from './fixture';
import { createDataSource, restTransport, pivotMatrix, pivotView, type PivotRequest, type PivotSlice } from '@pdxui/core';

test('keeps global pivot margins and filtered details coherent after a remote edit', async ({ page }) => {
    await page.goto('/components/pdx-pivot-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const grid = page.locator('app-demo-comp-pivot-grid-source pdx-data-grid');
    async function render(slice: PivotSlice) {
        await grid.evaluate((el, report) => {
            Object.assign(el, { source: null, columns: report.columns, data: report.rows, pinnedBottom: [report.totals] });
        }, slice);
        await expect(grid.getByRole('row').filter({ hasText: 'Total' }).filter({ has: page.getByRole('gridcell') })
            .getByRole('gridcell').nth(3)).toHaveText(String(slice.totals.t0));
    }
    const orders = [
        { id: 1, city: 'Paris', year: 2026, net: 8 },
        { id: 2, city: 'Rome', year: 2026, net: 4 },
        { id: 3, city: 'Paris', year: 2026, net: 10 },
        { id: 4, city: 'Paris', year: 2025, net: 90 },
    ];
    type Order = typeof orders[number];
    let writes = 0;
    const server = createServer(async (req, res) => {
        const url = new URL(req.url!, 'http://localhost');
        const params = url.searchParams;
        res.setHeader('content-type', 'application/json');
        if (req.method === 'PATCH' && url.pathname === '/orders/1') {
            let body = '';
            for await (const chunk of req) body += chunk;
            orders[0].net = JSON.parse(body).net;
            writes++;
            res.end(JSON.stringify(orders[0]));
            return;
        }
        const year = Number(params.get('year'));
        if (url.pathname === '/window') {
            let body = '';
            for await (const chunk of req) body += chunk;
            const { layout, options, range, having }: PivotRequest<Order> = JSON.parse(body);
            const matrix = pivotMatrix(orders.filter(o => o.year === year), layout, having);
            res.end(JSON.stringify(pivotView(matrix, options).slice(range)));
            return;
        }
        const data = orders.filter(o => o.year === year);
        if (url.pathname === '/orders') {
            res.end(JSON.stringify({ data: data.slice(0, 1), total: data.length }));
            return;
        }
        const p = pivotMatrix(data, { rows: ['city'], columns: ['year'], measures: ['net', { field: 'net', aggregate: 'avg' }] });
        res.end(JSON.stringify(url.pathname === '/report'
            ? pivotView(p).slice({ rowCount: 1 })
            : p.records(params.get('row')!, params.get('column')!)));
    });
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    try {
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('Expected TCP');
        const baseUrl = 'http://127.0.0.1:' + address.port;
        const pivot = page.locator('app-demo-comp-pivot-grid-source pdx-pivot-grid');
        const windows: PivotRequest<Order>[] = [];
        const amounts: number[][] = [];
        await page.exposeFunction('readReport', async (query: PivotRequest<Order>) => {
            windows.push(query);
            return (await fetch(baseUrl + '/window?year=2026', { method: 'POST', body: JSON.stringify(query) })).json();
        });
        await page.exposeFunction('readOriginals', async (row: string, column: string) => {
            const query = new URLSearchParams({ year: '2026', row, column });
            const records: Order[] = await (await fetch(baseUrl + '/detail?' + query)).json();
            amounts.push(records.map(o => o.net));
        });
        await pivot.evaluate(el => {
            const bridge = window as Window & typeof globalThis & {
                readReport(input: unknown): Promise<unknown>;
                readOriginals(row: string, column: string): Promise<void>;
            };
            Object.assign(el, { source: null, remote: (input: unknown) => bridge.readReport(input),
                layout: { rows: ['city'], columns: ['year'], measures: ['net', { field: 'net', aggregate: 'avg' }] } });
            el.addEventListener('pdx-request-detail', event => {
                const { rowId, columnId } = (event as CustomEvent<{ rowId: string; columnId: string }>).detail;
                void bridge.readOriginals(rowId, columnId);
            });
        });
        const sum = pivot.locator('[aria-rowindex="4"] [aria-colindex="4"]');
        const paris = pivot.locator('[aria-rowindex="2"] [aria-colindex="2"] button');
        await expect(sum).toHaveText('22');
        await paris.click();
        await expect.poll(() => amounts).toEqual([[8, 10]]);
        expect(windows.at(-1)?.range.rowCount).toBeLessThan(20);
        const { read, patch } = restTransport<Order>({ baseUrl: baseUrl + '/orders' });
        const source = createDataSource<Order>({ transport: { read, patch }, autoLoad: false, pageSize: 1, params: { year: 2026 } });
        const report = async (): Promise<PivotSlice> => (await fetch(baseUrl + '/report?year=2026')).json();
        const details = async (slice: PivotSlice): Promise<Order[]> => {
            const query = new URLSearchParams({ year: '2026', row: slice.rows[0].id, column: slice.columns[1].bandId! });
            return (await fetch(baseUrl + '/detail?' + query)).json();
        };
        await source.refresh();
        expect(pivotMatrix(source, { measures: ['net'] }).scope).toBe('loaded');
        const before = await report();
        await render(before);
        expect(before.rows).toHaveLength(1);
        expect(before.rowCount).toBe(2);
        expect(before.totals.t0).toBe(22);
        expect((await details(before)).map(o => o.id)).toEqual([1, 3]);
        source.update({ ...source.data()[0], net: 16 });
        await source.sync();
        await source.refresh();
        expect(source.error()).toBeNull();
        expect(writes).toBe(1);
        await pivot.evaluate(el => (el as HTMLElement & { refresh(): void }).refresh());
        await expect(sum).toHaveText('30');
        await expect(paris).toHaveText('26');
        await paris.click();
        await expect.poll(() => amounts).toEqual([[8, 10], [16, 10]]);
        const after = await report();
        await render(after);
        expect(source.data()[0].net).toBe(16);
        expect(after.totals.t0).toBe(30);
        expect(after.totals.t1).toBe(10);
        expect(after.rows[0].c0).toBe(26);
        expect((await details(after)).map(o => o.net)).toEqual([16, 10]);
    } finally {
        await new Promise<void>((resolve, reject) => {
            server.close(err => err ? reject(err) : resolve());
            server.closeAllConnections();
        });
    }
});
