/**
 * pdx-masked-input's presets on the site, measured in Chromium.
 *
 * phone-intl takes a one-digit country code (15551234567 → "+1 (555) 123-4567", not
 * "+15 (551) 234-567"); the time preset opens a numeric keyboard; the date-us preset marks month 13
 * invalid; date follows the locale, and an IBAN is checked (#1512).
 */
import { test, expect } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-masked-input', { waitUntil: 'networkidle' });
});

test('phone-intl takes a one-digit country code', async ({ page }) => {
    const field = page.getByRole('textbox', { name: 'Phone (International)' });
    // The page starts each preset with an example (#1516): emptied first, and seen empty, as below.
    await expect(field).toHaveValue('+39 (333) 123-4567');
    await field.fill('');
    await expect(field).toHaveValue('');
    await field.pressSequentially('15551234567');
    await expect(field).toHaveValue('+1 (555) 123-4567');
});

test('the time field opens a numeric keyboard', async ({ page }) => {
    await expect(page.getByRole('textbox', { name: 'Time (HH:MM)' })).toHaveAttribute('inputmode', 'numeric');
});

test('an impossible date is kept as typed and marked invalid', async ({ page }) => {
    const field = page.getByRole('textbox', { name: 'Date (US, MM/DD/YYYY)' });
    await expect(field).toHaveValue('11/05/2026');
    await field.fill('');
    await expect(field).toHaveValue('');
    await field.pressSequentially('13452024');
    await expect(field).toHaveValue('13/45/2024');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    // Wait for the clear before typing again. `fill('')` dispatches one input event and
    // `pressSequentially` does not wait for it, so under load the keys can land while the mask is
    // still FULL from the line above — and a full mask has no room, so all eight digits are
    // dropped and the field still reads 13/45/2024. It is also worth asserting on its
    // own: that clearing a masked field empties it.
    await field.fill('');
    await expect(field).toHaveValue('');
    await field.pressSequentially('12252024');
    await expect(field).toHaveValue('12/25/2024');
    await expect(field).not.toHaveAttribute('aria-invalid', 'true');
});

// #1512: the date in the locale's order, its ISO value shown day first in it-IT, and an IBAN whose
// check digits fail marked invalid.
test('a date in it-IT shows its ISO value day first', async ({ page }) => {
    await expect(page.getByRole('textbox', { name: 'Date (it-IT)' })).toHaveValue('05/11/2026');
});

test('an IBAN with wrong check digits is grouped and marked invalid', async ({ page }) => {
    const field = page.getByRole('textbox', { name: 'IBAN (wrong check digits)' });
    await expect(field).toHaveValue('IT61 X054 2811 1010 0000 0123 456');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
});
