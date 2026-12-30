// pdx-scheduler's bar on a narrow screen (#1020, part 11a), in Chromium. The owner's decision
// (2026-11-16): under a width (a container query on the scheduler, not the viewport) the views are a
// menu, a button named by the view on screen, and the bar takes at most two rows; wide, the view
// buttons are as they were. The view chosen stays the view: nothing switches it by itself.

import { test, expect, type Page, type Locator } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES, schemeFor } from '../../manifests/_themes';

const THEME = THEMES[0];
const root = '[data-test="scheduler"]';

async function open(page: Page, width: number): Promise<Locator> {
    await page.setViewportSize({ width, height: 844 });
    await goToScenario(page, 'scheduler-week', THEME, { page: scenarioPage['scheduler-week'], scheme: schemeFor(THEME) });
    return page.locator(`section:not([hidden]) ${root}`);
}
/** How many rows the bar's items sit on: a new row starts below the bottom of the one before. */
const barRows = (s: Locator) => s.locator('[data-part="toolbar"]').evaluate((bar) => {
    const boxes = [...bar.querySelectorAll<HTMLElement>(':scope > *')]
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => el.getBoundingClientRect())
        .sort((a, b) => a.top - b.top);
    let rows = 0;
    let bottom = -Infinity;
    for (const b of boxes) {
        if (b.top >= bottom - 1) { rows++; bottom = b.bottom; } else bottom = Math.max(bottom, b.bottom);
    }
    return rows;
});

test.describe('the bar on a phone (390px)', () => {
    test('the views are a menu named by the view on screen, and the bar takes two rows at most', async ({ page }) => {
        const s = await open(page, 390);
        await expect(s.locator('[data-part="viewSwitcher"]')).toBeHidden();
        const menu = s.getByRole('button', { name: 'View: Week' });
        await expect(menu).toBeVisible();
        expect(await barRows(s)).toBeLessThanOrEqual(2);
        await menu.click();
        await expect(page.getByRole('menuitem')).toHaveText(['Day', 'Week', '3 days', 'Month', 'Year', 'Agenda', 'Timeline']);
        await page.getByRole('menuitem', { name: 'Month' }).click();
        await expect(s.getByRole('button', { name: 'View: Month' })).toBeVisible();
        expect(await s.evaluate((el) => (el as unknown as { view: string }).view)).toBe('month');
    });

    test('the view chosen stays the view: a narrow week is still a week', async ({ page }) => {
        const s = await open(page, 390);
        expect(await s.evaluate((el) => (el as unknown as { view: string }).view)).toBe('week');
        await expect(s.locator('[role="columnheader"]').filter({ hasText: 'Sun 27' })).toHaveCount(1);
    });

    // Two rows whatever the buttons measure: wider letters (another font, another language) put
    // Export on a third row. A 240px scheduler is where every font does.
    test('the bar takes two rows on a small phone (360px) too, with nothing past its edge', async ({ page }) => {
        const s = await open(page, 360);
        expect(await barRows(s)).toBe(2);
        const past = await s.locator('[data-part="toolbar"]').evaluate((bar) => {
            const edge = bar.getBoundingClientRect().right;
            return [...bar.querySelectorAll<HTMLElement>(':scope > *')]
                .filter((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().right > edge + 0.5)
                .map((el) => el.dataset.part ?? el.className);
        });
        expect(past).toEqual([]);
        // The period and Export share the second row: the date first, Export at the end.
        const period = (await s.locator('[data-part="period"]').boundingBox())!;
        const exportButton = (await s.locator('[data-part="exportButton"]').boundingBox())!;
        expect(exportButton.y).toBeLessThan(period.y + period.height);
        expect(exportButton.y + exportButton.height).toBeGreaterThan(period.y);
        expect(exportButton.x).toBeGreaterThanOrEqual(period.x + period.width - 0.5);
    });

    // The period is the date on screen, so its width changes with the day and the language: a page
    // that shows today fitted one day and was 17px past the edge the next. These are long ones.
    for (const [name, props] of [
        ['a day with a long weekday and month', { view: 'day', date: '2026-09-30' }],
        ['a week across two years', { view: 'week', date: '2026-12-30' }],
        ['a day in German', { view: 'day', date: '2026-09-30', locale: 'de-DE' }],
        ['a week across two years in Portuguese', { view: 'week', date: '2026-12-30', locale: 'pt-BR' }],
    ] as const) {
        test(`the period stays inside the bar: ${name}`, async ({ page }) => {
            const s = await open(page, 390);
            await s.evaluate((el, p) => Object.assign(el, p), props);
            const period = s.locator('[data-part="period"]');
            await expect(period).not.toHaveText('');
            const { text, past } = await period.evaluate((el) => ({
                text: el.textContent,
                past: Math.round(el.getBoundingClientRect().right - el.parentElement!.getBoundingClientRect().right),
            }));
            expect(past, `«${text}» past the bar's right edge, in px`).toBeLessThanOrEqual(0);
            expect(await barRows(s)).toBeLessThanOrEqual(3);
        });
    }
});

test('wide (1280px), the view buttons are there and the menu is not', async ({ page }) => {
    const s = await open(page, 1280);
    await expect(s.locator('[data-part="viewSwitcher"]')).toBeVisible();
    await expect(s.getByRole('button', { name: 'View: Week' })).toBeHidden();
    expect(await barRows(s)).toBe(1);
});
