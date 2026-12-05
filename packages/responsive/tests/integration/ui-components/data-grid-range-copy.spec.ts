// pdx-data-grid: a rectangle of cells, selected with the mouse and the keyboard and copied with
// Ctrl+C, read back from the real system clipboard in Chromium (#1672, and #1671's copy).
//
// The unit tests stub `navigator.clipboard`; this is the one place the clipboard is the browser's,
// so a write the browser refuses (no user activation, a missing ClipboardItem flavour) shows here.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const DG = 'section:not([hidden]) [data-test="dg"]';
const cell = (page: Page, id: number, field: string) =>
    page.locator(`${DG} .pdx-dg-row[data-row-id="${id}"] [data-field="${field}"]`);

async function open(page: Page): Promise<void> {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await goToScenario(page, 'data-grid-cell-range', 'neutral', { page: scenarioPage['data-grid-cell-range'] });
    await settle(page);
    await expect(cell(page, 1, 'name')).toHaveAttribute('aria-selected', 'true');
}

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const selectedCount = (page: Page) => page.locator(`${DG} .pdx-dg-body [role="gridcell"][aria-selected="true"]`).count();

test.describe('pdx-data-grid cell range and copy', () => {
    test('a mouse drag selects the rectangle, and Ctrl+C puts its cells on the clipboard', async ({ page }) => {
        await open(page);
        const from = await cell(page, 2, 'name').boundingBox();
        const to = await cell(page, 3, 'category').boundingBox();
        await page.mouse.move(from!.x + 5, from!.y + 5);
        await page.mouse.down();
        await page.mouse.move(to!.x + 5, to!.y + 5, { steps: 5 });
        await page.mouse.up();
        expect(await selectedCount(page)).toBe(6);
        await cell(page, 3, 'category').focus();
        await page.keyboard.press('ControlOrMeta+c');
        await expect.poll(() => clipboard(page)).toMatch(/^[^\t\n]+\t[^\t\n]+\t[^\t\n]+\n[^\t\n]+\t[^\t\n]+\t[^\t\n]+$/);
    });

    test('Shift+Arrow grows the range from the focused cell', async ({ page }) => {
        await open(page);
        await cell(page, 1, 'name').click();
        expect(await selectedCount(page)).toBe(1);
        await page.keyboard.press('Shift+ArrowRight');
        await page.keyboard.press('Shift+ArrowDown');
        expect(await selectedCount(page)).toBe(4);
        await expect(cell(page, 2, 'city')).toBeFocused();
    });

    test('control — with no range, Ctrl+C copies the focused cell, as the cell shows it', async ({ page }) => {
        await open(page);
        await page.locator(DG).evaluate((g) => (g as unknown as { clearRange(): void }).clearRange());
        const text = (await cell(page, 2, 'city').textContent())!.trim();
        await cell(page, 2, 'city').focus();
        await page.keyboard.press('ControlOrMeta+c');
        await expect.poll(() => clipboard(page)).toBe(text);
    });
});
