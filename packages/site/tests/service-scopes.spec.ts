import { test, expect } from './fixture';

test('nested providers and the detachable preview have independent lifetimes', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto('/infra/context', { waitUntil: 'networkidle' });
    const scope = page.locator('app-demo-infra-context-scope');
    const preview = page.locator('app-demo-infra-context-preview');
    await expect(scope.locator('output')).toHaveText(['Workspace', 'Project']);
    await scope.getByRole('switch', { name: 'Project override' }).click();
    await expect(scope.locator('output')).toHaveText(['Workspace', 'Workspace']);
    await scope.getByRole('switch', { name: 'Project override' }).click();
    await expect(scope.locator('output')).toHaveText(['Workspace', 'Project']);
    const panel = preview.locator('[data-pdx-portal]');
    for (const dir of ['ltr', 'rtl']) {
        await preview.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        await preview.getByRole('button', { name: 'Open preview' }).click();
        await expect(panel).toHaveText('Project · revision 1');
        await preview.getByRole('button', { name: 'Edit draft' }).click();
        await expect(panel).toHaveText('Project · revision 2');
        await preview.getByRole('button', { name: 'Close preview' }).click();
        await expect(panel).toHaveCount(0);
        await expect(preview.locator('output')).toHaveText('Disconnected');
        expect(await preview.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
});

test('the publish shortcut obeys the same permission as the button and stays in its scope', async ({ page }) => {
    await page.goto('/infra/commands', { waitUntil: 'networkidle' });
    const access = page.locator('app-demo-infra-commands-publish');
    const role = access.getByRole('switch', { name: 'Publisher role' });
    await role.click();
    await role.press('Control+Enter');
    await expect(access.locator('output')).toHaveText('Preview published');
    await access.getByRole('switch', { name: 'Preview release' }).click();
    await page.getByRole('group', { name: 'Order' }).getByText('Add seat').press('Control+Enter');
    // Flush the shortcut handler and the following render before reading the unchanged output.
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(access.locator('output')).toHaveText('Preview published');
    await role.click();
    await role.press('Meta+Enter');
    // Flush the shortcut handler and the following render before reading the unchanged output.
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(access.locator('output')).toHaveText('Preview published');
    await role.click();
    await role.press('Meta+Enter');
    await expect(access.locator('output')).toHaveText('Published');
});

test('only accepted task edits play a local cue and playback failure preserves the save', async ({ page }) => {
    await page.addInitScript(() => {
        let plays = 0;
        HTMLMediaElement.prototype.play = async function () {
            document.body.dataset.plays = String(++plays);
            if (plays === 1) throw new DOMException('Denied', 'NotAllowedError');
        };
        const release = URL.revokeObjectURL;
        URL.revokeObjectURL = url => {
            if (url.startsWith('blob:')) document.body.dataset.released = String(Number(document.body.dataset.released || 0) + 1);
            release(url);
        };
    });
    await page.goto('/components/pdx-kanban', { waitUntil: 'networkidle' });
    const board = page.locator('app-demo-comp-kanban-card');
    const settings = board.getByRole('button', { name: 'Board settings' });
    const add = async (name: string) => {
        await board.getByRole('button', { name: 'New task' }).click();
        await board.getByRole('textbox', { name: 'Task title' }).fill(name);
        await board.getByRole('button', { name: 'Add task' }).click();
    };
    await settings.click();
    await board.getByText('Save sound', { exact: true }).click();
    await board.locator('input[type=file]').setInputFiles({ name: 'local.wav', mimeType: 'audio/wav', buffer: Buffer.from('mock') });
    const status = board.locator('p[role=status]');
    const sound = board.getByRole('switch', { name: 'Play on save' });
    await add('Silent');
    await expect(status).toHaveText('Saved');
    await settings.click();
    await sound.click();
    await board.getByRole('switch', { name: 'Simulate conflict' }).click();
    await add('Rejected');
    await expect(status).toContainText('Conflict');
    const body = page.locator('body');
    await expect(body).not.toHaveAttribute('data-plays');
    await settings.click();
    await board.getByRole('switch', { name: 'Simulate conflict' }).click();
    await add('First edit');
    await settings.click();
    await expect(board.locator('output')).toHaveText('Sound unavailable');
    await expect(status).toHaveText('Saved');
    await expect(board.getByText('First edit', { exact: true })).toBeVisible();
    await add('Next edit');
    await settings.click();
    await expect(body).toHaveAttribute('data-plays', '2');
    await board.getByRole('button', { name: 'Stop sound' }).click();
    await expect(board.locator('output')).toHaveText('Stopped');
    await sound.click();
    await expect(body).toHaveAttribute('data-released', '2');
});
