import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-file-preview', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('local text is literal, fits on a phone, and is released on remove', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    const demo = page.locator('app-demo-comp-file-preview-basic');
    const text = demo.locator('[data-part="previewText"]');
    await expect(text).toContainText('receiving team');
    await demo.locator('input[type=file]').setInputFiles({
        name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('<i>Draft</i>' + 'x'.repeat(100)),
    });
    await expect(text).toContainText('<i>Draft</i>');
    await expect(text.locator('i')).toHaveCount(0);
    expect(await text.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await demo.getByRole('button', { name: 'Remove notes.txt' }).click();
    await expect(text).toContainText('receiving team');
});

test('retry a failed read without fetching a restricted document or an archive', async ({ page }) => {
    const demo = page.locator('app-demo-comp-file-preview-access');
    const count = demo.locator('output');
    const pane = demo.locator('pdx-file-preview');
    await expect(count).toContainText('requests: 0');
    await pane.getByRole('button').press('Enter');
    await expect(pane.getByRole('status')).toBeVisible();
    await pane.getByRole('button').press('Enter');
    await expect(pane.locator('pre')).toContainText('24 cartons');
    await demo.getByRole('button', { name: 'invoice.pdf' }).click();
    await expect(pane.getByRole('status')).toContainText('not allowed');
    await expect(pane.getByRole('button')).toHaveCount(0);
    await demo.getByRole('button', { name: 'photos.zip' }).click();
    await expect(pane).toContainText('application/zip');
    await expect(pane.locator('pre,button,a')).toHaveCount(0);
    await expect(count).toContainText('requests: 2');
});

test('the playground shows a real attachment and its matching source', async ({ page }) => {
    await page.getByRole('button', { name: 'Open playground' }).click();
    const stage = page.locator('.pp-stage pdx-file-preview');
    await expect(stage.locator('[data-part="previewText"]')).toHaveText('Collect at the south entrance.');
    const code = page.locator('.pp-source app-code');
    await expect(code).toContainText(':file="file"');
    await expect(code).toContainText('new File(');
    await expect(code).toContainText('Collect at the south entrance.');
});

test('open a stored or local PDF inline on request, close it and switch back to text', async ({ page }) => {
    const demo = page.locator('app-demo-comp-file-preview-documents');
    const pane = demo.locator('pdx-file-preview');
    const viewer = pane.locator('pdx-pdf-viewer');
    await expect(pane.locator('[data-part=previewOpen]')).toBeVisible();
    await expect(viewer).toHaveCount(0);
    const toggle = pane.locator('[data-part=previewPdf]');
    await toggle.press('Enter');
    await expect(viewer.locator('[data-part=pageCount]')).toContainText('4');
    await expect(viewer.locator('canvas').first()).toBeVisible();
    await toggle.click();
    await expect(viewer).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await demo.getByRole('button', { name: 'Local copy' }).click();
    await toggle.click();
    await expect(viewer.locator('[data-part=pageCount]')).toContainText('4');
    await demo.getByRole('button', { name: 'Delivery CSV' }).click();
    await expect(viewer).toHaveCount(0);
    await expect(toggle).toHaveCount(0);
    await pane.locator('[data-part=previewRead]').click();
    await expect(pane.locator('pre')).toContainText('Warehouse');
    await expect(pane.locator('pre')).toContainText('<pending>');
    await expect(pane.locator('pre pending')).toHaveCount(0);
});
