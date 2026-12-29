import { test, expect } from './fixture';

test('uploads to the photo store, previews, chooses, filters and saves a copy', async ({ page }) => {
    await page.goto('/components/pdx-image-editor', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-image-editor-provider');
    await expect(demo.locator('pdx-file-manager')).toHaveCount(0);
    await demo.getByRole('button', { name: 'Manage photos' }).click();
    const picker = demo.locator('pdx-file-manager');
    const input = demo.locator('pdx-file-upload input[type=file]').first();
    await expect(picker.locator('[data-path="/photos/landscape.png"]')).toBeVisible();
    await input.setInputFiles({ name: 'caption.txt', mimeType: 'text/plain', buffer: Buffer.from('<i>caption</i>') });
    await picker.locator('[data-path="/photos/caption.txt"]').click();
    await picker.locator('[data-part=previewRead]').click();
    await expect(picker.locator('[data-part=previewText]')).toHaveText('<i>caption</i>');
    const png = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#294690';
        ctx.fillRect(0, 0, c.width, c.height);
        return c.toDataURL().split(',')[1]!;
    });
    await input.setInputFiles({ name: 'sun.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await picker.locator('[data-path="/photos/sun.png"]').click();
    await expect(picker.locator('[data-part=previewImage]')).toBeVisible();
    await picker.locator('[data-part=choose]').click();
    await expect(demo.getByText('Editing /photos/sun.png', { exact: false })).toBeVisible();
    await demo.locator('pdx-switch').click();
    const options = demo.locator('[data-part=filterOption]');
    await expect(options).toHaveCount(13);
    const warm = demo.locator('[data-filter=warm]');
    await warm.click();
    await expect(warm).toHaveAttribute('aria-selected', 'true');
    await demo.getByRole('button', { name: 'Save', exact: true }).last().click();
    await expect(picker.locator('[data-path="/photos/sun (edited).png"]')).toBeVisible();
    await expect(picker.locator('[data-path="/photos/sun.png"]')).toBeVisible();
});
