import { test, expect, hydrated } from './fixture';

test('local hints preserve focus, insert with keyboard, reveal signatures and undo', async ({ page }) => {
    await page.goto('/components/pdx-code-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-code-editor-hints');
    const field = demo.locator('textarea');
    const hints = demo.locator('.pdx-ce-hints');
    await expect(field).toBeEditable();
    await field.press('Control+End');
    await field.press('Control+Space');
    await expect(hints).toContainText('freight(weight, rate)');
    await expect(field).toBeFocused();
    await field.press('Enter');
    await expect(field).toHaveValue(/freight$/);
    await field.press('Control+z');
    await expect(field).toHaveValue(/fre$/);
    await field.press('Control+Shift+z');
    await field.pressSequentially('(');
    await field.press('Control+Shift+Space');
    await expect(hints).toContainText('freight(weight, rate)');
    await field.press('Escape');
    await expect(hints).toHaveCount(0);
    await demo.getByRole('button', { name: 'Use JavaScript' }).click();
    await expect(demo.locator('[data-token=keyword]').first()).toHaveText('function');
    await expect(field).toHaveValue(/freight\($/);
});

test('JSON source offers schema keys, never publishes invalid drafts and restores them across views', async ({ page }) => {
    await page.goto('/components/pdx-json-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-json-editor-source');
    const editor = demo.locator('pdx-json-editor');
    const field = demo.locator('textarea');
    const saved = demo.locator('output');
    await expect(field).toBeEditable();
    await field.fill('{');
    await expect(editor.locator('[role=status]')).toContainText(/line 1/);
    await expect(saved).toContainText('Field notes');
    await demo.getByRole('button', { name: 'Edit fields' }).click();
    await expect(field).toHaveCount(0);
    await demo.getByRole('button', { name: 'Edit source' }).click();
    await expect(field).toHaveValue('{');
    await expect(field).toBeEditable();
    await field.press('Control+End');
    await field.press('Control+Space');
    await expect(demo.locator('.pdx-ce-hints')).toContainText('Page title');
    await field.press('ArrowDown');
    await field.press('Enter');
    await field.pressSequentially('}');
    await expect(saved).toContainText('"published":false');
    await expect(editor.locator('[data-token=literal]')).toHaveText('false');
    await field.fill('[]');
    await expect(editor.locator('[role=status]')).toContainText('Expected a JSON object');
    await expect(saved).toContainText('"published":false');
});

test('the diff tokenizes both layouts without losing line highlights', async ({ page }) => {
    await page.goto('/components/pdx-diff-viewer', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const viewer = page.locator('app-demo-comp-diff-viewer-basic pdx-diff-viewer');
    for (const layout of ['split', 'unified']) {
        await viewer.locator('[data-command=' + layout + ']').click();
        const cell = viewer.locator('[data-part=row] [data-kind=add]').first();
        await expect(cell.locator('[data-token=keyword]')).toHaveText('const');
        await expect(cell.locator('mark')).toHaveText('weekend ? 21 : ');
        await expect(cell.locator('mark [data-token=literal]')).toHaveText('21');
        const colors = await cell.evaluate(el => ['mark', 'mark [data-token=literal]'].map(s => getComputedStyle(el.querySelector(s)!).color));
        expect(colors[0]).toBe(colors[1]);
    }
});
