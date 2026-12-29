// A real click on pdx-chart's canvas lands on the bar drawn there (#1620): the third bar is index 2,
// and with `selectable` it is selected and drawn so — the others fade to 40 %. happy-dom has no
// canvas, so the unit tests mock the engine; this runs it, in Chromium.
//
// Where the bars are is read off the canvas, not computed: along a row near the bottom of the plot,
// each run of the series' colour is a bar, left to right.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const DATA = [
    { month: 'Jan', sales: 30 }, { month: 'Feb', sales: 50 }, { month: 'Mar', sales: 40 }, { month: 'Apr', sales: 60 },
];

async function mount(page: Page, selectable: string): Promise<void> {
    await loadMarkup(page, '<pdx-chart></pdx-chart>');
    await page.evaluate(({ data, selectable }) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '480px';
        const chart = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        Object.assign(chart, { type: 'bar', data, xField: 'month', yField: 'sales', height: '240px', tooltip: false });
        if (selectable) chart.setAttribute('selectable', selectable);
        const seen: unknown[] = [];
        (window as unknown as { __clicks: unknown[] }).__clicks = seen;
        chart.addEventListener('pdx-point-click', (e) => seen.push((e as CustomEvent).detail));
        f.appendChild(chart);
        document.body.appendChild(f);
    }, { data: DATA, selectable });
    await expect(page.locator('#f canvas')).toHaveCount(1);
    // The first render animates the bars up from the baseline (400 ms).
    await page.waitForTimeout(600);
}

/** The bars, left to right, as CSS-pixel runs along a row 12px above the canvas's bottom quarter. */
async function bars(page: Page): Promise<{ x: number; y: number; colour: number[] }[]> {
    return page.locator('#f canvas').evaluate((canvas: HTMLCanvasElement) => {
        const ratio = canvas.width / canvas.clientWidth;
        const rowCss = canvas.clientHeight * 0.8;
        const row = Math.round(rowCss * ratio);
        const ctx = canvas.getContext('2d')!;
        const px = ctx.getImageData(0, row, canvas.width, 1).data;
        // The series colour is the most saturated pixel on the row: the axis and the grid are grey.
        const sat = (i: number) => Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]);
        let best = 0;
        for (let i = 0; i < px.length; i += 4) if (sat(i) > sat(best)) best = i;
        const target = [px[best], px[best + 1], px[best + 2]];
        const near = (i: number) => Math.abs(px[i] - target[0]) + Math.abs(px[i + 1] - target[1]) + Math.abs(px[i + 2] - target[2]) < 30;
        const runs: { x: number; y: number; colour: number[] }[] = [];
        let start = -1;
        for (let x = 0; x <= canvas.width; x++) {
            const on = x < canvas.width && near(x * 4) && px[x * 4 + 3] > 200;
            if (on && start < 0) start = x;
            if (!on && start >= 0) {
                if (x - start > 4 * ratio) {
                    const mid = Math.floor((start + x) / 2);
                    runs.push({ x: mid / ratio, y: rowCss, colour: [px[mid * 4], px[mid * 4 + 1], px[mid * 4 + 2]] });
                }
                start = -1;
            }
        }
        return runs;
    });
}

/** The colour at a CSS point of the canvas, now. */
const colourAt = (page: Page, x: number, y: number) => page.locator('#f canvas').evaluate((canvas: HTMLCanvasElement, at) => {
    const ratio = canvas.width / canvas.clientWidth;
    const d = canvas.getContext('2d')!.getImageData(Math.round(at.x * ratio), Math.round(at.y * ratio), 1, 1).data;
    return [d[0], d[1], d[2]];
}, { x, y });

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=chart-selection'); });

test('a click on the third bar dispatches pdx-point-click with index 2, its value and its record', async ({ page }) => {
    await mount(page, '');
    const drawn = await bars(page);
    expect(drawn, 'four bars read off the canvas').toHaveLength(4);
    await page.locator('#f canvas').click({ position: { x: drawn[2].x, y: drawn[2].y } });
    const clicks = await page.evaluate(() => (window as unknown as { __clicks: unknown[] }).__clicks);
    expect(clicks).toEqual([{ series: 'sales', index: 2, value: 40, datum: DATA[2] }]);
});

test('control — a click between two bars is no point', async ({ page }) => {
    await mount(page, '');
    const drawn = await bars(page);
    await page.locator('#f canvas').click({ position: { x: (drawn[1].x + drawn[2].x) / 2, y: drawn[1].y } });
    expect(await page.evaluate(() => (window as unknown as { __clicks: unknown[] }).__clicks)).toEqual([]);
});

test('selectable="single": the clicked bar is selected, and the others are drawn fainter', async ({ page }) => {
    await mount(page, 'single');
    const drawn = await bars(page);
    const before = await colourAt(page, drawn[0].x, drawn[0].y);
    await page.locator('#f canvas').click({ position: { x: drawn[2].x, y: drawn[2].y } });
    await expect.poll(() => page.locator('#f pdx-chart').evaluate((c) => (c as unknown as { selection: unknown }).selection))
        .toEqual([{ series: 'sales', index: 2 }]);
    // The first bar, not selected, is lighter now (40 % over the surface); the selected one is as it was.
    const after = await colourAt(page, drawn[0].x, drawn[0].y);
    const lightness = (c: number[]) => c[0] + c[1] + c[2];
    expect(lightness(after), `before ${before}, after ${after}`).toBeGreaterThan(lightness(before) + 30);
    expect(await colourAt(page, drawn[2].x, drawn[2].y)).toEqual(drawn[2].colour);
});

