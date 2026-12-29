import { test, expect, hydrated } from './fixture';

test('icon commands expose both an accessible name and a tooltip', async ({ page }) => {
    await page.goto('/components/pdx-image-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const buttons = page.locator('pdx-image-editor').first().locator('[data-part=toolbar] button[aria-label]');
    await expect(buttons.first()).toBeVisible();
    for (const button of await buttons.all()) {
        expect(await button.getAttribute('title')).toBe(await button.getAttribute('aria-label'));
    }
});

for (const mobile of [false, true]) {
    test.describe(mobile ? 'mobile RTL' : 'desktop', () => {
        test.use({ hasTouch: mobile, viewport: { width: mobile ? 390 : 1280, height: 900 } });
        test('lock, hide, style, reorder and restore a caption', async ({ page }) => {
            await page.goto('/components/pdx-image-editor', { waitUntil: 'domcontentloaded' });
            await hydrated(page);
            const demo = page.locator('app-demo-comp-image-editor-annotate');
            if (mobile) await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
            const layers = demo.locator('.pdx-image-layers');
            const summary = layers.locator('summary');
            if (mobile) await summary.tap();
            else await summary.press('Enter');
            const caption = layers.locator('div').filter({ hasText: 'The summit' }).last();
            const tool = caption.getByRole('button');
            await expect(demo.locator('[data-part=annotation]')).toHaveCount(3);
            if (mobile) {
                // Labels may wrap to different rows. In RTL each box precedes its text on the right.
                for (const name of ['Hidden', 'Locked']) {
                    expect(await caption.getByLabel(name).evaluate(input => {
                        const label = input.closest('label')!.getBoundingClientRect();
                        return input.getBoundingClientRect().left > label.left + label.width / 2;
                    })).toBe(true);
                }
            }
            await caption.getByLabel('Locked').check();
            await expect(tool).toBeDisabled();
            await expect(demo.locator('[data-part=annotation]')).toHaveCount(2);
            await caption.getByLabel('Locked').uncheck();
            await caption.getByLabel('Hidden').check();
            await expect(demo.locator('[data-part=annotation]')).toHaveCount(2);
            await caption.getByLabel('Hidden').uncheck();
            if (mobile) await tool.tap();
            else await tool.press('Enter');
            const font = demo.getByLabel('Typeface');
            await font.selectOption('Georgia');
            const alpha = demo.locator('[data-part=annotateOpacity]');
            await alpha.fill('45');
            await alpha.press('Tab');
            await expect(alpha).toHaveValue('45');
            await expect(demo.locator('[data-part=annotateColor]')).toBeVisible();
            await demo.getByRole('button', { name: 'Save project' }).click();
            await font.selectOption('Verdana');
            await alpha.fill('80');
            await alpha.press('Tab');
            await expect(font).toHaveValue('Verdana');
            await expect(alpha).toHaveValue('80');
            await demo.locator('[data-part=annotateBackward]').click();
            await expect(demo.locator('pre.edits')).toContainText('["ellipse","text","arrow"]');
            await demo.getByRole('button', { name: 'Restore project' }).click();
            await expect(demo.locator('pre.edits')).toContainText('["ellipse","arrow","text"]');
            await tool.click();
            await expect(font).toHaveValue('Georgia');
            await expect(alpha).toHaveValue('45');
        });
    });
}
