/**
 * pdx-filter-builder's add flow on the site, measured in Chromium.
 *
 * "+ Add Filter" opens a named dialog and moves focus into it; the value popover (shared with the
 * grid) is named too; Escape closes either; after Apply focus lands on the new chip, not on <body>.
 */
import { test, expect, type Page } from './fixture';

/**
 * The section whose builder starts with no filter: the first one starts with two (#1527). It is lower
 * on the page, so it is brought into view first, at once: the site scrolls smoothly, and a focus()
 * from the test on a control below the window starts a scroll that is still running when the keys are
 * pressed, and the filter popover closes on a scroll. A person's Tab would have scrolled it in already.
 */
async function emptyDemo(page: Page) {
    const section = page.locator('.cmp-gallery section', { has: page.locator('h2', { hasText: /^Same JSON/ }) });
    await section.evaluate((s) => s.scrollIntoView({ block: 'start', behavior: 'instant' }));
    return section;
}

test('Enter opens a named dialog with focus inside; Escape returns to the button', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'networkidle' });
    const add = page.locator('pdx-filter-builder').first().locator('.pdx-fb-add-btn');
    await expect(add).toHaveAttribute('aria-haspopup', 'dialog');
    await add.focus();
    await page.keyboard.press('Enter');
    const picker = page.getByRole('dialog', { name: 'Add filter' });
    await expect(picker).toBeVisible();
    await expect(add).toHaveAttribute('aria-expanded', 'true');
    expect(await picker.evaluate(p => p.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(add).toBeFocused();
    await expect(add).toHaveAttribute('aria-expanded', 'false');
});

test('Category = Books from the keyboard: the value dialog is named, Apply filters and focuses the chip', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'networkidle' });
    const demo = await emptyDemo(page);
    const builder = demo.locator('pdx-filter-builder');
    const grid = demo.locator('pdx-data-grid');
    await expect(builder.locator('.pdx-fb-chip')).toHaveCount(0);
    const add = builder.locator('.pdx-fb-add-btn');
    await add.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Category' }).focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: 'Category' });
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
    await dialog.getByRole('checkbox', { name: 'Books' }).focus();
    await page.keyboard.press('Space');
    await dialog.getByRole('button', { name: 'Apply' }).focus();
    await page.keyboard.press('Enter');

    await expect(dialog).toHaveCount(0);
    await expect(builder.locator('.pdx-fb-chip')).toHaveCount(1);
    await expect(builder.locator('.pdx-fb-chip-label')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(builder.locator('.pdx-fb-chip-remove')).toBeFocused();
    await expect(grid.locator('[role="row"]:has([role="gridcell"])')).toHaveCount(10);

    // Removing the only chip: focus on "+ Add Filter".
    await page.keyboard.press('Enter');
    await expect(builder.locator('.pdx-fb-chip')).toHaveCount(0);
    await expect(add).toBeFocused();
});

