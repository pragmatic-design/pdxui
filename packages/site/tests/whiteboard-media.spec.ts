import { test, expect, hydrated } from './fixture';

test('paste an image, undo, redo, attach a PDF and reopen a portable board', async ({ page }) => {
    await page.goto('/components/pdx-whiteboard', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-whiteboard-media');
    const board = demo.locator('pdx-whiteboard');
    const canvas = board.locator('[data-part=canvas] svg').first();
    await expect(canvas).toBeVisible();
    await canvas.evaluate(async el => {
        const image = document.createElement('canvas');
        const png = await new Promise<Blob>(resolve => image.toBlob(b => resolve(b!)));
        const files = new DataTransfer();
        files.items.add(new File([png], 'idea.png', { type: 'image/png' }));
        el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: files }));
    });
    const nodes = board.locator('[data-node]');
    await expect(nodes.locator('image')).toHaveCount(1);
    await expect(demo.locator('pdx-file-preview')).toContainText('idea.png');
    await board.getByRole('button', { name: 'Undo' }).click();
    await expect(nodes).toHaveCount(0);
    await board.getByRole('button', { name: 'Redo' }).click();
    await expect(nodes.locator('image')).toHaveCount(1);
    const picker = demo.locator('input[type=file]');
    for (const [mimeType, buffer] of [['image/svg+xml', Buffer.from('<svg/>')], ['image/png', Buffer.from('not PNG')], ['video/mp4', Buffer.alloc(2097153)]] as const) {
        await picker.setInputFiles({ name: 'bad', mimeType, buffer });
        await expect(demo.getByRole('alert')).toHaveText(buffer.length > 2097152 ? /2 MiB/ : /supported file/);
        await expect(nodes).toHaveCount(1);
    }
    await picker.setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.5\n%%EOF') });
    await expect(nodes).toHaveCount(2);
    await expect(demo.locator('[data-part=previewPdf]')).toBeVisible();
    const routing = demo.getByLabel('New connector');
    const tip = demo.getByLabel('Arrowheads');
    const stroke = demo.getByRole('combobox', { name: 'Line', exact: true });
    await routing.selectOption('orthogonal');
    await tip.selectOption('both');
    await stroke.selectOption('dashed');
    await demo.getByRole('button', { name: 'Save a copy' }).click();
    await routing.selectOption('straight');
    await tip.selectOption('none');
    await stroke.selectOption('solid');
    await board.getByRole('button', { name: 'Undo' }).click();
    await expect(nodes).toHaveCount(1);
    await demo.getByRole('button', { name: 'Reopen copy' }).click();
    await expect(routing).toHaveValue('orthogonal');
    await expect(tip).toHaveValue('both');
    await expect(stroke).toHaveValue('dashed');
    await expect(nodes).toHaveCount(2);
    await nodes.filter({ hasText: 'plan.pdf' }).click();
    await expect(demo.locator('[data-part=previewPdf]')).toBeVisible();
    const file = await board.evaluate(el => (el as HTMLElement & { save(): string }).save());
    expect(file).toContain('data:application/pdf;base64,');
    expect(file).not.toContain('blob:');
});
