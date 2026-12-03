/**
 * pdx-image's lightbox on the site, measured in Chromium.
 *
 * The trigger is a named button, not the <img> itself; the overlay is a named modal dialog with a
 * close button; focus moves into it, and after Escape it returns to the trigger, not the page host.
 */
import { test, expect } from './fixture';

test('the lightbox opens from the keyboard as a named modal dialog, and Escape returns to the image', async ({ page }) => {
    // Not networkidle: the page's images come from an external host, and the lightbox needs only
    // their URL, not the pixels.
    await page.goto('/components/pdx-image', { waitUntil: 'domcontentloaded' });
    const trigger = page.getByRole('button', { name: 'View Mountains', exact: true });
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName('Mountain landscape');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const close = dialog.getByRole('button', { name: 'Close' });
    await expect(close).toBeFocused();
    // The trap: from the close button, the toolbar's last control, Tab moves on inside the dialog.
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);

    // The demo is a gallery of three (#1612): → pages, and the dialog is named after what it shows.
    await expect(dialog.getByText('1 / 3')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toHaveAccessibleName('Ocean sunset');
    await expect(dialog.getByText('2 / 3')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // The close button, from the keyboard.
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
});
