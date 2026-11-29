// A small pdx-chart keeps room for its plot beside its legend (#1529).
//
// On the showcase's chart-advanced page a 340px chart with its legend on the right drew the plot in a
// strip about 70px wide: the legend, a DOM row of buttons beside the canvas, laid its items side by
// side and took more than half the width. Beside the plot the legend is now a column of items, and it
// moves under the plot where even so the plot would keep less than half the width. Measured in a
// browser, on the canvas's box against the chart's.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const DATA = Array.from({ length: 12 }, (_, i) => ({ month: `M${i + 1}`, revenue: 4000 + i * 500, profit: 1000 + i * 300 }));

/** Mount a line chart of two series, `width` × 220, its legend at `position`, its series named `names`. */
async function mount(page: Page, width: number, position: string, names: string): Promise<void> {
    await loadMarkup(page, '<pdx-chart></pdx-chart>');
    await page.evaluate(({ width, position, names, data }) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = `${width}px`;
        const chart = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        chart.type = 'line';
        chart.data = data;
        chart.xField = 'month';
        chart.yField = 'revenue,profit';
        chart.seriesNames = names;
        chart.legendPosition = position;
        chart.height = '220px';
        f.appendChild(chart);
        document.body.appendChild(f);
    }, { width, position, names, data: DATA });
    await expect(page.locator('#f .pdx-chart-legend-item')).toHaveCount(2);
}

/** The canvas box's share of the chart, across and down; and whether the legend is under the canvas. */
async function read(page: Page): Promise<{ across: number; down: number; legendUnder: boolean }> {
    return page.locator('#f pdx-chart').evaluate((chart) => {
        const box = chart.querySelector('.pdx-chart-canvas')!.getBoundingClientRect();
        const legend = chart.querySelector('.pdx-chart-legend')!.getBoundingClientRect();
        const all = chart.getBoundingClientRect();
        return { across: box.width / all.width, down: box.height / all.height, legendUnder: legend.top >= box.bottom - 1 };
    });
}

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=chart-legend-room'); });

test('340px, legend right: the plot keeps at least half the width', async ({ page }) => {
    await mount(page, 340, 'right', 'Revenue,Profit');
    await expect.poll(async () => (await read(page)).across).toBeGreaterThanOrEqual(0.5);
});

test('340px, legend at the bottom: the plot keeps at least half the height', async ({ page }) => {
    await mount(page, 340, 'bottom', 'Revenue,Profit');
    await expect.poll(async () => (await read(page)).down).toBeGreaterThanOrEqual(0.5);
});

// Long names wrap, so a legend beside a 240px plot narrows and stays there; at 160px even its
// longest word leaves the plot less than half.
test('a legend too wide to sit beside the plot moves under it', async ({ page }) => {
    await mount(page, 160, 'right', 'Recurring revenue by region,Operating profit after tax');
    await expect.poll(async () => (await read(page)).legendUnder).toBe(true);
    expect((await read(page)).across).toBeGreaterThanOrEqual(0.9);
});
