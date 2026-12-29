import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, section: string, count: number, key = name) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name.startsWith('data-grid-')) await page.locator('.cmp-examples').getByRole('tab', { name: 'Toolbar', exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(count);
    return host.locator('app-demo-comp-' + name + '-' + section);
}

test('removing a chip moves focus to the next removal button', async ({ page }) => {
    const demo = await open(page, 'chip', 'removable', 10);
    await demo.getByRole('button', { name: 'Remove React' }).press('Enter');
    await expect(demo.getByRole('button', { name: 'Remove Vue' })).toBeFocused();
    await demo.getByRole('button', { name: 'Reset' }).click();
    await expect(demo.getByRole('button', { name: 'Remove React' })).toBeVisible();
});

test('description values include live links, visible chips and accessible progress', async ({ page }) => {
    const demo = await open(page, 'description-list', 'custom-value', 10);
    await expect(demo.getByRole('link', { name: 'https://example.com' })).toHaveAttribute('href', 'https://example.com');
    await expect(demo.locator('pdx-chip')).toHaveText(['admin', 'editor', 'viewer']);
    await expect(demo.getByRole('progressbar', { name: 'Progress' })).toHaveJSProperty('value', 75);
});

test('registration validates actual fields and resets without sending credentials', async ({ page }) => {
    const demo = await open(page, 'form-field', 'registration', 10);
    const submit = demo.getByRole('button', { name: 'Create Account' });
    await submit.click();
    await expect(demo.locator('pdx-form-field').first().locator('input')).toHaveAttribute('aria-invalid', 'true');
    await demo.getByRole('textbox', { name: 'First Name' }).fill('Ada');
    await demo.getByRole('textbox', { name: 'Last Name' }).fill('Lovelace');
    await demo.getByRole('textbox', { name: 'Email' }).fill('ada@example.org');
    await demo.locator('input[type=password]').fill('Example123');
    await demo.getByRole('checkbox').press('Space');
    await submit.click();
    await expect(demo.locator('output')).toHaveText('Account preview for Ada Lovelace');
    await demo.getByRole('button', { name: 'Cancel' }).click();
    await expect(demo.locator('input[type=password]')).toHaveValue('');
    await expect(demo.locator('output')).toBeEmpty();
});

test('the form rune keeps Reset in place while showing validation errors', async ({ page }) => {
    const demo = await open(page, 'form-field', 'form-integration', 10);
    const input = demo.getByRole('textbox', { name: 'Contact name' });
    const reset = demo.getByRole('button', { name: 'Reset' });
    const offset = () => reset.evaluate(button => button.getBoundingClientRect().top - button.closest('form')!.getBoundingClientRect().top);
    const before = await offset();
    await input.fill('Al');
    await demo.getByRole('textbox', { name: 'Contact email' }).focus();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect.poll(offset).toBeCloseTo(before, 0);
    await reset.click();
    await expect(input).toHaveValue('');
    await expect(input).not.toHaveAttribute('aria-invalid', 'true');
});

test('a decorative icon is hidden while a semantic one is named', async ({ page }) => {
    const demo = await open(page, 'icon', 'accessibility', 10);
    await expect(demo.getByRole('img', { name: 'Delete item' })).toBeVisible();
    await expect(demo.locator('pdx-icon [data-part="root"][aria-hidden="true"]')).toHaveCount(1);
});

for (const dir of ['ltr', 'rtl']) {
    test(`the editable record fits a narrow card before and during a date edit in ${dir}`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 720 });
        const demo = await open(page, 'inline-edit', 'editable-record', 10);
        const card = demo.locator('.record-card');
        await card.evaluate((el, direction) => { el.setAttribute('dir', direction); }, dir);
        const fits = () => card.evaluate(el => el.scrollWidth <= el.clientWidth);
        const date = card.locator('pdx-inline-edit[type="date"]');
        await date.scrollIntoViewIfNeeded();
        expect(await fits()).toBe(true);
        const bounds = await date.boundingBox();
        await date.locator('[data-part="display"]').click();
        await expect(date.locator('input')).toBeFocused();
        expect(await fits()).toBe(true);
        expect(await date.boundingBox()).toEqual(bounds);
    });
}

test('an inline numeric edit survives a cancelled second edit', async ({ page }) => {
    const demo = await open(page, 'inline-edit', 'number-currency', 10);
    const quantity = demo.locator('pdx-inline-edit').first();
    await quantity.getByRole('button', { name: '42' }).click();
    const input = quantity.locator('input:visible');
    await input.fill('17');
    await input.press('Enter');
    const changed = quantity.getByRole('button', { name: '17' });
    await changed.click();
    await input.fill('31');
    await input.press('Escape');
    await expect(changed).toBeVisible();
});

test('the metric and its comparison change locale together', async ({ page }) => {
    const demo = await open(page, 'statistic', 'comparison', 10);
    await demo.getByRole('button', { name: 'Deutsch' }).click();
    await expect(demo.locator('pdx-statistic')).toContainText('Vormonat');
    await expect(demo.locator('pdx-statistic')).toContainText('82.500');
    await expect(demo.getByRole('progressbar')).toHaveJSProperty('value', 82500);
});

