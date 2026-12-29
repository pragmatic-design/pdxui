import { test, expect, hydrated } from './fixture';

test('heatmap arrows follow the axes, skip gaps and keep zero as a real reading', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.locator('pdx-chart[type="heatmap"]').first();
    await expect(plot.locator('canvas')).toBeVisible();
    await plot.evaluate(el => {
        el.addEventListener('pdx-point-focus', e => {
            const point = (e as CustomEvent).detail;
            el.setAttribute('data-point', point ? [point.index, point.value].join('/') : '');
        });
        el.addEventListener('pdx-point-click', e => {
            el.setAttribute('data-click', String((e as CustomEvent).detail.index));
        });
        Object.assign(el, { data: [
            { hour: '09', day: 'Mon', visits: 9 },
            { hour: '10', day: 'Mon', visits: null },
            { hour: '11', day: 'Mon', visits: 0 },
            { hour: '11', day: 'Tue', visits: 25 },
            { hour: '09', day: 'Tue', visits: 5 },
        ] });
    });
    await expect(plot.locator('table tbody tr')).toHaveCount(5);
    await plot.press('Home');
    await expect(plot).toHaveAttribute('data-point', '0/9');
    await plot.press('ArrowDown');
    await expect(plot).toHaveAttribute('data-point', '4/5');
    await plot.press('ArrowRight');
    await expect(plot).toHaveAttribute('data-point', '3/25');
    await plot.press('ArrowUp');
    await expect(plot).toHaveAttribute('data-point', '2/0');
    await plot.press('Enter');
    await expect(plot).toHaveAttribute('data-click', '2');
    await expect(page.locator('app-demo-comp-chart-specialized-heatmap output')).toHaveText('Mon · 11 · 0 visits');
    await plot.press('ArrowLeft');
    await expect(plot).toHaveAttribute('data-point', '0/9');
});

test('a large chart keeps all readings accessible without mounting ten thousand hidden rows', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.locator('pdx-chart[type="heatmap"]').first();
    await expect(plot.locator('canvas')).toBeVisible();
    await plot.evaluate(el => {
        const data = Array.from({ length: 10000 }, (_, i) => ({ hour: 'H' + i % 100, day: 'Day ' + Math.floor(i / 100), visits: i }));
        Object.assign(el, { data });
    });
    const opener = plot.locator('summary');
    await expect(opener).toHaveText('View chart data (10,000 rows)');
    const rows = plot.locator('tbody tr');
    await expect(rows).toHaveCount(0);
    await opener.press('Enter');
    await expect(rows).toHaveCount(100);
    await expect(rows.first()).toContainText('Day 0');
    await plot.getByRole('button', { name: 'Next page' }).click();
    await expect(rows.first()).toContainText('Day 1');
    await plot.getByRole('button', { name: 'Last page' }).click();
    await expect(rows.last()).toContainText('Day 99');
    await opener.press('Space');
    await expect(rows).toHaveCount(0);
    await plot.press('End');
    await plot.press('Enter');
    await expect(page.locator('app-demo-comp-chart-specialized-heatmap output')).toContainText('9999 visits');
});

test('heatmap selection uses the reading field for keyboard, pointer, spoken and tabular output', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.locator('pdx-chart[type="heatmap"]').first();
    const canvas = plot.locator('canvas');
    await expect(canvas).toBeVisible();
    await plot.evaluate(el => {
        Object.assign(el, { selectable: 'multiple', keyField: 'id', data: [
            { id: 8, day: 'Mon', hour: '09', visits: 0 },
            { id: 4, day: 'Mon', hour: '10', visits: 6 },
            { id: 1, day: 'Tue', hour: '09', visits: 7 },
            { id: 2, day: 'Tue', hour: '10', visits: 9 },
        ] });
    });
    const rows = plot.locator('tbody tr');
    await expect(rows).toHaveCount(4);
    await plot.press('Home');
    await plot.press('Space');
    await expect(plot).toHaveJSProperty('selection', [{ series: 'visits', index: 0 }]);
    await expect(plot.locator('.pdx-chart-live')).toContainText('selected');
    await expect(rows.first().locator('td')).toHaveText(['Mon', '09', '0 (selected)']);
    const box = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: box.width * 0.75, y: box.height * 0.65 } });
    await expect(plot).toHaveJSProperty('selection', [{ series: 'visits', index: 0 }, { series: 'visits', index: 3 }]);
    await expect(rows.last().locator('td').last()).toHaveText('9 (selected)');
    await plot.evaluate(el => el.addEventListener('before-selection', e => e.preventDefault(), { once: true }));
    await plot.press('End');
    await plot.press('Enter');
    await expect(rows.last().locator('td').last()).toHaveText('9 (selected)');
    await plot.press('Enter');
    await expect(plot).toHaveJSProperty('selection', [{ series: 'visits', index: 0 }]);
});

