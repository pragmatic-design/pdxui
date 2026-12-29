import { test, expect, hydrated } from './fixture';

test('Gantt cascades a keyboard move over the weekend and undoes the whole plan', async ({ page }) => {
    await page.goto('/components/pdx-scheduler', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-scheduler-gantt');
    await demo.getByRole('button', { name: 'Plan the launch' }).click();
    const status = demo.locator('p[role="status"]');
    await expect(status).toContainText('2026-06-05');
    const critical = demo.locator('p').filter({ hasText: /^Critical tasks/ });
    await expect(critical).toHaveText('Critical tasks · Brief, Design, Publish');
    const copy = demo.getByRole('grid', { name: 'Dependencies' }).locator('[data-row-id="copy"]');
    await expect(copy.locator('[data-field="float"]')).toHaveText('1');
    const bar = demo.locator('[data-part="event"][data-id="brief"] [data-part="eventButton"]').first();
    await bar.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(status).toContainText('2026-06-08');
    const release = demo.getByRole('grid', { name: 'Dependencies' }).getByRole('row').filter({ hasText: 'Publish' });
    await expect(release).toContainText('2026-06-08');
    await demo.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(release).toContainText('2026-06-05');
    await demo.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(release).toContainText('2026-06-08');
    await demo.getByRole('button', { name: 'Extend design' }).click();
    await expect(release).toContainText('2026-06-09');
    await expect(copy.locator('[data-field="float"]')).toHaveText('2');
    await demo.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(copy.locator('[data-field="float"]')).toHaveText('1');
});

test('Gantt rejects a premature start and accepts a pointer move in the same lane', async ({ page }) => {
    await page.goto('/components/pdx-scheduler', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-scheduler-gantt');
    await demo.getByRole('button', { name: 'Plan the launch' }).click();
    const status = demo.locator('p[role="status"]');
    const design = demo.locator('[data-part="event"][data-id="design"] [data-part="eventButton"]').first();
    await design.press('Space');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(status).toContainText('after all prerequisites');
    await expect(status).toContainText('2026-06-05');
    await expect(demo.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();

    const brief = demo.locator('[data-part="event"][data-id="brief"] [data-part="eventButton"]').first();
    await brief.scrollIntoViewIfNeeded();
    const start = await brief.boundingBox();
    const day = await demo.locator('[data-row="0"][data-col="1"]').boundingBox();
    if (!start || !day) throw new Error('Expected the first bar and workday to be visible');
    const x = start.x + day.width / 2;
    const y = start.y + start.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + day.width, y, { steps: 10 });
    await page.mouse.up();
    await expect(status).toHaveText('Publish on 2026-06-08.');
    await expect(demo.locator('[data-part="event"][data-id="publish"]')).toHaveCount(1);
});
