/**
 * A demo section's own layout class decides how its `.demo-box` lays out (#1660).
 *
 * The shared `.page .demo-box` rule makes every box a flex column with a gap. A section's own class
 * does win what it writes — `.variants { display: grid }` was a grid already — but a row class that
 * wrote only `display: flex` named no direction, so the shared column stayed, and
 * `align-items: flex-end` then pushed the color picker's swatches to the right edge. Each box here is
 * measured for the layout its own rule asks for.
 */
import { test, expect } from './fixture';

const layout = (page: import('@playwright/test').Page, sel: string) => page.locator(sel).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { display: cs.display, direction: cs.flexDirection };
});

test('the color picker\'s rows are rows', async ({ page }) => {
    await page.goto('/components/pdx-color-picker', { waitUntil: 'networkidle' });
    for (const row of ['.demo-box.states-row', '.demo-box.sizes-row', '.demo-box.formats-row']) {
        await expect(page.locator(row).first()).toBeAttached();
        expect(await layout(page, row), row).toEqual({ display: 'flex', direction: 'row' });
    }
    // `.shapes` names no layout of its own (only a width): it keeps the shared column.
    expect(await layout(page, '.demo-box.shapes')).toEqual({ display: 'flex', direction: 'column' });
});

test('the divider\'s variants are a grid', async ({ page }) => {
    await page.goto('/components/pdx-divider', { waitUntil: 'networkidle' });
    await expect(page.locator('.demo-box.variants').first()).toBeAttached();
    expect((await layout(page, '.demo-box.variants')).display).toBe('grid');
});

test('control — a box with no class of its own stays the shared column', async ({ page }) => {
    await page.goto('/components/pdx-color-picker', { waitUntil: 'networkidle' });
    const plain = page.locator('.demo-box:not(.states-row):not(.sizes-row):not(.formats-row):not(.shapes)').first();
    await expect(plain).toBeAttached();
    expect(await plain.evaluate((el) => getComputedStyle(el).flexDirection)).toBe('column');
});
