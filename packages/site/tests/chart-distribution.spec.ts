import { test, expect, hydrated } from './fixture';

test('histogram and Pareto use a single local resource sample and support keyboard inspection', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-chart-distribution');
    const plot = demo.locator('pdx-chart');
    await expect(plot.locator('canvas')).toBeVisible();
    await expect(plot.locator('tbody tr')).toHaveCount(5);
    const count = await demo.evaluate(el => Number(el.querySelector('.report-tools + p')?.textContent?.split(' ')[0]));
    expect(count).toBeGreaterThan(0);
    const values = await plot.locator('tbody td').allTextContents();
    expect(values.reduce((sum, value) => sum + Number(value.replaceAll(',', '')), 0)).toBe(count);
    await plot.press('Home');
    await plot.press('Enter');
    await expect(demo.locator('output')).toContainText('0–50 ms');
    await demo.getByRole('radio', { name: 'Pareto' }).click();
    await expect(plot.locator('thead th').last()).toHaveText('Cumulative %');
    await plot.press('End');
    await plot.press('Enter');
    await expect(demo.locator('output')).toContainText('100.0% cumulative');
    await demo.getByRole('button', { name: 'Sample again' }).click();
    await expect(demo.locator('output')).toContainText('Select a bar');
});

test('histogram accepts the raw bins, including empty and open ends, with the original row on click', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-chart-distribution');
    const chart = demo.locator('pdx-chart');
    await chart.locator('canvas').scrollIntoViewIfNeeded();
    await chart.evaluate(el => {
        const bins = [
            { from: null, to: 0, count: 2 },
            { from: 0, to: 10, count: 0 },
            { from: 10, to: null, count: 3 },
        ];
        Object.assign(el, { type: 'histogram', data: bins, xField: '', yField: '', selectable: 'single' });
        el.addEventListener('pdx-point-click', e => {
            const { index, datum, value } = (e as CustomEvent).detail;
            el.setAttribute('data-point', [index, bins.indexOf(datum), value].join('/'));
        });
    });
    await expect(chart.locator('tbody th')).toHaveText(['< 0', '[0, 10)', '≥ 10']);
    await expect(chart.locator('tbody td')).toHaveText(['2', '0', '3']);
    await chart.press('Home');
    await chart.press('ArrowRight');
    await chart.press('Enter');
    await expect(chart).toHaveAttribute('data-point', '1/1/0');
    await expect(chart.locator('tbody tr').nth(1)).toContainText('selected');
});

test('Pareto keeps numeric keys in rank order, with a fixed percentage axis and the same points by mouse and keyboard', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-chart-distribution');
    await demo.getByRole('radio', { name: 'Pareto' }).click();
    const chart = demo.locator('pdx-chart');
    const canvas = chart.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    await chart.evaluate(el => {
        const data = [
            { key: 42, value: 5, cumulative: 50 },
            { key: 1, value: 3, cumulative: 80 },
            { key: '1', value: 2, cumulative: 100 },
        ];
        el.addEventListener('pdx-point-click', e => {
            const { index, datum, value, series } = (e as CustomEvent).detail;
            el.setAttribute('data-point', [index, data.indexOf(datum), value, series].join('/'));
        });
        Object.assign(el, { type: 'pareto', data, seriesConfig: '', seriesNames: 'Requests,Share', xField: '', yField: '' });
    });
    await expect(chart.locator('thead th').last()).toHaveText('Share');
    await expect(chart.locator('tbody tr td:last-child')).toHaveText(['50%', '80%', '100%']);
    const { width, height } = (await canvas.boundingBox())!;
    for (const [i, count] of [5, 3, 2].entries()) {
        await canvas.click({ position: { x: width * (i + 0.5) / 3, y: height * 0.75 } });
        await expect(chart).toHaveAttribute('data-point', [i, i, count, 'Requests'].join('/'));
    }
    await chart.press('Home');
    await chart.press('ArrowDown');
    await chart.press('Enter');
    await expect(chart).toHaveAttribute('data-point', '0/0/50/Share');
    await expect(chart.locator('[aria-live="polite"]')).toContainText('50%');
    await expect(page.locator('.pdx-chart-tooltip')).toContainText('50%');
    await chart.getByRole('button', { name: 'Requests' }).click();
    await expect(chart.locator('tbody tr').first().locator('td')).toHaveText(['50%']);
});

for (const count of [1, 2]) test('Pareto paints a complete 100% marker with ' + count + ' categories', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
        const proto = CanvasRenderingContext2D.prototype;
        const arc = proto.arc;
        proto.arc = function (x, y, r, start, end, ccw) {
            // The line renderer paints 7px markers. Only the 100% endpoint
            // of this fixture reaches the plot's upper 15px.
            if (r === 3.5 && y <= 15) this.canvas.dataset.lastMarker = x + ',' + y;
            return arc.call(this, x, y, r, start, end, ccw);
        };
    });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-chart-distribution');
    await demo.getByRole('radio', { name: 'Pareto' }).click();
    const plot = demo.locator('pdx-chart');
    const canvas = plot.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    await plot.evaluate((el, n) => {
        delete el.querySelector('canvas')!.dataset.lastMarker;
        Object.assign(el, { data: [
            ...n === 2 ? [{ key: 'Early', value: 3, cumulative: 75 }] : [],
            { key: 'Final', value: 1, cumulative: 100 },
        ] });
    }, count);
    await expect(plot.locator('tbody tr').last()).toContainText('Final');
    await expect(canvas).toHaveAttribute('data-last-marker', /,/);
    const topAlpha = await canvas.evaluate((el: HTMLCanvasElement) => {
        const [x, y] = el.dataset.lastMarker!.split(',').map(Number);
        const scale = el.width / el.clientWidth;
        return el.getContext('2d')!.getImageData(Math.round(x * scale), Math.round((y - 3) * scale), 1, 1).data[3];
    });
    expect(topAlpha).toBeGreaterThan(200);
});
