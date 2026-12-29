/**
 * pdx-chart's accessible layer with the real canvas engine, in Chromium: the figure is
 * described by its data, the legend is buttons, the arrow keys walk and announce the points, and a
 * gauge is named with its reading. The unit test mocks the engine; this runs it.
 */
import { test, expect } from './fixture';

test('the device chart: a described figure, a legend of buttons, points announced from the keyboard', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/components/chart', { waitUntil: 'networkidle' });

    const chart = page.getByRole('figure', { name: /Traffic by Device/ });
    await expect(chart).toBeVisible();
    const describedBy = await chart.getAttribute('aria-describedby');
    const table = page.locator(`[id="${describedBy}"] table`);
    await expect(table.locator('tbody tr')).toHaveCount(4);

    const legend = chart.getByRole('group', { name: 'Legend' });
    const mobile = legend.getByRole('button', { name: 'Mobile' });
    await expect(mobile).toHaveAttribute('aria-pressed', 'true');
    await mobile.click();
    await expect(mobile).toHaveAttribute('aria-pressed', 'false');
    await expect(table.locator('thead th')).not.toContainText(['Mobile']);

    await chart.focus();
    await page.keyboard.press('ArrowRight');
    await expect(chart.locator('[aria-live="polite"]')).toContainText('Q1');
    await page.keyboard.press('Escape');
    await expect(chart.locator('[aria-live="polite"]')).toHaveText('');
    expect(errors).toEqual([]);
});

test('a gauge is named with its value and range', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Specialized' }).click();
    await expect(page.getByRole('figure', { name: /: \d+(\.\d+)?%? of \d+–\d+$/ }).first()).toBeVisible();
});

test('selecting funnel stages filters the grid and cancelling a drill keeps the current node', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Specialized' }).click();
    const plot = page.getByRole('figure', { name: /Conversion pipeline/ });
    const grid = page.getByRole('grid', { name: 'Conversion rates' });
    const stages = grid.locator('[role=gridcell][data-field=stage]');
    await expect(stages).toHaveCount(5);
    await plot.focus();
    await plot.press('ArrowRight');
    await plot.press('ArrowRight');
    await plot.press('Space');
    await expect(stages).toHaveText(['Sign-ups']);
    await plot.press('ArrowRight');
    await plot.press('Space');
    await expect(stages).toHaveText(['Sign-ups', 'Trials']);
    await expect(grid.locator('[role=gridcell][data-field=retained]')).toHaveText(['42.0%', '50.0%']);
    await page.getByRole('button', { name: 'Clear stages' }).click();
    await expect(stages).toHaveCount(5);
    await plot.press('Home');
    await plot.press('ArrowDown');
    await plot.press('Space');
    await plot.press('ArrowDown');
    await plot.press('Space');
    await expect(stages).toHaveText(['Sign-ups', 'Trials']);
    await plot.press('Space');
    await plot.press('ArrowLeft');
    await plot.press('Space');
    await expect(stages).toHaveCount(5);
    const tree = page.locator('pdx-chart[type="treemap"]').first();
    await tree.evaluate(el => el.addEventListener('before-drill', e => e.preventDefault(), { once: true }));
    await tree.press('ArrowRight');
    await tree.press('Enter');
    await expect(tree.locator('.pdx-chart-breadcrumb')).toBeHidden();
    await tree.press('Enter');
    await expect(tree.locator('.pdx-chart-breadcrumb')).toBeVisible();
});

test('specialized charts expose keyboard point details and context without a mouse', async ({ page }) => {
    await page.goto('/components/chart', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Specialized' }).click();
    for (const kind of ['radar', 'heatmap', 'candlestick', 'funnel', 'sankey', 'bullet', 'treemap']) {
        const plot = page.locator(`pdx-chart[type="${kind}"]`).first();
        await expect(plot.locator('canvas')).toBeVisible();
        await plot.focus();
        await expect(plot).toBeFocused();
        const events = await plot.evaluateHandle(el => {
            const result: [string, number][] = [];
            for (const name of ['pdx-point-focus', 'pdx-point-context']) {
                el.addEventListener(name, e => {
                    const d = (e as CustomEvent).detail;
                    result.push([name, (d?.point ?? d)?.index]);
                    e.preventDefault();
                }, { once: true });
            }
            return result;
        });
        try {
            await page.keyboard.press('ArrowRight');
            await page.keyboard.press('Shift+F10');
            await expect.poll(() => events.evaluate(items => items.map(e => e[0])), { message: kind })
                .toEqual(['pdx-point-focus', 'pdx-point-context']);
            const result = await events.jsonValue();
            expect(result[0][1], kind).toBeGreaterThanOrEqual(0);
            expect(result[1][1], kind).toBe(result[0][1]);
        } finally { await events.dispose(); }
    }
});
