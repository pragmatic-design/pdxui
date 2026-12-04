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
    await expect(dialog.locator('[data-part="field"]')).toHaveCount(cultures);
});

test('control — the flag switches the culture, and opens no dialog', async ({ page }) => {
    await page.goto('/components/pdx-localized-input', { waitUntil: 'networkidle' });
    const section = page.locator('section', { has: page.locator('h2', { hasText: TITLE }) });
    const input = section.locator('pdx-localized-input[layout="flag"][expandable]').first();
    await input.locator('[data-part="cultureButton"]').click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});
