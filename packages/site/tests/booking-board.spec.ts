import { test, expect } from './fixture';

test('a range drag is one undo step, cancelled gestures do not change history', async ({ page }) => {
    await page.goto('/components/pdx-scheduler', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-scheduler-drag');
    const cards = demo.locator('.drag-demo [data-part=event]');
    await expect(cards).toHaveCount(3);
    const start = demo.locator('.drag-demo [data-row="23"][data-col="0"]');
    const end = demo.locator('.drag-demo [data-row="24"][data-col="0"]');
    // The modal hides background controls from the accessibility tree while open.
    const undo = demo.locator('.drag-demo button').filter({ hasText: 'Undo booking' });
    await start.scrollIntoViewIfNeeded();
    await start.focus();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Escape');
    await expect(undo).toBeDisabled();
    await start.dragTo(end, { steps: 10 });
    const dialog = demo.getByRole('dialog', { name: 'New event' });
    await expect(dialog).toBeVisible();
    await expect(undo).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Site handover');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(cards).toHaveCount(4);
    await undo.click();
    await expect(cards).toHaveCount(3);
    await expect(undo).toBeDisabled();
    await demo.getByRole('button', { name: 'Redo booking' }).click();
    await expect(cards).toHaveCount(4);
});

test('twenty calls remain reachable on a narrow panel and when returning to the grid', async ({ page }) => {
    await page.goto('/components/pdx-scheduler', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-comp-scheduler-drag .dispatch');
    const rows = panel.locator('[data-part=event]');
    await expect(panel.getByText('20 calls start', { exact: false })).toBeVisible();
    await expect(rows).toHaveCount(20);
    await panel.evaluate(el => { el.style.width = '320px'; });
    await expect(panel.locator('pdx-scheduler-agenda')).toBeVisible();
    await expect(rows).toHaveCount(20);
    await expect(panel.getByText('Call 20', { exact: true })).toBeVisible();
    await panel.evaluate(el => { el.style.width = '720px'; });
    await expect(panel.locator('pdx-scheduler-time-grid')).toBeVisible();
    await panel.getByRole('button', { name: 'Show agenda' }).click();
    await expect(panel.locator('pdx-scheduler-agenda')).toBeVisible();
    await expect(rows).toHaveCount(20);
});
