import { test, expect, hydrated } from './fixture';

test('review attachments locally, switch, close with Escape and remove the current file', async ({ page }) => {
    await page.goto('/components/pdx-file-upload', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const zone = page.locator('app-demo-comp-file-upload-list pdx-file-upload');
    const toggle = (name: string) => zone.getByRole('button', { name: 'Preview ' + name, exact: true });
    const pane = zone.locator('[data-part="preview"]');
    await expect(zone.locator('[data-part="file"]')).toHaveCount(3);
    await expect(pane).toHaveCount(0);
    const image = toggle('mountains.svg');
    await image.press('Enter');
    await expect(pane.locator('img')).toHaveJSProperty('complete', true);
    expect(await pane.locator('img').evaluate(el => el instanceof HTMLImageElement && el.naturalWidth)).toBeGreaterThan(0);
    const text = toggle('visit.txt');
    await text.click();
    await expect(pane).toHaveCount(1);
    await expect(pane.locator('pre')).toContainText('South entrance');
    await expect(image).toHaveAttribute('aria-expanded', 'false');
    await pane.locator('pre').press('Escape');
    await expect(pane).toHaveCount(0);
    await expect(text).toBeFocused();
    await text.press('Space');
    await expect(pane.locator('pre')).toBeVisible();
    await zone.getByRole('button', { name: 'Remove visit.txt' }).click();
    await expect(pane).toHaveCount(0);
    await expect(zone.locator('[data-part="file"]')).toHaveCount(2);
});
