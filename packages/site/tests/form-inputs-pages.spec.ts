/**
 * The Form Inputs pages show what they say (#1516). Each check is a section that said one thing and
 * showed another, or showed nothing: the order form's date, the filled-in states, the file list, the
 * three colour formats, a wrong one-time code.
 */
import { test, expect, hydrated, type Page } from './fixture';

async function gallery(page: Page, tag: string): Promise<void> {
    await page.goto(`/components/${tag}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.cmp-gallery section').first().waitFor();
    await hydrated(page);
}

test('form composition: the order\'s Date is a date picker, not a text box', async ({ page }) => {
    await gallery(page, 'pdx-form');
    await page.getByRole('tab', { name: 'Composition' }).click();
    const date = page.locator('.cmp-gallery pdx-form-template [data-field="date"] pdx-date-picker, .cmp-gallery pdx-form-template pdx-date-picker').first();
    await expect(date).toBeAttached();
});

test('signature pad: the readonly and the thick-pen pads hold a signature', async ({ page }) => {
    await gallery(page, 'pdx-signature-pad');
    const readonly = page.locator('.cmp-gallery pdx-signature-pad[label="Readonly signature"]');
    await expect(readonly).toHaveJSProperty('value', '/demo-images/signature.svg');
    const thick = page.locator('.cmp-gallery pdx-signature-pad[label="Thick pen"]');
    await expect(thick).toHaveJSProperty('value', '/demo-images/signature-thick.svg');
    // The image is drawn: the prompt shown on an empty pad is gone.
    await expect(thick.locator('[data-part="prompt"]')).toHaveCount(0);
});

test('file upload: after a drop the list shows the files, image thumbnails, and the refused one', async ({ page }) => {
    await gallery(page, 'pdx-file-upload');
    const zone = page.locator('.cmp-gallery pdx-file-upload[label="Attachments"]');
    await expect(zone.locator('[data-part="file"]')).toHaveCount(3);
    // Two thumbnails, and both drawn: an SVG's was a broken image (#1553).
    await expect.poll(() => zone.locator('[data-part="file"] img').evaluateAll((imgs) =>
        imgs.map((i) => (i as HTMLImageElement).naturalWidth > 0))).toEqual([true, true]);
    await expect(zone.locator('.pdx-file-rejections')).toContainText('site-visit.mp4');
});

test('color picker: the three formats hold three different strings', async ({ page }) => {
    await gallery(page, 'pdx-color-picker');
    const values = await page.locator('.cmp-gallery pdx-color-picker[format]').evaluateAll((els) => els.map((e) => (e as HTMLElement & { value: string }).value));
    expect(values.some((v) => v.startsWith('#'))).toBe(true);
    expect(values.some((v) => v.startsWith('rgb'))).toBe(true);
    expect(values.some((v) => v.startsWith('hsl'))).toBe(true);
});

test('one-time code: the wrong code keeps its digits beside its message', async ({ page }) => {
    await gallery(page, 'pdx-otp-input');
    const wrong = page.locator('.cmp-gallery pdx-otp-input[error]').first();
    await expect(wrong).toHaveJSProperty('value', '482915');
});
