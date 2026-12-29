/**
 * The Data pages show what the component does (#1527): a filter builder that starts with filters, so its
 * chips and how they are joined are on the page without a click.
 */
import { test, expect, hydrated, type Page } from './fixture';

async function gallery(page: Page, tag: string): Promise<void> {
    await page.goto(`/components/${tag}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.cmp-gallery section').first().waitFor();
    await hydrated(page);
}

test('rich text: the standard editor starts with a document, and the bubble toolbar shows on a selection', async ({ page }) => {
    await gallery(page, 'pdx-rich-text');
    const standard = page.locator('.cmp-gallery section', { has: page.locator('h2', { hasText: /^Standard Editor$/ }) });
    await expect(standard.locator('[role="textbox"] h2')).toHaveText('Release notes');
    const bubbleSection = page.locator('.cmp-gallery section', { has: page.locator('h2', { hasText: /^Bubble Toolbar$/ }) });
    await expect(bubbleSection.locator('[role="textbox"]')).toContainText('first draft');
    const bubble = page.locator('.pdx-rt-bubble-visible');
    await expect(bubble).toHaveCount(0);
    await bubbleSection.getByRole('button', { name: 'Select "first draft"' }).click();
    await expect(bubble).toBeVisible();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('first draft');
});

test('rich text: every Features card leads to a section on the page, and code and tables are shown', async ({ page }) => {
    await gallery(page, 'pdx-rich-text');
    const cards = page.locator('.cmp-gallery .feature-card');
    expect(await cards.count()).toBeGreaterThan(0);
    for (const href of await cards.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) {
        expect(href, 'a card that leads nowhere').toMatch(/^#/);
        await expect(page.locator(`.cmp-gallery h2${href}`), `${href} is not a section heading on the page`).toHaveCount(1);
    }
    const code = page.locator('.cmp-gallery section', { has: page.locator('h2#rt-code-and-tables') });
    await expect.poll(() => code.locator('[class^="pdx-hl-"]').count(), 'the code block is not highlighted').toBeGreaterThan(0);
    await expect(code.locator('[role="textbox"]')).toContainText('Starter');
    await expect(code.locator('[role="textbox"]')).toContainText('€ 39');
});

for (const heading of ['With Icons', 'Sizes']) {
    test(`statistic "${heading}": the statistics' titles sit on one line`, async ({ page }) => {
        await gallery(page, 'pdx-statistic');
        const section = page.locator('.cmp-gallery section', { has: page.locator('h2', { hasText: new RegExp(`^${heading}$`) }) });
        const tops = await section.locator('pdx-statistic [data-part="title"]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        expect(tops.length).toBeGreaterThan(1);
        expect(Math.max(...tops) - Math.min(...tops), `title tops ${tops.join(', ')}`).toBeLessThanOrEqual(1);
    });
}

test('filter builder: the first demo starts with two filters joined by AND, and the grid shows only their rows', async ({ page }) => {
    await gallery(page, 'pdx-filter-builder');
    const section = page.locator('.cmp-gallery section').first();
    await expect(section.locator('pdx-filter-builder [data-part="chip"]')).toHaveCount(2);
    // How the chips are joined is on the page, and it is "all of them".
    await expect(section.getByRole('radio', { name: 'Match all' })).toBeChecked();
    await expect(section.locator('pdx-filter-builder')).toHaveJSProperty('logic', 'and');
    // The grid shows the filtered rows: every row is Electronics.
    const categories = await section.locator('pdx-data-grid [role="row"] [role="gridcell"]:nth-child(2)').allTextContents();
    expect(categories.length).toBeGreaterThan(0);
    expect(new Set(categories.map((c) => c.trim()))).toEqual(new Set(['Electronics']));
    // "Match any" joins them by OR: the grid holds more rows than Electronics alone.
    await section.getByRole('radio', { name: 'Match any' }).click();
    await expect(section.locator('pdx-filter-builder')).toHaveJSProperty('logic', 'or');
    await expect.poll(async () => new Set((await section.locator('pdx-data-grid [role="row"] [role="gridcell"]:nth-child(2)').allTextContents()).map((c) => c.trim())).size).toBeGreaterThan(1);
});

test('invoice filters preserve typed values from the preset through editing and reset', async ({ page }) => {
    await gallery(page, 'pdx-filter-builder');
    const demo = page.locator('app-demo-comp-filter-builder-query');
    const rows = demo.locator('[role="gridcell"][data-field="code"]');
    const query = demo.locator('details[open] pre code').first();
    await demo.getByRole('button', { name: 'Unpaid over €100' }).click();
    await expect(rows).toHaveText(['123', '00125']);
    await expect(query).toContainText('"value": false');
    await expect(query).toContainText('"value": 100');
    await demo.getByRole('button', { name: 'Reference 00123' }).click();
    await expect(rows).toHaveText(['00123']);
    await demo.locator('.pdx-fb-chip-label').click();
    const dialog = page.getByRole('dialog', { name: 'Reference', exact: true });
    const input = dialog.locator('pdx-input input').first();
    await expect(input).toHaveValue('00123');
    await input.fill('123');
    await input.press('Enter');
    await expect(query).toContainText('"value": "123"');
    await expect(rows).toHaveText(['123']);
    await demo.getByRole('button', { name: 'All invoices' }).click();
    await expect(rows).toHaveCount(4);
    await expect(query).toHaveText('[]');
});

test('invoice client sources, saved views and the actual query stay in sync', async ({ page }) => {
    await gallery(page, 'pdx-filter-builder');
    const demo = page.locator('app-demo-comp-filter-builder-query');
    const rows = demo.locator('[role="gridcell"][data-field="code"]');
    const query = demo.locator('details[open] pre code').first();
    const add = demo.locator('pdx-filter-builder [data-part="add"]');
    const client = page.getByRole('dialog', { name: 'Client', exact: true });
    const saved = demo.getByRole('button', { name: 'Saved filters' });
    await demo.getByRole('radio', { name: 'Distinct', exact: true }).click();
    await add.click();
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Client', exact: true }).click();
    await expect(client.getByLabel('Northwind')).toHaveCount(1);
    await expect(client.getByLabel('Oak Studio')).toHaveCount(0);
    await client.getByLabel('Northwind').check();
    await client.getByRole('button', { name: 'Apply' }).click();
    await expect(rows).toHaveText(['00123', '00125']);
    await expect(query).toContainText('"operator": "in"');
    await expect(demo.getByRole('status').filter({ hasText: '2 of 4 invoices' })).toBeVisible();
    await saved.click();
    await page.getByRole('button', { name: /Save as/ }).click();
    await page.getByRole('textbox', { name: 'Filter name' }).fill('Northwind only');
    await page.locator('.pdx-fb-saved-ok').click();
    await demo.getByRole('button', { name: 'All invoices' }).click();
    await expect(rows).toHaveCount(4);
    await demo.getByRole('radio', { name: 'Local list' }).click();
    await add.click();
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Client', exact: true }).click();
    await expect(client.getByLabel('Oak Studio')).toBeVisible();
    await page.keyboard.press('Escape');
    await demo.getByRole('radio', { name: 'Directory' }).click();
    await saved.click();
    await page.getByRole('button', { name: 'Northwind only', exact: true }).click();
    await expect(rows).toHaveText(['00123', '00125']);
    await demo.locator('.pdx-fb-chip-label').press('Enter');
    await client.getByRole('textbox').fill('Oak');
    await expect(client.getByLabel('Oak Studio')).toBeVisible();
    await expect(client.getByLabel('Northwind')).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(rows).toHaveText(['00123', '00125']);
});