test('reduced motion paints one complete frame per snapshot, including a dense heatmap', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.locator('pdx-chart[type="heatmap"]').first();
    await expect(plot.locator('canvas')).toBeVisible();
    const result = await page.evaluate(async () => {
        const proto = CanvasRenderingContext2D.prototype;
        const clear = proto.clearRect;
        const chart = Object.assign(document.createElement('pdx-chart'), {
            type: 'heatmap', xField: 'hour', yField: 'day', valueField: 'visits', height: '240px',
            data: Array.from({ length: 12000 }, (_, i) => ({ hour: i % 100, day: Math.floor(i / 100), visits: i })),
        });
        chart.style.width = '560px';
        let draws = 0;
        proto.clearRect = function (...args) {
            if (chart.contains(this.canvas)) draws++;
            return clear.apply(this, args);
        };
        const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        try {
            document.body.append(chart);
            await frame();
            const mounted = !!chart.querySelector('canvas');
            await frame();
            await frame();
            await frame();
            const first = draws;
            const c = chart.querySelector('canvas')!;
            const pixels = c.getContext('2d')!.getImageData(c.width * .35, c.height * .35, 100, 100).data;
            let solid = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 255) solid++;
            chart.data = chart.data.slice().reverse();
            await frame();
            await frame();
            return { mounted, first, update: draws - first, solid };
        } finally {
            proto.clearRect = clear;
            chart.remove();
        }
    });
    expect(result.mounted).toBe(true);
    expect(result.first).toBe(1);
    expect(result.update).toBe(1);
    // At least 90% of the 100 x 100 pixel sample should be opaque. Allow
    // gaps and antialiasing at tile edges, but catch disappearing tiles.
    expect(result.solid).toBeGreaterThan(9000);
});

test('a dense matrix keeps axis labels legible without collisions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.locator('pdx-chart[type="heatmap"]').first();
    await expect(plot.locator('canvas')).toBeVisible();
    const ticks = await plot.evaluate(async chart => {
        const proto = CanvasRenderingContext2D.prototype;
        const text = proto.fillText;
        const axis = { x: [] as number[][], y: [] as number[][] };
        proto.fillText = function (s, x, y, max) {
            if (chart.contains(this.canvas) && /^[HD]\d+$/.test(s)) {
                const px = parseFloat(this.font);
                const half = this.measureText(s).width / 2;
                if (s.startsWith('H')) axis.x.push([x - half, x + half, px]);
                else axis.y.push([y - px / 2, y + px / 2, px]);
            }
            text.call(this, s, x, y, max);
        };
        try {
            Object.assign(chart, { data: Array.from({ length: 10000 }, (_, i) =>
                ({ hour: 'H' + i % 100, day: 'D' + Math.floor(i / 100), visits: i })) });
            for (let i = 0; i < 10 && !axis.x.length; i++) await new Promise(requestAnimationFrame);
            return axis;
        } finally {
            proto.fillText = text;
        }
    });
    for (const axis of [ticks.x, ticks.y]) {
        expect(axis.length).toBeGreaterThan(2);
        expect(Math.min(...axis.map(a => a[2]))).toBeGreaterThanOrEqual(10);
        expect(axis.every((a, i) => !i || a[0] >= axis[i - 1][1])).toBe(true);
    }
});
