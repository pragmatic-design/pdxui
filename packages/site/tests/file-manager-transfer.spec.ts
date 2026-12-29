import { test, expect } from './fixture';

for (const mode of ['picker', 'drop']) {
    test('a first upload via ' + mode + ' lists and selects the entire batch', async ({ page }) => {
        await page.goto('/components/pdx-file-manager', { waitUntil: 'networkidle' });
        const manager = page.locator('app-demo-comp-file-manager-browse pdx-file-manager');
        const button = manager.locator('[data-part="upload"]');
        await expect(button).toBeEnabled();
        const names = ['queued-a.txt', 'queued-b.txt'];
        if (mode === 'picker') {
            const chooser = page.waitForEvent('filechooser');
            await button.click();
            await (await chooser).setFiles(names.map(name => ({ name, buffer: Buffer.from(name), mimeType: 'text/plain' })));
        } else {
            const files = await page.evaluateHandle(paths => {
                const transfer = new DataTransfer();
                for (const name of paths) transfer.items.add(new File([name], name, { type: 'text/plain' }));
                return transfer;
            }, names);
            await manager.locator('[data-part="area"]').dispatchEvent('drop', { dataTransfer: files });
            await files.dispose();
        }
        const selected = manager.locator('[data-part="entry"][aria-selected="true"] [data-part="entryName"]');
        await expect(selected).toHaveText(names);
        await expect(manager.locator('[data-part="progress"]')).toHaveCount(0);
    });
}
