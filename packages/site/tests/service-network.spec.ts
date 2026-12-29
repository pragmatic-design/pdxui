import { test, expect, type Page } from './fixture';

async function open(page: Page) {
    await page.goto('/infra/network', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-network-ticket');
    await expect(panel.getByRole('button', { name: 'Work offline' })).toBeVisible();
    return panel;
}

test('replays a durable FIFO after reload and separates pending edits from confirmed data', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const panel = await open(page);
    const confirmed = panel.locator('[data-confirmed]');
    const queue = panel.locator('[data-queued]');
    await panel.getByRole('button', { name: 'Work offline' }).click();
    for (const title of ['Review invoice', 'Request a credit note']) {
        await panel.locator('pdx-input input').fill(title);
        await panel.getByRole('button', { name: 'Queue edit' }).click();
        await expect(queue).toContainText(title);
    }
    await expect(confirmed).toContainText('Retry invoice export');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(queue.locator('li')).toHaveText(['Review invoice', 'Request a credit note']);
    await expect(confirmed).toContainText('Revision 1');
    await panel.getByRole('button', { name: 'Reconnect' }).click();
    await expect(confirmed).toContainText('Revision 3');
    await expect(confirmed).toContainText('Request a credit note');
    await expect(queue.locator('li')).toHaveCount(0);
    await expect(panel.locator('[data-log]')).toContainText('Replayed 2 edits');
    for (const dir of ['ltr', 'rtl']) {
        const card = panel.locator('[data-ticket]');
        await card.evaluate((el, d) => el.setAttribute('dir', d), dir);
        expect(await card.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
    }
});

test('rejects duplicate and older events and reconnects to peer edits once', async ({ page, context }) => {
    const panel = await open(page);
    const peer = await context.newPage();
    const other = await open(peer);
    for (const [title, revision] of [['Updated in another tab', 2], ['Final revision', 3]] as const) {
        if (revision === 3) await panel.getByRole('button', { name: 'Pause feed' }).click();
        await other.locator('pdx-input input').fill(title);
        await other.getByRole('button', { name: 'Save edit' }).click();
        await expect(other.locator('[data-confirmed]')).toContainText(title);
        if (revision === 3) {
            await expect(panel.locator('[data-confirmed]')).toContainText('Updated in another tab');
            await panel.getByRole('button', { name: 'Resume feed' }).click();
        }
        await expect(panel.locator('[data-confirmed]')).toContainText(title);
        await expect(panel.locator('[data-updates]')).toHaveText(String(revision - 1));
    }
    await panel.getByRole('button', { name: 'Send duplicate' }).click();
    await panel.getByRole('button', { name: 'Send older event' }).click();
    await expect(panel.locator('[data-ignored]')).toHaveText('2');
    await expect(panel.locator('[data-confirmed]')).toContainText('Final revision');
    await peer.close();
});

test('a rejected write leaves a retryable draft while the browser is online', async ({ page }) => {
    const panel = await open(page);
    const field = panel.locator('pdx-input input');
    await field.fill('Recover me');
    await panel.getByRole('switch', { name: 'Reject next save' }).click();
    await panel.getByRole('button', { name: 'Save edit' }).click();
    await expect(panel.locator('[data-log]')).toContainText('Rejected');
    await expect(field).toHaveValue('Recover me');
    await expect(panel.locator('[data-confirmed]')).toContainText('Revision 1');
    await panel.getByRole('button', { name: 'Save edit' }).click();
    await expect(panel.locator('[data-confirmed]')).toContainText('Recover me');
});

test('browser reconnection flushes queued edits without an extra button press', async ({ page, context }) => {
    const panel = await open(page);
    await context.setOffline(true);
    await expect(panel.getByText('Browser offline', { exact: true })).toBeVisible();
    await panel.locator('pdx-input input').fill('Browser offline edit');
    await panel.getByRole('button', { name: 'Queue edit' }).click();
    await expect(panel.locator('[data-queued] li')).toHaveText('Browser offline edit');
    await context.setOffline(false);
    await expect(panel.locator('[data-confirmed]')).toContainText('Browser offline edit');
    await expect(panel.locator('[data-queued] li')).toHaveCount(0);
    await expect(panel.locator('[data-updates]')).toHaveText('1');
});

test('a rejected draft from the queue cannot replace text still being edited', async ({ page }) => {
    const panel = await open(page);
    await panel.getByRole('switch', { name: 'Reject next save' }).click();
    await panel.getByRole('button', { name: 'Work offline' }).click();
    const input = panel.locator('pdx-input input');
    await input.fill('Queued version');
    await panel.getByRole('button', { name: 'Queue edit' }).click();
    await expect(panel.locator('[data-queued] li')).toHaveText('Queued version');
    await input.fill('Still typing');
    await panel.getByRole('button', { name: 'Reconnect' }).click();
    await expect(panel.locator('[data-log]')).toContainText('Rejected');
    await expect(input).toHaveValue('Still typing');
    await expect(panel.locator('[data-rejected]')).toContainText('Queued version');
    await panel.getByRole('button', { name: 'Discard rejected edit' }).click();
    await expect(input).toHaveValue('Still typing');
    await expect(panel.locator('[data-rejected]')).toHaveCount(0);
});

test('the editor aligns its action and uses one spacing rule per row', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const panel = await open(page);
    const field = panel.locator('.editor pdx-input');
    const action = panel.getByRole('button', { name: 'Save edit' });
    await expect(field).toBeVisible();
    const bottom = (el: typeof field) => el.evaluate(e => e.getBoundingClientRect().bottom);
    expect(Math.abs(await bottom(field) - await bottom(action))).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 360, height: 800 });
    const stats = panel.locator('[data-updates]').locator('..');
    const duplicate = panel.getByRole('button', { name: 'Send duplicate' });
    const gap = await duplicate.evaluate(e => e.getBoundingClientRect().top) - await bottom(stats);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThanOrEqual(24);
});
