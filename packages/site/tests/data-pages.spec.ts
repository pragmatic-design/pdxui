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
