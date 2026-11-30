// A pdx-chart's title is above its legend and its plot (#1527).
//
// The title was drawn on the canvas, at the top of the plot, and the legend is a DOM row before the
// canvas: so the legend came first and the title sat under it. The title is a DOM element now, first
// in the chart, and the canvas no longer draws it (a gauge's title is its label, drawn in it). Measured
// in a browser, on the boxes.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const DATA = Array.from({ length: 6 }, (_, i) => ({ month: `M${i + 1}`, revenue: 4000 + i * 500, profit: 1000 + i * 300 }));

async function mount(page: Page, position: string, title = 'Monthly Performance'): Promise<void> {
    await loadMarkup(page, '<pdx-chart></pdx-chart>');
    await page.evaluate(({ position, title, data }) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '600px';
        const chart = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        Object.assign(chart, { type: 'line', data, xField: 'month', yField: 'revenue,profit', seriesNames: 'Revenue,Profit', legendPosition: position, height: '240px', title });
        f.appendChild(chart);
        document.body.appendChild(f);
    }, { position, title, data: DATA });
    await expect(page.locator('#f .pdx-chart-legend-item')).toHaveCount(2);
}

const box = (page: Page, sel: string) => page.locator(`#f ${sel}`).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, width: r.width };
});

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=chart-title'); });

test('legend at the top: the title is above the legend', async ({ page }) => {
    await mount(page, 'top');
    const title = page.locator('#f [data-part="title"]');
    await expect(title).toBeVisible();
    await expect(title).toHaveText('Monthly Performance');
    const t = await box(page, '[data-part="title"]');
    const l = await box(page, '.pdx-chart-legend');
    expect(t.bottom, `title ${t.top}-${t.bottom}, legend ${l.top}-${l.bottom}`).toBeLessThanOrEqual(l.top + 0.5);
});

test('legend on the right: the title is above the plot and the legend, and the plot keeps most of the width', async ({ page }) => {
    await mount(page, 'right');
    const t = await box(page, '[data-part="title"]');
    const c = await box(page, '.pdx-chart-canvas');
    const l = await box(page, '.pdx-chart-legend');
    expect(t.bottom).toBeLessThanOrEqual(Math.min(c.top, l.top) + 0.5);
    expect(c.width / 600).toBeGreaterThanOrEqual(0.6);
});

test('control — with no title nothing is drawn above the legend', async ({ page }) => {
    await mount(page, 'top', '');
    await expect(page.locator('#f [data-part="title"]')).toBeHidden();
    // The figure keeps its name without a title.
    await expect(page.locator('#f pdx-chart')).toHaveAttribute('aria-label', /line chart/i);
});
