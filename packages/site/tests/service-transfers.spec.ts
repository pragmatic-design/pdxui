import { readFile } from 'node:fs/promises';
import { test, expect } from './fixture';

test('two simultaneous sends, a refusal, a resume and a queue cancellation', async ({ page }) => {
    await page.setViewportSize({ width: 380, height: 900 });
    await page.goto('/infra/transfers', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-comp-file-upload-transfer');
    const sample = panel.getByRole('button', { name: 'Try three files' });
    const sends = panel.locator('[data-sends]');
    await sample.click();
    await expect(sends).toHaveText('2 active · 0 delivered');
    await expect(panel.locator('[data-receipt]')).toContainText('4 of 12 bytes confirmed');
    await panel.getByRole('button', { name: 'Resume from byte 4' }).click();
    await expect(sends).toHaveText('0 active · 3 delivered');
    await expect(panel.locator('[data-receipt]')).toContainText('12 of 12 bytes confirmed · resumed at 4');
    await sample.click();
    await expect(sends).toHaveText('2 active · 0 delivered');
    await panel.getByRole('button', { name: 'Cancel all' }).click();
    await expect(sends).toHaveText('0 active · 0 delivered');
    await expect(panel.locator('[data-part="file"]')).toHaveCount(0);
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test('discard a partial report, resume another and save exactly its bytes', async ({ page }) => {
    await page.setViewportSize({ width: 380, height: 900 });
    await page.goto('/infra/transfers', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-comp-file-manager-transfer');
    const status = panel.locator('[data-bytes]');
    const row = (name: string) => panel.locator('[data-part="entryName"]').filter({ hasText: name });
    await row('items.csv').dblclick();
    await expect(status).toHaveText('Paused · 8 / 28 bytes');
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(status).toHaveText('Cancelled · 0 / 0 bytes');
    await row('orders.csv').dblclick();
    await expect(status).toHaveText('Paused · 8 / 22 bytes');
    const save = panel.getByRole('button', { name: 'Save file' });
    await expect(save).toBeDisabled();
    await panel.getByRole('button', { name: 'Resume download' }).click();
    await expect(status).toHaveText('Ready · 22 / 22 bytes');
    const download = page.waitForEvent('download');
    await save.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('orders.csv');
    expect(await readFile(await file.path(), 'utf8')).toBe('order,total\nA,25\nB,50\n');
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});
