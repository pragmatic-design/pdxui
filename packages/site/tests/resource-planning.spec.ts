import { test, expect, hydrated } from './fixture';

test('planning lanes split shared work and reject excess load without changing the source', async ({ page }) => {
    await page.goto('/components/pdx-scheduler', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-scheduler-planning');
    const status = demo.locator('output');
    await expect(status).toContainText('3 segments');
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator('[data-part=event][data-id="rec:0"]')).toHaveCount(2);
    const plan = () => demo.locator('pdx-scheduler').evaluate(el =>
        JSON.stringify((el as HTMLElement & { events: unknown[] }).events));
    const before = await plan();
    expect(JSON.parse(before)).toHaveLength(3);
    await demo.getByRole('button', { name: 'Check double booking' }).click();
    await expect(status).toContainText('Blocked by capacity');
    await expect(status).toContainText('3 segments');
    expect(await plan()).toBe(before);
    await demo.getByRole('button', { name: 'Split recording' }).click();
    await expect(status).toContainText('4 segments');
    await expect(demo.locator('[data-part=event][data-id="rec:1"]')).toHaveCount(2);
    const edit = demo.locator('[data-part=event][data-id="edit:0"] [data-part=eventButton]').first();
    await edit.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(status).toContainText('Updated Edit');
    await demo.getByRole('button', { name: 'Restore plan' }).click();
    await expect(status).toContainText('3 segments');
});