// A chip's label is a button: a span with a click listener would let a filter be removed from the
// keyboard but not changed.
test('a chip is edited from the keyboard: Books becomes Sports, and the grid follows', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'networkidle' });
    const demo = await emptyDemo(page);
    const builder = demo.locator('pdx-filter-builder');
    const grid = demo.locator('pdx-data-grid');
    await expect(builder.locator('.pdx-fb-chip')).toHaveCount(0);
    await builder.locator('.pdx-fb-add-btn').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Category' }).focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Category' });
    await dialog.getByRole('checkbox', { name: 'Books' }).focus();
    await page.keyboard.press('Space');
    await dialog.getByRole('button', { name: 'Apply' }).focus();
    await page.keyboard.press('Enter');
    await expect(builder.locator('.pdx-fb-chip-label')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(builder.locator('.pdx-fb-chip-remove')).toBeFocused();

    // Tab reaches removal explicitly. Shift+Tab returns to the editable label.
    await page.keyboard.press('Shift+Tab');
    const label = builder.getByRole('button', { name: /^Edit filter: Category/ });
    await expect(label).toBeFocused();
    await expect(builder.getByRole('button', { name: /^Remove filter: Category/ })).toHaveCount(1);
    // Still drawn as the chip's text: no button chrome.
    const look = await label.evaluate((b) => {
        const s = getComputedStyle(b), chip = getComputedStyle(b.parentElement!);
        return { font: s.fontSize === chip.fontSize, border: s.borderTopStyle, bg: s.backgroundColor };
    });
    expect(look).toEqual({ font: true, border: 'none', bg: 'rgba(0, 0, 0, 0)' });

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'Books' })).toBeChecked();
    await dialog.getByRole('checkbox', { name: 'Books' }).focus();
    await page.keyboard.press('Space');
    await dialog.getByRole('checkbox', { name: 'Sports' }).focus();
    await page.keyboard.press('Space');
    await dialog.getByRole('button', { name: 'Apply' }).focus();
    await page.keyboard.press('Enter');

    await expect(dialog).toHaveCount(0);
    await expect(builder.getByRole('button', { name: /^Edit filter: Category/ })).toContainText('Sports');
    const categories = grid.locator('[role="row"] [role="gridcell"][data-field="category"]');
    await expect(categories.first()).toHaveText('Sports');
    const texts = await categories.allTextContents();
    expect(texts.length).toBeGreaterThan(0);
    expect(new Set(texts)).toEqual(new Set(['Sports']));
});

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' filter dialogs stay usable at the bottom edge through a mobile rotation and paging', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 480 });
        await page.goto('/components/pdx-filter-builder', { waitUntil: 'networkidle' });
        await page.evaluate(dir => {
            const node = document.createElement('pdx-filter-builder');
            node.id = 'edge-builder';
            node.dir = dir;
            node.style.cssText = 'position:fixed;bottom:10px;right:5px;width:135px;z-index:900';
            Object.assign(node, { fields: [{
                field: 'city', label: 'Office', type: 'enum',
                optionsSource: async (_query: string, page: { more(): void; offset: number }) => {
                    if (!page.offset) page.more();
                    return page.offset ? [{ value: 7, label: 'Rome' }] : [{ value: 'n|y', label: 'York' }];
                },
            }] });
            document.body.appendChild(node);
        }, dir);
        const picker = page.locator('#edge-builder');
        const add = picker.locator('.pdx-fb-add-btn');
        await add.press('Enter');
        const visible = async () => {
            const dialog = page.getByRole('dialog');
            await expect(dialog).toBeVisible();
            await expect.poll(() => dialog.evaluate(el => {
                const b = el.getBoundingClientRect();
                return b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth;
            })).toBe(true);
            await expect(dialog).toHaveCSS('direction', dir);
        };
        await visible();
        await page.getByRole('button', { name: 'Office', exact: true }).press('Enter');
        await visible();
        await page.getByRole('checkbox', { name: 'York' }).check();
        await page.setViewportSize({ width: 480, height: 320 });
        await visible();
        await page.getByRole('dialog').getByRole('button', { name: 'Next page' }).press('Enter');
        const rome = page.getByRole('checkbox', { name: 'Rome' });
        await expect(rome).toBeFocused();
        await rome.press('Space');
        await page.getByRole('button', { name: 'Apply', exact: true }).click();
        await expect(picker.locator('.pdx-fb-chip-label')).toContainText('York, Rome');
        await expect(picker).toHaveJSProperty('value', [{ field: 'city', operator: 'in', value: ['n|y', 7] }]);
        await picker.locator('.pdx-fb-chip-label').press('Enter');
        await visible();
        await picker.evaluate(el => el.remove());
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });
}

test('split panels use the same filter descriptors as the grid and keep a disabled draft', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'networkidle' });
    const panel = page.locator('.query-groups');
    await panel.evaluate(s => s.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const preview = panel.locator('output');
    await expect(preview).toHaveText('[]');
    await panel.locator('.pdx-fb-add-btn').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Category' }).click();
    const dialog = page.getByRole('dialog', { name: 'Category' });
    // This panel shares the complete local field with the grid. The invoices case above covers paging.
    await expect(dialog.getByRole('checkbox', { name: 'Books' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Next page' })).toHaveCount(0);
    await dialog.getByRole('checkbox', { name: 'Books' }).check();
    await dialog.getByRole('button', { name: 'Apply' }).click();
    const category = { field: 'category', operator: 'in', value: ['Books'] };
    await expect(preview).toHaveText(JSON.stringify([category]));
    const more = panel.getByRole('button', { name: 'Advanced rules' });
    const grid = panel.getByRole('grid', { name: 'Matching products' });
    const names = grid.locator('[role=gridcell][data-field=name]');
    await expect(names).toHaveCount(5);
    const expected = Array.from({ length: 50 }, (_, i) => i + 1)
        .filter(i => i % 5 === 3 && (10 + i * 37 % 500 < 100 || i * 53 % 200 > 160)).map(i => 'Product ' + i);
    for (let i = 0; i < 2; ++i) {
        await more.click();
        await expect(preview).toHaveText(JSON.stringify([category, { logic: 'or', filters: [
            { field: 'price', operator: 'lt', value: 100 }, { field: 'stock', operator: 'gt', value: 160 },
        ] }]));
        await expect(names).toHaveText(expected);
        await more.click();
        await expect(preview).toHaveText(JSON.stringify([category]));
        await expect(names).toHaveCount(5);
    }
});
