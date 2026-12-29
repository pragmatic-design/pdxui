import { test, expect } from './fixture';

test('row, toolbar, menu and palette share the archive rule and undo', async ({ page }) => {
    await page.goto('/components/pdx-command', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-command-archive');
    const status = demo.locator('.support-ticket [role=status]');
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const row = button('Archive');
    const toolbar = button('Archive ticket');
    await expect(status).toHaveText('Open');
    await button('Revoke access').click();
    await expect(row).toBeDisabled();
    await expect(toolbar).toBeDisabled();
    await button('Find action').click();
    await expect(demo.getByRole('option')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Escape');
    await expect(status).toHaveText('Read only');
    await button('Allow access').click();
    for (const invoke of [
        () => row.click(),
        () => toolbar.click(),
        async () => {
            await button('More').click();
            await page.getByRole('menuitem', { name: 'Archive ticket' }).click();
        },
        async () => {
            await button('Find action').click();
            await expect(demo.getByRole('combobox')).toBeFocused();
            await page.keyboard.press('Enter');
        },
    ]) {
        await invoke();
        await expect(status).toHaveText('Archived');
        await expect(row).toBeDisabled();
        await expect(toolbar).toBeDisabled();
        await button('Undo').click();
        await expect(status).toHaveText('Open');
        await expect(row).toBeEnabled();
    }
});

test('Ctrl+Enter belongs to the focused ticket and follows the translated label', async ({ page }) => {
    await page.goto('/components/pdx-command', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-command-archive').first();
    const status = demo.locator('.support-ticket [role=status]');
    await expect(status).toHaveText('Open');
    await demo.evaluate(host => {
        Object.assign(host, { archiveLabel: 'Archivia ticket' });
        const editor = document.createElement('textarea');
        host.querySelector('section')!.append(editor);
    });
    const toolbar = demo.getByRole('button', { name: 'Archivia ticket' });
    await expect(toolbar).toBeVisible();
    await demo.locator('textarea').focus();
    await page.keyboard.press('Control+Enter');
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Open');
    await demo.getByRole('button', { name: 'Find action' }).click();
    await expect(demo.getByRole('option')).toContainText('Archivia ticket');
    await expect(demo.getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Open');
    await toolbar.focus();
    await toolbar.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true });
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Open');
    // Use a non-action button to distinguish the shortcut from a native Enter click.
    await demo.getByRole('button', { name: 'Find action' }).focus();
    await page.keyboard.press('Control+Enter');
    await expect(status).toHaveText('Archived');
    await expect(demo.getByRole('combobox')).toBeHidden();
    await expect(demo.getByRole('button', { name: 'Find action' })).toBeFocused();
});
