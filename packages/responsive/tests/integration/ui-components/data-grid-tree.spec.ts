// pdx-data-grid tree data (#1670), measured in Chromium: the keys of a treegrid row and the focus they
// leave. The manifest's keyboard section holds one scenario (the flat grid's); this one walks the tree.
//
// On the tree column, Right opens a closed row and Left closes an open one; Left on a row with nothing
// to close goes to its parent. The focus has to survive the rebuild each toggle causes: the rows are
// drawn again, and a focus left on a removed toggle would drop to the page.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const DG = 'section:not([hidden]) [data-test="dg"]';
const row = (page: Page, id: number) => page.locator(`${DG} .pdx-dg-body .pdx-dg-row[data-row-id="${id}"]`);
const toggle = (page: Page, id: number) => row(page, id).locator('.pdx-dg-tree-toggle');

async function open(page: Page): Promise<void> {
    await goToScenario(page, 'data-grid-tree', 'neutral', { page: scenarioPage['data-grid-tree'] });
    await settle(page);
    await expect(row(page, 5)).toHaveCount(1); // two levels open: lib's child is drawn
}

test.describe('pdx-data-grid tree keys', () => {
    test('the grid is a treegrid and each row says its level', async ({ page }) => {
        await open(page);
        await expect(page.locator(`${DG} [data-part="grid"]`)).toHaveAttribute('role', 'treegrid');
        await expect(row(page, 1)).toHaveAttribute('aria-level', '1');
        await expect(row(page, 4)).toHaveAttribute('aria-level', '2');
        await expect(row(page, 5)).toHaveAttribute('aria-level', '3');
    });

    test('Left closes an open row and Right opens it, the focus kept on its toggle', async ({ page }) => {
        await open(page);
        await toggle(page, 4).focus();
        await page.keyboard.press('ArrowLeft');
        await expect(row(page, 4)).toHaveAttribute('aria-expanded', 'false');
        await expect(row(page, 5)).toHaveCount(0);
        await expect(toggle(page, 4)).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(row(page, 4)).toHaveAttribute('aria-expanded', 'true');
        await expect(row(page, 5)).toHaveCount(1);
        await expect(toggle(page, 4)).toBeFocused();
    });

    test('Left on a leaf moves to its parent', async ({ page }) => {
        await open(page);
        const leaf = row(page, 2).locator('[data-field="name"]');
        await leaf.click();
        await page.keyboard.press('ArrowLeft');
        const focused = page.locator(':focus');
        await expect(focused).toHaveCount(1);
        expect(await focused.evaluate((el) => el.closest('.pdx-dg-row')?.getAttribute('data-row-id'))).toBe('1');
    });

    test('control — Right on a leaf moves to the next cell, as in a flat grid', async ({ page }) => {
        await open(page);
        await row(page, 2).locator('[data-field="name"]').click();
        await page.keyboard.press('ArrowRight');
        await expect(row(page, 2).locator('[data-field="size"]')).toBeFocused();
    });
});