test('zoom, point hover and click use the drawn subset and report the original row', async ({ page }) => {
    await mount(page, 'multiple');
    const chart = page.locator('#f pdx-chart');
    const canvas = chart.locator('canvas');
    await chart.evaluate(async c => {
        c.setAttribute('zoom', 'inside');
        c.addEventListener('pdx-point-hover', e => {
            const hit = (e as CustomEvent).detail;
            c.dataset.hover = String(hit?.index);
            c.dataset.count = String(Number(c.dataset.count || 0) + 1);
        });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const plot = c.querySelector('canvas')!;
        for (let i = 0; i < 4; i++) plot.dispatchEvent(new WheelEvent('wheel', {
            clientX: plot.getBoundingClientRect().right - 1, deltaY: -10, cancelable: true,
        }));
    });
    await expect.poll(async () => (await bars(page)).length).toBe(3);
    const [bar] = await bars(page);
    await canvas.evaluate(async (plot, bar) => {
        const rect = plot.getBoundingClientRect();
        for (let i = 0; i < 50; i++) plot.dispatchEvent(new MouseEvent('mousemove', {
            clientX: rect.left + bar.x, clientY: rect.top + bar.y,
        }));
        await new Promise(requestAnimationFrame);
    }, bar);
    await canvas.click({ position: { x: bar.x, y: bar.y } });
    expect(await page.evaluate(() => (window as unknown as { __clicks: unknown[] }).__clicks))
        .toEqual([{ series: 'sales', index: 1, value: 50, datum: DATA[1] }]);
    await expect(chart).toHaveAttribute('data-hover', '1');
    await expect(chart).toHaveAttribute('data-count', '1');
});

test('zoom honours a veto, keeps the full accessible table mounted and walks only visible rows', async ({ page }) => {
    await mount(page, 'single');
    const chart = page.locator('#f pdx-chart');
    const results = await chart.evaluate(async c => {
        c.setAttribute('zoom', 'inside');
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const canvas = c.querySelector('canvas')!;
        const row = c.querySelector('tbody tr');
        const ranges: { start: number; end: number }[] = [];
        c.addEventListener('pdx-range-change', e => ranges.push((e as CustomEvent).detail));
        const veto = (e: Event) => e.preventDefault();
        c.addEventListener('before-zoom', veto);
        function zoom() {
            for (let i = 0; i < 4; i++) canvas.dispatchEvent(new WheelEvent('wheel', {
                clientX: canvas.getBoundingClientRect().right - 1, deltaY: -10, cancelable: true,
            }));
        }
        zoom();
        const ignored = ranges.length;
        c.removeEventListener('before-zoom', veto);
        zoom();
        return { ignored, last: ranges.at(-1), retained: row?.isConnected, rows: c.querySelectorAll('tbody tr').length };
    });
    expect(results).toEqual({ ignored: 0, last: { start: 1, end: 4 }, retained: true, rows: 4 });
    await chart.press('ArrowRight');
    await expect(chart.locator('[aria-live="polite"]')).toContainText('Feb');
    await chart.press('Enter');
    expect(await page.evaluate(() => (window as unknown as { __clicks: unknown[] }).__clicks))
        .toEqual([{ series: 'sales', index: 1, value: 50, datum: DATA[1] }]);
});

test('a burst over 10,000 bars resolves the last pointer once per frame', async ({ page }) => {
    await mount(page, 'multiple');
    const chart = page.locator('#f pdx-chart');
    await chart.evaluate(el => {
        Object.assign(el, { data: Array.from({ length: 10_000 }, (_, i) => ({ month: 'row-' + i, sales: 30 + i % 20 })) });
    });
    // The accessible table pages the same 10,000 rows as the plot. Exercise both ends,
    // then measure the pointer with the table closed, as on first use.
    const summary = chart.locator('summary');
    await expect(summary).toHaveText('View chart data (10,000 rows)');
    const rows = chart.locator('tbody tr');
    await expect(rows).toHaveCount(0);
    await summary.press('Enter');
    await expect(rows).toHaveCount(100);
    await expect(rows.first()).toContainText('row-0');
    await chart.getByRole('button', { name: 'Last page' }).click();
    await expect(rows.last()).toContainText('row-9999');
    await summary.press('Space');
    await expect(rows).toHaveCount(0);
    const result = await chart.evaluate(async c => {
        const canvas = c.querySelector('canvas')!;
        const box = canvas.getBoundingClientRect();
        const latency: number[] = [];
        const indices: number[] = [];
        let start = 0;
        c.addEventListener('pdx-point-hover', e => {
            const detail = (e as CustomEvent).detail;
            if (detail) {
                indices.push(detail.index);
                latency.push(performance.now() - start);
            }
        });
        // At this density some positions fall in a gap. Each burst must
        // produce at most one hit, even when crossing many bars.
        for (let frame = 0; frame < 12; frame++) {
            start = performance.now();
            for (let i = 0; i < 80; i++) canvas.dispatchEvent(new MouseEvent('mousemove', {
                clientX: box.left + 60 + i + frame * 19, clientY: box.top + box.height / 2,
            }));
            await new Promise(requestAnimationFrame);
        }
        return { latency, indices };
    });
    expect(result.indices.length).toBeGreaterThan(1);
    expect(result.indices.length).toBeLessThanOrEqual(12);
    expect(result.indices).toEqual([...new Set(result.indices)].sort((a, b) => a - b));
    console.log('10k chart, 960 moves in 12 frames', JSON.stringify(result));
});
