/**
 * The localized input's page shows the all-languages dialog as the way to edit every culture (#1624).
 *
 * The dialog shipped with `expandable` (#1091) and was demonstrated as one variant among others, after
 * the flag layout, where a reader expects the flag itself to open every language. The page now says
 * what each control does, right after the basic section: «All languages» opens every culture side by
 * side, and the flag switches the one being edited.
 */
import { test, expect } from './fixture';

const TITLE = 'Edit every language at once';

test('the section comes right after Basic', async ({ page }) => {
    await page.goto('/components/pdx-localized-input', { waitUntil: 'networkidle' });
    const headings = await page.locator('h2.section-heading').allTextContents();
    const basic = headings.indexOf('Basic');
    expect(basic, headings.join(' | ')).toBeGreaterThanOrEqual(0);
    expect(headings[basic + 1]).toBe(TITLE);
});

test('its flag input\'s «All languages» button opens a dialog with one field per culture', async ({ page }) => {
    await page.goto('/components/pdx-localized-input', { waitUntil: 'networkidle' });
    const section = page.locator('section', { has: page.locator('h2', { hasText: TITLE }) });
    const input = section.locator('pdx-localized-input[layout="flag"][expandable]').first();
    await expect(input).toBeAttached();
    const cultures = await input.evaluate((el) => (el as HTMLElement & { cultures: string[] }).cultures.length);
    expect(cultures).toBeGreaterThan(1);

    await input.getByRole('button', { name: 'All languages' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // Two explicit region mappings and de-DE have a flag. Bare ar has no implied country.
    await expect(dialog.locator('pdx-flag img')).toHaveCount(3);
    await expect(dialog.locator('[lang="it"] pdx-flag img')).toBeVisible();
    await expect(dialog.locator('[lang="ar"] pdx-flag')).toHaveCount(0);
    await expect(dialog.locator('[data-part="field"]')).toHaveCount(cultures);
    const row = dialog.locator('.pdx-localized-row').first();
    const gaps = await row.evaluate(node => [node, node.parentElement!].map(el => parseFloat(getComputedStyle(el).rowGap)));
    // At the default scale, reserve at least 0.5rem inside a field and
    // 0.75rem between translations to distinguish adjacent groups.
    expect(gaps[0]).toBeGreaterThanOrEqual(8);
    expect(gaps[1]).toBeGreaterThanOrEqual(12);
});

test('control — the flag switches the culture, and opens no dialog', async ({ page }) => {
    await page.goto('/components/pdx-localized-input', { waitUntil: 'networkidle' });
    const section = page.locator('section', { has: page.locator('h2', { hasText: TITLE }) });
    const input = section.locator('pdx-localized-input[layout="flag"][expandable]').first();
    await input.locator('[data-part="cultureButton"]').click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});
