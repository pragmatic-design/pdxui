import { readFile } from 'node:fs/promises';
import { test, expect } from './fixture';

test('a bookmark can wait without the ticket server or live updates', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/infra/network', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-network-queue');
    await expect(panel.locator('pre.pdx-txt-small')).toContainText('const bookmarks = createOutbox()');
    await panel.getByRole('button', { name: 'Save article' }).click();
    await expect(panel.locator('output')).toContainText('1 pending');
    await panel.getByRole('button', { name: 'Reconnect bookmark' }).click();
    await expect(panel.locator('output')).toHaveText('Saved to reading list');
    await panel.getByRole('button', { name: 'Try again' }).click();
    await expect(panel.locator('output')).toContainText('Offline preview');
    await expect(page.locator('[data-queued]')).toContainText('Queue empty');
    const feed = page.locator('app-demo-infra-network-feed');
    await feed.getByRole('button', { name: 'Mark delivered' }).click();
    await feed.getByRole('button', { name: 'Replay revision 1' }).click();
    await expect(feed.locator('output')).toHaveText('Delivered · revision 2 · 1 ignored');
    for (const dir of ['ltr', 'rtl']) {
        await panel.evaluate((element, value) => element.setAttribute('dir', value), dir);
        expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
});

test('one button downloads a report without mounting a file picker inside it', async ({ page }) => {
    await page.goto('/infra/transfers', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-transfers-report');
    await expect(panel.locator('pdx-file-upload, pdx-file-manager')).toHaveCount(0);
    const received = page.waitForEvent('download');
    await panel.getByRole('button', { name: 'Export sales CSV' }).click();
    const file = await received;
    expect(file.suggestedFilename()).toBe('sales.csv');
    expect(await readFile(await file.path(), 'utf8')).toBe('month,sales\nMay,120\nJune,165\n');
});

test('three edits during one write produce two requests', async ({ page }) => {
    await page.goto('/infra/forms', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-forms-draft');
    await panel.getByRole('button', { name: 'Make three edits' }).click();
    const confirm = panel.getByRole('button', { name: 'Confirm current write' });
    await confirm.click();
    await expect(panel.locator('output')).toContainText('June · 2 requests');
    await confirm.click();
    await expect(panel.locator('output')).toContainText('June report v3 · 2 requests');
    await expect(confirm).toBeDisabled();
});

for (const [topic, name] of [
    ['focus', 'group-horizontal'], ['drag', 'keyboard'], ['positioning', 'placement'], ['selection', 'grid'],
]) {
    test(topic + ' example stays inside its card on a narrow phone', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto('/infra/' + topic, { waitUntil: 'networkidle' });
        const cards = page.locator('app-demo-infra-' + topic + '-' + name + ' section');
        await expect(cards).toHaveCount(topic === 'positioning' ? 2 : 1);
        for (const section of await cards.all()) {
            await expect(section).toBeVisible();
            for (const dir of ['ltr', 'rtl']) {
                await section.evaluate((node, value) => node.setAttribute('dir', value), dir);
                expect(await section.evaluate(node => node.scrollWidth - node.clientWidth), dir).toBeLessThanOrEqual(1);
            }
        }
    });
}

test('direct checkboxes and row selection share one set of keys', async ({ page }) => {
    await page.goto('/infra/selection', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-selection-grid');
    const boxes = panel.getByRole('checkbox');
    await boxes.nth(1).click();
    // A local signal updates the row without a fetch. Bound the wait to catch a stalled selection.
    await expect(panel.locator('.grid-row.selected')).toHaveCount(1, { timeout: 1500 });
    await expect(boxes.first()).toHaveJSProperty('indeterminate', true);
    await boxes.first().click();
    await expect(panel.locator('.grid-row.selected')).toHaveCount(5);
    await panel.getByText('Alice Johnson', { exact: true }).click();
    await expect(boxes.first()).not.toBeChecked();
    await expect(boxes.nth(1)).not.toBeChecked();
    await expect(panel.locator('.grid-row.selected')).toHaveCount(4);
});
test('keyboard drag and focus groups use the gestures shown in the examples', async ({ page }) => {
    await page.goto('/infra/drag', { waitUntil: 'networkidle' });
    const handle = page.locator('app-demo-infra-drag-keyboard .drag-box-small');
    await handle.focus();
    const x = () => handle.evaluate(node => node.getBoundingClientRect().x);
    const start = await x();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await expect.poll(x).toBeGreaterThan(start);
    await page.keyboard.press('Escape');
    await expect.poll(x).toBe(start);
    await page.goto('/infra/focus', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-focus-group-horizontal');
    await panel.getByRole('tab', { name: 'Dashboard' }).click();
    await page.keyboard.press('ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Users' })).toBeFocused();
    await expect(panel.locator('output')).toContainText('Dashboard');
    await page.keyboard.press('Enter');
    await expect(panel.locator('output')).toContainText('Users');
});
