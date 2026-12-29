import { test, expect } from './fixture';

test('reviewing keeps the selected range and shares history with the shortcut', async ({ page }) => {
    await page.goto('/components/pdx-rich-text', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-rich-text-compact');
    const editor = demo.locator('pdx-rich-text').last();
    const area = editor.locator('[contenteditable=true]');
    const command = editor.locator('[data-command=review]');
    await expect(demo.locator('pdx-rich-text').first().locator('[data-command=review]')).toHaveCount(0);
    await expect(command).toHaveAttribute('aria-disabled', 'true');
    await expect(command).toHaveAccessibleName(/Highlight.*Shift/i);
    await area.focus();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('Control+Shift+ArrowRight');
    await expect.poll(() => page.evaluate(() => getSelection()?.toString().trim())).toBe('Check');
    await expect(command).not.toHaveAttribute('aria-disabled', 'true');
    await command.click();
    await expect(command).toHaveAttribute('aria-pressed', 'true');
    await expect(area.locator('mark')).toHaveText('Check');
    await editor.evaluate(node => { node.style.colorScheme = 'dark'; });
    const ratio = await area.locator('mark').evaluate(mark => {
        // Resolve CSS Color 4 to sRGB before comparing the two luminances.
        const ctx = document.createElement('canvas').getContext('2d')!;
        function luminance(color: string) {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, byte => {
                const c = byte / 255;
                return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
            });
            return .2126 * r + .7152 * g + .0722 * b;
        }
        const css = getComputedStyle(mark);
        const a = luminance(css.color), b = luminance(css.backgroundColor);
        return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    await expect.poll(() => editor.evaluate(el => (el as HTMLElement & { value: string }).value))
        .toMatch(/<mark>Check\s*<\/mark>/);
    await expect.poll(() => page.evaluate(() => getSelection()?.toString().trim())).toBe('Check');
    await page.keyboard.press('Control+z');
    await expect(area.locator('mark')).toHaveCount(0);
    await page.keyboard.press('Control+Shift+e');
    await expect(area.locator('mark')).toHaveText('Check');
    await editor.locator('[data-command=undo]').click();
    await expect(area.locator('mark')).toHaveCount(0);
    await expect(area).toHaveText('Check this date before publishing.');
});

test('an edited image is picked from the same provider with its alt text', async ({ page }) => {
    await page.goto('/components/pdx-rich-text', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-rich-text-images');
    await expect(demo.locator('pdx-file-upload')).toHaveCount(0);
    await demo.getByRole('button', { name: 'Prepare an image' }).click();
    const png = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 120;
        c.height = 60;
        return c.toDataURL().split(',')[1]!;
    });
    await demo.locator('input[type=file]').first().setInputFiles({
        name: 'report.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
    });
    await page.getByRole('button', { name: 'Rotate', exact: true }).click();
    const rotate = page.locator('[data-part=rotateRightButton]:visible');
    await expect(rotate).toBeEnabled();
    await rotate.click();
    await page.locator('[data-part=editApply]:visible').click();
    await expect(demo.locator('ul.files')).toContainText('report.png');
    await demo.locator('[data-panel=image]').click();
    const pop = page.locator('.pdx-rt-image-popover');
    await pop.getByRole('tab', { name: 'Browse' }).click();
    await pop.locator('input[name=alt]:visible').fill('Report cover');
    await pop.locator('[data-path="/images"]').dblclick();
    await pop.locator('[data-path="/images/report.png"]').click();
    const choose = pop.locator('[data-part=choose]');
    await expect(choose).toBeEnabled();
    const bounds = await choose.evaluate(button => ({
        bottom: button.getBoundingClientRect().bottom,
        edge: button.closest('pdx-file-manager')!.getBoundingClientRect().bottom,
    }));
    expect(bounds.bottom).toBeLessThanOrEqual(bounds.edge + 1);
    await choose.click();
    const photo = demo.locator('img[alt="Report cover"]');
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate(img => [(img as HTMLImageElement).naturalWidth, (img as HTMLImageElement).naturalHeight])).toEqual([60, 120]);
});
