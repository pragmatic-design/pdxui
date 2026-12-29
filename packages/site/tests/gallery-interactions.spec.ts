import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, key = name) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(name === 'kanban' ? 5 : 4);
    return host;
}

test('the board refuses a skipped review and accepts the next valid move', async ({ page }) => {
    const host = await open(page, 'kanban');
    const demo = host.locator('app-demo-comp-kanban-refuse');
    const card = demo.locator('[data-key="w1"]');
    await card.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(demo.locator('p').last()).toHaveText('Draft the contract cannot skip Review.');
    await expect(demo.locator('[data-column=todo]')).toContainText('Draft the contract');
    await card.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(demo.locator('[data-column=review]')).toContainText('Draft the contract');
});

test('the menubar reports the action chosen with the keyboard', async ({ page }) => {
    const host = await open(page, 'menubar');
    const menu = host.locator('app-demo-comp-menubar-full-featured');
    await menu.getByRole('menuitem', { name: 'File', exact: true }).press('Enter');
    await page.getByRole('menuitem', { name: /New File/ }).press('Enter');
    await expect(menu.locator('#menubar-event-log')).toHaveText('pdx-select: new');
});

test('a shared confirm outlet resolves both answers', async ({ page }) => {
    const host = await open(page, 'overlay-outlet');
    const demo = host.locator('app-demo-comp-overlay-outlet-confirm');
    const ask = demo.getByRole('button', { name: /Delete project/ });
    await ask.click();
    await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(demo.locator('.result strong')).toHaveText('kept');
    await ask.click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(demo.locator('.result strong')).toHaveText('deleted');
});

test('the PDF loads on the first visit and its navigation stays in the same document', async ({ page }) => {
    const host = await open(page, 'pdf-viewer');
    const demo = host.locator('app-demo-comp-pdf-viewer-basic');
    const initial = await page.evaluate(() => performance.timeOrigin);
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator('pdx-pdf-viewer canvas').first()).toBeVisible();
    await demo.getByRole('button', { name: 'Go to the signatures' }).click();
    await expect(demo.locator('.demo-row strong').first()).toHaveText('4');
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(initial);
});

test('the settings popover retains changes across Escape and reopening', async ({ page }) => {
    const host = await open(page, 'popover');
    const demo = host.locator('app-demo-comp-popover-rich-content');
    const trigger = demo.getByRole('button', { name: 'Settings' });
    await trigger.click();
    const field = page.getByRole('checkbox', { name: 'Notifications' });
    await expect(field).toBeChecked();
    await field.uncheck();
    await expect(demo.locator('output')).toHaveText('Mentions');
    await page.keyboard.press('Escape');
    await expect(field).toBeHidden();
    await trigger.click();
    await expect(field).not.toBeChecked();
    await expect(field).toBeVisible();
});

test('provider consumers read a new value, false and the nearest override', async ({ page }) => {
    const host = await open(page, 'provide');
    const single = host.locator('app-demo-comp-provide-single');
    await single.getByRole('button', { name: 'Read greeting' }).click();
    await expect(single.locator('output')).toHaveText('Hello from provider!');
    await single.getByRole('button', { name: 'Change Greeting' }).click();
    await single.getByRole('button', { name: 'Read greeting' }).click();
    await expect(single.locator('output')).toHaveText('Ciao dal provider!');
    const multi = host.locator('app-demo-comp-provide-multiple');
    await multi.getByRole('button', { name: 'Read settings' }).click();
    await expect(multi.locator('output')).toHaveText('dark · en · debug off');
    const scoped = host.locator('app-demo-comp-provide-scoped');
    await scoped.getByRole('button', { name: 'Read inner' }).click();
    await expect(scoped.getByRole('status')).toHaveText('Inner resolved red');
    await scoped.getByRole('button', { name: 'Read outer' }).click();
    await expect(scoped.getByRole('status')).toHaveText('Outer resolved blue');
});

test('a keyboard scroll is confined to the active viewport', async ({ page }) => {
    const host = await open(page, 'scroll-area');
    const vertical = host.locator('app-demo-comp-scroll-area-vertical [data-part=viewport]');
    await vertical.press('End');
    await expect.poll(() => vertical.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await vertical.press('Home');
    await expect.poll(() => vertical.evaluate(el => el.scrollTop)).toBe(0);
    const horizontal = host.locator('app-demo-comp-scroll-area-horizontal [data-part=viewport]');
    await horizontal.press('ArrowRight');
    await expect.poll(() => horizontal.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
});

test('signing supplies a PNG and a reset restores the required state', async ({ page }) => {
    const host = await open(page, 'signature-pad');
    const demo = host.locator('app-demo-comp-signature-pad-form');
    const valid = () => demo.locator('form').evaluate((form: HTMLFormElement) => form.checkValidity());
    expect(await valid()).toBe(false);
    const canvas = demo.locator('canvas').first();
    await canvas.scrollIntoViewIfNeeded();
    const bounds = await canvas.boundingBox();
    if (!bounds) throw new Error('Signature canvas is hidden');
    await page.mouse.move(bounds.x + 12, bounds.y + 35);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 112, bounds.y + 55, { steps: 8 });
    await page.mouse.up();
    await expect.poll(valid).toBe(true);
    await demo.getByRole('button', { name: 'Submit' }).click();
    await expect(demo.locator('p').last()).toHaveText(/Submitted a \d+ KB PNG/);
    await demo.getByRole('button', { name: 'Reset' }).click();
    await expect.poll(valid).toBe(false);
});

test('each sparkline type paints a nonempty canvas on a small screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    const host = await open(page, 'sparkline');
    const charts = host.locator('app-demo-comp-sparkline-types canvas');
    await expect(charts).toHaveCount(3);
    for (const chart of await charts.all()) {
        await chart.scrollIntoViewIfNeeded();
        await expect.poll(() => chart.evaluate((el: HTMLCanvasElement) => {
            const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data;
            return pixels?.some((value, i) => i % 4 === 3 && value > 0);
        })).toBe(true);
    }
});

test('a split button sends different events from the primary and secondary controls', async ({ page }) => {
    const host = await open(page, 'split-button');
    const demo = host.locator('app-demo-comp-split-button-basic');
    await demo.getByRole('button', { name: 'Save', exact: true }).press('Enter');
    await expect(demo.locator('#split-log')).toContainText('pdx-click');
    await demo.locator('[data-part=trigger]').click();
    await page.getByRole('menuitem', { name: 'Save a Copy' }).click();
    await expect(demo.locator('#split-log')).toContainText('pdx-select: save-copy');
});
