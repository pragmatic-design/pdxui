// A column's filter popover gives focus back to the funnel that opened it, and the funnel is there to
// tap on a touch screen (#1494).
//
// Measured on the showcase's data-grid page: Apply from the keyboard left `document.activeElement` on
// the column's sort button, with a focus ring round the header's label, and the user had to Tab back
// to the funnel to change the filter; the APG pattern for a popover returns focus to what opened it.
// On a touch screen the funnel took no room until the header was hovered or focused, so the first tap
// on the header sorted the column.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const COLUMNS = JSON.stringify([
    { field: 'name', header: 'Name' },
    { field: 'role', header: 'Role' },
]);
const DATA = JSON.stringify([
    { id: 1, name: 'Ada', role: 'engineer' },
    { id: 2, name: 'Grace', role: 'admiral' },
    { id: 3, name: 'Katherine', role: 'mathematician' },
]);
// The header's funnel is there with the toolbar's filter mode, as on the showcase's page; the inline
// filter row takes its place otherwise.
const GRID = `<pdx-data-grid label="People" show-toolbar filterable columns='${COLUMNS}' data='${DATA}'></pdx-data-grid>`;

async function mount(page: Page): Promise<void> {
    await loadMarkup(page, GRID);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, GRID);
    await expect(page.locator('#f [role="columnheader"][data-field="name"] .pdx-dg-filter-icon')).toHaveCount(1);
}

const funnel = (page: Page) => page.locator('#f [role="columnheader"][data-field="name"] .pdx-dg-filter-icon');

/** What has focus: the funnel of the Name column, or the class of whatever else. */
async function focused(page: Page): Promise<string> {
    return page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a) return 'none';
        const header = a.closest('[role="columnheader"]');
        if (a.classList.contains('pdx-dg-filter-icon') && header?.getAttribute('data-field') === 'name') return 'name funnel';
        return `${a.tagName.toLowerCase()}.${[...a.classList].join('.')}`;
    });
}

/**
 * Focus is on Name's funnel and stays there: the header is rebuilt after an Apply, and a focus that
 * reached the funnel and was then taken by the rebuild would pass a check made once.
 */
async function focusSettlesOnFunnel(page: Page): Promise<void> {
    await expect.poll(() => focused(page)).toBe('name funnel');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 500)))));
    expect(await focused(page), 'focus left the funnel after it landed').toBe('name funnel');
}

/** Open Name's filter from the keyboard and type a value. */
async function openAndType(page: Page): Promise<void> {
    await funnel(page).focus();
    await page.keyboard.press('Enter');
    const value = page.locator('.pdx-dg-filter-popover pdx-input input').first();
    await expect(value).toBeVisible();
    await value.focus();
    await page.keyboard.type('Ada');
}

test.describe('the filter popover gives focus back to its funnel', () => {
    test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=data-grid-filter-focus'); });

    test('applied with Enter', async ({ page }) => {
        await mount(page);
        await openAndType(page);
        await page.keyboard.press('Enter');
        await expect(page.locator('.pdx-dg-filter-popover')).toHaveCount(0);
        await focusSettlesOnFunnel(page);
    });

    test('closed with Escape', async ({ page }) => {
        await mount(page);
        await openAndType(page);
        await page.keyboard.press('Escape');
        await focusSettlesOnFunnel(page);
    });

    test('cleared', async ({ page }) => {
        await mount(page);
        await openAndType(page);
        await page.keyboard.press('Enter');
        await focusSettlesOnFunnel(page);
        await page.keyboard.press('Enter');
        await page.locator('.pdx-dg-filter-popover').getByRole('button', { name: 'Clear', exact: true }).click();
        await focusSettlesOnFunnel(page);
    });
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true });

    test('every filterable header shows its funnel without a hover', async ({ page }) => {
        await openPage(page, '/gotchas.html?case=data-grid-filter-focus');
        await page.emulateMedia({ media: 'screen' });
        // Playwright's hasTouch does not switch (hover: none) on its own in Chromium: the CDP call does.
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }] });
        expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
        await mount(page);
        // Polled, not read once: measured right after the funnels appear, while the grid was still on
        // its first layout, both read 0 under load (2 runs in 40, #1568). A funnel that never takes
        // its room still fails. Each reading names the width, the display and whether the glyph is in.
        const funnels = () => page.locator('#f .pdx-dg-filter-icon').evaluateAll((els) =>
            els.map((e) => `${e.getBoundingClientRect().width}px ${getComputedStyle(e).display} svg:${!!e.querySelector('svg')}`));
        await expect.poll(async () => (await funnels()).length).toBe(2);
        await expect.poll(async () => (await funnels()).every((w) => parseFloat(w) > 0), {
            message: `funnel widths when the wait began: ${(await funnels()).join(', ')}`,
        }).toBe(true);
    });
});

test('refresh keeps the compact add-filter button focused and exposes complete long values', async ({ page }) => {
    await openPage(page, '/gotchas.html?case=grid-filter-refresh');
    await mount(page);
    const grid = page.locator('#f pdx-data-grid');
    await grid.evaluate(el => {
        Object.assign(el, { columns: [
            { field: 'name', header: 'Name', quickFilter: true }, { field: 'role', header: 'Role' },
        ] });
    });
    const add = grid.locator('.pdx-dg-toolbar-chips .pdx-dg-toolbar-add-filter');
    await add.focus();
    const label = 'A very long account name including the details that distinguish one account from another';
    await grid.evaluate((el, value) => {
        const { grid } = el as HTMLElement & { grid: { source: { setFilter(v: unknown[]): void } } };
        grid.source.setFilter([{ field: 'name', operator: 'eq', value }]);
    }, label);
    const chip = grid.locator('.pdx-dg-toolbar-chip-filter');
    await expect(chip).toBeVisible();
    expect(await add.evaluate(el => el === document.activeElement)).toBe(true);
    await expect(chip).toContainText(label);
    expect(await chip.evaluate(el => el.getBoundingClientRect().width)).toBeLessThan(400);
});