test('a failed branch can be retried without losing loaded siblings', async ({ page }) => {
    const demo = await open(page, 'tree', 'lazy-children', 11);
    await demo.getByRole('treeitem', { name: 'web-01', exact: true }).press('ArrowRight');
    const disk = demo.getByRole('treeitem', { name: /sda/ });
    await expect(disk).toBeVisible();
    const failing = demo.getByRole('treeitem', { name: /cache-01/ });
    await failing.press('ArrowRight');
    await expect(demo.getByRole('alert')).toContainText('host unreachable');
    await failing.press('ArrowRight');
    await expect(demo.getByRole('treeitem', { name: /sda/ })).toHaveCount(2);
    await expect(demo.getByRole('alert')).toHaveCount(0);
});

test('row details can be expanded and closed', async ({ page }) => {
    const demo = await open(page, 'data-grid-toolbar', 'row-detail', 11, 'data-grid');
    await demo.getByRole('button', { name: 'Expand row' }).first().click();
    await demo.getByRole('button', { name: 'Collapse row' }).click();
    await expect(demo.getByRole('button', { name: 'Collapse row' })).toHaveCount(0);
});

test('the lightbox closes on Escape and restores focus', async ({ page }) => {
    const demo = await open(page, 'image', 'lightbox', 11);
    const opener = demo.getByRole('button', { name: 'View Mountains' });
    await opener.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
});

test('the virtual list keeps a bounded number of options while selecting a person', async ({ page }) => {
    const demo = await open(page, 'list', 'virtual', 11);
    const options = demo.getByRole('option');
    await options.first().click();
    await expect(demo.getByText('1 of 5000 selected', { exact: true })).toBeVisible();
    expect(await options.count()).toBeLessThan(100);
});

test('transfer filters the selected list without losing selection', async ({ page }) => {
    const demo = await open(page, 'transfer', 'searchable', 11);
    const selected = demo.getByRole('listbox', { name: 'Selected' });
    const search = demo.getByRole('textbox', { name: 'Search Selected' });
    await search.fill('Item 11');
    await expect(selected.getByRole('option')).toHaveCount(1);
    await search.clear();
    await expect(selected.getByRole('option')).toHaveCount(3);
});

test('expanding Archive loads both report rows', async ({ page }) => {
    const demo = await open(page, 'data-grid', 'tree', 17);
    await demo.getByRole('row', { name: /Archive/ }).getByRole('button', { name: 'Show child rows' }).click();
    await expect(demo.getByRole('gridcell', { name: /report\.pdf/ })).toHaveCount(2);
});

test('an oversized upload names the refused file', async ({ page }) => {
    const demo = await open(page, 'file-upload', 'size-limit', 13);
    await demo.locator('input[type=file]').setInputFiles({ name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
    await expect(demo.locator('pdx-file-upload')).toContainText('large.txt');
});

test('clearing a field leaves it ready to type', async ({ page }) => {
    const demo = await open(page, 'input', 'clearable', 13);
    const field = demo.getByRole('textbox').last();
    await field.focus();
    await demo.getByRole('button', { name: 'Clear' }).last().click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
});

test('menu filtering preserves the path to a matching child', async ({ page }) => {
    const demo = await open(page, 'nav-menu', 'filter', 13);
    await demo.getByRole('searchbox').fill('Roles');
    await expect(demo.getByRole('button', { name: 'Administration' })).toBeVisible();
    await expect(demo.getByRole('button', { name: 'Roles' })).toBeVisible();
    await expect(demo.getByRole('button', { name: 'Users' })).toHaveCount(0);
});

test('closing the active file selects its neighbor', async ({ page }) => {
    const demo = await open(page, 'tabs', 'closable', 13);
    await demo.getByRole('tab', { name: 'index.ts' }).press('Delete');
    await expect(demo.getByRole('tab', { name: 'app.pdx' })).toHaveAttribute('aria-selected', 'true');
    await expect(demo.getByRole('tab')).toHaveCount(2);
});

test('the last seven days preset includes today and six preceding local dates', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-02T12:00:00Z'));
    const demo = await open(page, 'date-picker', 'presets', 14);
    await demo.getByRole('combobox', { name: 'With presets' }).click();
    await page.getByRole('button', { name: 'Last 7 days', exact: true }).click();
    const dates = await page.evaluate(() => [6, 0].map(offset => {
        const d = new Date();
        d.setDate(d.getDate() - offset);
        return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    }));
    await expect(demo.locator('pdx-date-picker')).toHaveJSProperty('value', dates);
});

test('the rich text counter follows the first document only', async ({ page }) => {
    const demo = await open(page, 'rich-text', 'count', 17);
    await demo.getByRole('textbox').first().fill('Hello');
    await expect(demo.locator('pdx-rich-text').first()).toContainText('5/140');
    await expect(demo.locator('pdx-rich-text').last()).toContainText('32/20');
});

test('a country limits the available cities', async ({ page }) => {
    const demo = await open(page, 'select', 'cascading', 18);
    const city = demo.getByRole('combobox', { name: 'City' });
    await expect(city).toBeDisabled();
    await demo.getByRole('combobox', { name: 'Country' }).click();
    await page.getByRole('option', { name: 'Italy', exact: true }).click();
    await city.click();
    await expect(page.getByRole('option', { name: 'Rome', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Tokyo', exact: true })).toHaveCount(0);
});
