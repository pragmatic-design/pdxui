import { test, expect, hydrated, type Page } from './fixture';

async function browse(page: Page) {
    await page.goto('/components/pdx-file-manager', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const manager = page.locator('app-demo-comp-file-manager-browse pdx-file-manager');
    await expect(manager.locator('[data-part="preview"]')).toBeVisible();
    return manager;
}

test('a metadata-only file cannot be opened, previewed or copied', async ({ page }) => {
    const manager = await browse(page);
    const entry = manager.locator('[data-path="/payroll.txt"]');
    await entry.dblclick();
    await entry.press('Enter');
    await expect(manager.locator('[data-part="previewError"]')).toContainText('not allowed');
    await expect(manager.locator('[data-part="previewRead"]')).toHaveCount(0);
    await expect(page.locator('app-demo-comp-file-manager-browse strong').last()).toHaveText('—');
    await entry.click({ button: 'right' });
    for (const name of ['Open', 'Copy']) {
        await expect(page.getByRole('menuitem', { name, exact: true })).toBeDisabled();
    }
    await page.keyboard.press('Escape');
});

test('read a local text file literally and release each image on switching back', async ({ page }) => {
    const manager = await browse(page);
    const upload = manager.locator('[data-part="picker"]');
    await upload.setInputFiles([
        { name: 'mark.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="32"><circle r="12"/></svg>') },
        { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('<em>Invoice</em>') },
    ]);
    const note = manager.locator('[data-path="/note.txt"]');
    const image = manager.locator('[data-part="previewImage"]');
    await note.click();
    await manager.locator('[data-part="previewRead"]').click();
    const text = manager.locator('[data-part="previewText"]');
    await expect(text).toHaveText('<em>Invoice</em>');
    await expect(text.locator('em')).toHaveCount(0);
    for (let i = 0; i < 10; i++) {
        await manager.locator('[data-path="/mark.svg"]').click();
        await expect(image).toHaveJSProperty('naturalWidth', 72);
        const url = await image.getAttribute('src');
        expect(url).toMatch(/^blob:/);
        await note.click();
        await expect(image).toHaveCount(0);
        const released = await page.evaluate(async src => {
            try {
                await fetch(src);
                return false;
            } catch (error) {
                return error instanceof TypeError;
            }
        }, url!);
        expect(released).toBe(true);
    }
});

for (const width of [375, 1280]) {
    test('modal search focus stays inside the scrollable picker at ' + width, async ({ page }) => {
        await page.setViewportSize({ width, height: 820 });
        await browse(page);
        await page.getByRole('button', { name: 'Attach documents' }).click();
        const dialog = page.getByRole('dialog');
        const search = dialog.getByRole('searchbox');
        await search.focus();
        await search.press('ArrowLeft');
        await expect(search).toBeFocused();
        const result = await search.evaluate(el => {
            const css = getComputedStyle(el);
            const manager = el.closest('pdx-file-manager')!;
            const box = manager.getBoundingClientRect();
            const rect = el.getBoundingClientRect();
            const outset = parseFloat(css.outlineOffset) + parseFloat(css.outlineWidth);
            return {
                visible: css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) >= 2,
                fits: rect.top - outset >= box.top && rect.left - outset >= box.left && rect.right + outset <= box.right,
                overflow: manager.scrollWidth - manager.clientWidth,
            };
        });
        expect(result).toEqual({ visible: true, fits: true, overflow: 0 });
    });
}

test('the cover picker can browse a folder and select only its images', async ({ page }) => {
    await browse(page);
    const demo = page.locator('app-demo-comp-file-manager-modal');
    await demo.getByRole('button', { name: 'Choose cover' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'New folder' })).toBeEnabled();
    await expect(dialog.getByRole('tree')).toBeVisible();
    await dialog.locator('[data-part=entry][data-path="/Campaign"]').dblclick();
    await expect(dialog.locator('[data-part=entry]')).toHaveCount(1);
    await dialog.locator('[data-path="/Campaign/poster.svg"]').dblclick();
    await expect(demo.locator('output').first()).toHaveText('poster.svg');
});

test('modal selection commits only confirmed files and restores the trigger', async ({ page }) => {
    await browse(page);
    const demo = page.locator('app-demo-comp-file-manager-modal');
    const cover = demo.getByRole('button', { name: 'Choose cover' });
    const attach = demo.getByRole('button', { name: 'Attach documents' });
    const dialog = page.getByRole('dialog');
    await expect(demo.locator('pdx-file-manager')).toHaveCount(0);
    await cover.press('Enter');
    await expect(dialog.locator('[data-part=entry]')).toHaveCount(2);
    await expect(dialog.locator('[data-part=entry][data-kind=file]')).toHaveCount(1);
    await dialog.locator('[data-path="/cover.svg"]').dblclick();
    await expect(cover).toBeFocused();
    await expect(demo.locator('output').first()).toHaveText('cover.svg');
    await attach.click();
    await expect(dialog.locator('[data-part=entry]')).toHaveCount(3);
    await expect(dialog.locator('[data-part=entry][data-kind=file]')).toHaveCount(2);
    await dialog.locator('[data-path="/brief.txt"]').click();
    await dialog.locator('[data-path="/sales.csv"]').click({ modifiers: ['Control'] });
    await dialog.locator('[data-part=choose]').click();
    await expect(attach).toBeFocused();
    const result = demo.locator('output').last();
    await expect(result).toHaveText('brief.txt, sales.csv');
    for (const escape of [true, false]) {
        await attach.click();
        await expect(dialog.locator('[data-part=choose]')).toBeDisabled();
        await dialog.locator('[data-path="/brief.txt"]').click();
        if (escape) await page.keyboard.press('Escape');
        else await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(attach).toBeFocused();
        await expect(result).toHaveText('brief.txt, sales.csv');
        await expect(demo.locator('pdx-file-manager')).toHaveCount(0);
    }
});

test('image editor distinguishes a local photo from a stored one', async ({ page }) => {
    await page.goto('/components/pdx-image-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const local = page.locator('app-demo-comp-image-editor-open');
    const stored = page.locator('app-demo-comp-image-editor-provider');
    const trigger = stored.getByRole('button', { name: 'Choose from photo library' });
    await expect(stored.locator('app-file-picker button')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose a photo', exact: true })).toHaveCount(1);
    await local.locator('input[type=file]').setInputFiles({
        name: 'pixel.png', mimeType: 'image/png',
        buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
    });
    await expect(local.locator('.demo-row')).toContainText('image/png');
    await trigger.click();
    const modal = page.getByRole('dialog', { name: 'Choose from photo library' });
    await modal.locator('[data-path="/photos/landscape.png"]').dblclick();
    await expect(trigger).toBeFocused();
    await expect(stored).toContainText('Editing /photos/landscape.png');
    await expect(local.locator('.demo-row')).toContainText('image/png');
});
