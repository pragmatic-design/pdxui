import { test, expect } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
});

test('export guide changes format and finishes on a real download', async ({ page }) => {
    await page.goto('/infra/tour', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-tour-checklist');
    const press = (name: string) => panel.getByRole('button', { name, exact: true }).click();
    await press('Start export guide');
    await press('CSV');
    await press('Change format');
    await press('JSON');
    const saved = page.waitForEvent('download');
    await press('Download json');
    const file = await saved;
    expect(file.suggestedFilename()).toBe('report.json');
    expect(await file.failure()).toBeNull();
    await expect(panel.locator('output')).toHaveText('Download requested');
});

test('newsletter tour branches, waits for a real draft, restores focus and resumes after reload', async ({ page }) => {
    await page.goto('/infra/tour', { waitUntil: 'networkidle' });
    const desk = page.locator('app-demo-infra-tour-workspace');
    const button = (name: string) => desk.getByRole('button', { name, exact: true });
    const current = desk.locator('[data-active]');
    await button('Start tour').click();
    await expect(button('Writer')).toBeFocused();
    await button('Writer').click();
    await expect(current.locator('input')).toBeFocused();
    await expect(button('Save draft')).toBeDisabled();
    await button('Insert a sample title').click();
    await expect(current.locator('input')).toHaveValue('The weekly review');
    await button('Save draft').click();
    await expect(button('Approve issue')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button('Resume tour')).toBeFocused();
    await page.reload({ waitUntil: 'networkidle' });
    await button('Resume tour').click();
    await expect(current).toContainText('The weekly review');
    await button('Edit title').click();
    await current.locator('input').fill('Revised');
    await button('Save draft').click();
    await expect(current).toContainText('Revised');
    await button('Approve issue').click();
    await expect(desk.locator('output')).toHaveText('Issue approved');
    await expect(button('Start tour')).toBeFocused();
    await button('Start over').click();
    await button('Start tour').click();
    await button('Reviewer').click();
    await expect(current).toContainText('Spring edition');
    await expect(button('Approve issue')).toBeFocused();
});

test('latest summary wins and the support desk can stop, retry and refuse', async ({ page }) => {
    await page.goto('/infra/assistance', { waitUntil: 'networkidle' });
    const brief = page.locator('app-demo-infra-assistance-summary');
    await brief.getByRole('button', { name: 'Order 104' }).click();
    await expect(brief.locator('output')).toContainText('Packed');
    await brief.getByRole('button', { name: 'Order 105' }).click();
    await expect(brief.locator('output')).toHaveText('Order 105 · Awaiting payment');
    const desk = page.locator('app-demo-infra-assistance-desk');
    const press = (name: string) => desk.getByRole('button', { name, exact: true }).click();
    const conversation = desk.getByRole('log');
    await expect(conversation).toHaveAttribute('aria-busy', 'false');
    await press('Send');
    await expect(conversation).toHaveAttribute('aria-busy', 'true');
    await expect(desk.locator('[data-reply]')).toContainText('delivered');
    await press('Stop');
    await expect(desk.locator('output')).toHaveText('Reply stopped');
    await expect(conversation).toHaveAttribute('aria-busy', 'false');
    await desk.locator('input').first().fill('Archive <b>this</b>');
    await press('Send');
    await press('Fail reply');
    await expect(desk.getByRole('alert')).toHaveText('Connection lost');
    await press('Retry reply');
    await press('Continue reply');
    await expect(desk.getByRole('log')).toContainText('Archive <b>this</b>');
    await expect(desk.getByRole('log').locator('b')).toHaveCount(0);
    await press('Decline');
    await expect(desk.locator('output')).toHaveText('Request declined');
    await expect(desk.locator('pdx-badge')).toHaveText('Open');
});

test('archive checks permission at confirmation and consumes each decision once', async ({ page }) => {
    await page.goto('/infra/assistance', { waitUntil: 'networkidle' });
    const desk = page.locator('app-demo-infra-assistance-desk');
    const press = (name: string) => desk.getByRole('button', { name, exact: true }).click();
    for (const allowed of [false, true]) {
        await desk.locator('pdx-input input').fill('Archive');
        await press('Send');
        await press('Continue reply');
        await desk.getByRole('switch', { name: 'May archive' }).click();
        await press('Confirm archive');
        await expect(desk.getByRole('button', { name: 'Confirm archive' })).toHaveCount(0);
        await expect(desk.locator('output')).toHaveText(allowed ? 'Ticket archived' : 'Permission denied');
        await expect(desk.locator('pdx-badge')).toHaveText(allowed ? 'Archived' : 'Open');
    }
});

test('a handoff only accepts a complete stream and the intended ticket', async ({ page }) => {
    await page.goto('/infra/assistance', { waitUntil: 'domcontentloaded' });
    const demo = page.locator('app-demo-infra-assistance-handoff');
    const press = (name: string) => demo.getByRole('button', { name, exact: true }).click();
    const approve = demo.getByRole('button', { name: 'Assign ticket 42' });
    const log = demo.locator('[data-brief]');
    await expect(log).toHaveAttribute('aria-busy', 'false');
    await press('Text only');
    await expect(log).toHaveText('The depot requested delivery instructions.');
    await expect(approve).toHaveCount(0);
    await press('Interrupted stream');
    await expect(log).toContainText('Delivery team');
    await expect(demo.getByRole('alert')).toContainText('Incomplete');
    await expect(approve).toHaveCount(0);
    await press('Retry with full reply');
    await expect(approve).toBeVisible();
    await press('Wrong ticket');
    await expect(demo.getByRole('alert')).toContainText('rejected');
    await expect(approve).toHaveCount(0);
    await press('Complete stream');
    await expect(log).toContainText('Delivery team');
    await press('Assign ticket 42');
    await expect(approve).toHaveCount(0);
    await expect(demo.locator('output')).toHaveText('Ticket 42 assigned to Delivery');
    const section = demo.locator('section');
    const width = await section.evaluate(el => el.clientWidth);
    expect(width).toBeGreaterThan(0);
    await expect(section).toHaveJSProperty('scrollWidth', width);
    await press('Complete stream');
    await demo.getByRole('button', { name: 'Keep unassigned' }).press('Enter');
    await expect(demo.locator('output')).toHaveText('Assignment declined');
    await expect(approve).toHaveCount(0);
});
