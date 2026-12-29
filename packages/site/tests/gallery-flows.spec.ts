import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, section: string, count: number, key = name) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name.startsWith('chart-') || name === 'data-grid-toolbar') await page.locator('.cmp-examples').getByRole('tab', { name: name === 'data-grid-toolbar' ? 'Toolbar' : 'Specialized', exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(count);
    return host.locator('app-demo-comp-' + name + '-' + section);
}

test('carousel navigation stops at either end without looping', async ({ page }) => {
    const demo = await open(page, 'carousel', 'no-loop', 8);
    await expect(demo.getByRole('button', { name: 'Previous slide' })).toBeDisabled();
    await demo.getByRole('tab', { name: 'Go to slide 5' }).click();
    await expect(demo.getByRole('button', { name: 'Next slide' })).toBeDisabled();
});

test('bulk selection reflects an individual checkbox change', async ({ page }) => {
    const demo = await open(page, 'checkbox', 'indeterminate', 8);
    const all = demo.getByRole('checkbox', { name: 'Select all items' });
    await expect(all).toBeChecked({ indeterminate: true });
    await demo.getByRole('checkbox', { name: 'Item B' }).press('Space');
    await expect(all).toBeChecked();
    await all.press('Space');
    await expect(demo.getByRole('checkbox', { checked: true })).toHaveCount(0);
});

test('the hue slider updates the color field', async ({ page }) => {
    const demo = await open(page, 'color-picker', 'inline', 8);
    const color = demo.getByRole('textbox', { name: 'Hex color' });
    const initial = await color.inputValue();
    await demo.getByRole('slider', { name: 'Hue' }).press('ArrowRight');
    await expect(color).not.toHaveValue(initial);
});

test('a label moves focus to the associated native input', async ({ page }) => {
    const demo = await open(page, 'label', 'basic', 8);
    await demo.getByText('Username', { exact: true }).click();
    await expect(demo.getByRole('textbox', { name: 'Username' })).toBeFocused();
});

test('a rating travels through the form under its name', async ({ page }) => {
    const demo = await open(page, 'rating', 'form', 8);
    await demo.getByRole('slider', { name: 'Your rating' }).press('End');
    await demo.getByRole('button', { name: 'Submit' }).click();
    await expect(demo.getByRole('status')).toHaveText('Submitted: 5');
});

test('the sidebar and remaining space share the same twelve columns', async ({ page }) => {
    const demo = await open(page, 'row-col', 'animated', 8, 'row');
    const slider = demo.getByRole('slider', { name: 'Sidebar span' });
    const cols = demo.locator('pdx-col');
    await slider.press('End');
    await expect(cols.first()).toHaveJSProperty('span', 8);
    await expect(cols.last()).toHaveJSProperty('span', 4);
    await expect.poll(async () => (await cols.first().boundingBox())!.width / (await cols.last().boundingBox())!.width).toBeGreaterThan(1.9);
});

test('the dashboard marks the content busy until loading is complete', async ({ page }) => {
    const demo = await open(page, 'spinner', 'overlay', 8);
    const panel = demo.getByRole('region', { name: 'Dashboard' });
    await demo.getByRole('button', { name: 'Start loading' }).click();
    await expect(panel).toHaveAttribute('aria-busy', 'true');
    await expect(panel).toHaveClass(/pdx-loading-overlay/);
    await demo.getByRole('button', { name: 'Finish loading' }).click();
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    await expect(panel).not.toHaveClass(/pdx-loading-overlay/);
    await expect(panel).toContainText('13 waiting for review');
});

test('a timeline entry activates with the keyboard', async ({ page }) => {
    const demo = await open(page, 'timeline', 'clickable', 8);
    await demo.getByRole('listitem').filter({ hasText: 'Shipped' }).press('Enter');
    await expect(demo.getByText('Clicked: Shipped (index: 2)', { exact: true })).toBeVisible();
});

test('the wizard reports the committed step', async ({ page }) => {
    const demo = await open(page, 'wizard', 'events', 8);
    await demo.getByRole('button', { name: 'Next' }).click();
    await expect(demo.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true');
    await expect(demo.locator('.event-log')).toContainText('value-change: step 1');
});

test('clearing and adding a notification updates the counter', async ({ page }) => {
    const demo = await open(page, 'badge', 'interactive', 9);
    await demo.getByRole('button', { name: 'Clear' }).click();
    await demo.getByRole('button', { name: '+ Add' }).click();
    await expect(demo.getByRole('status')).toHaveText('1');
});

test('the heatmap exposes all nine hours on every day', async ({ page }) => {
    const demo = await open(page, 'chart-specialized', 'heatmap', 9, 'chart');
    await expect(demo.getByRole('rowheader')).toHaveCount(63);
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
        await expect(demo.getByRole('cell', { name: day, exact: true })).toHaveCount(9);
    }
});

test('dialog focus starts on the email and returns to the opener', async ({ page }) => {
    const demo = await open(page, 'dialog', 'initial-focus', 9);
    const trigger = demo.getByRole('button', { name: 'Open (focus on email)' });
    await trigger.click();
    await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Email', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

test('a server field error can be corrected and resubmitted', async ({ page }) => {
    const demo = await open(page, 'form', 'server-errors', 10);
    const email = demo.getByRole('textbox', { name: 'Email' });
    const button = demo.getByRole('button', { name: 'Register' });
    await email.fill('existing@example.com');
    await button.click();
    await expect(demo.locator('pdx-form-field')).toContainText('already registered');
    await email.fill('other@example.org');
    await button.click();
    await expect(demo.locator('output')).toHaveText('Registered other@example.org');
    await expect(demo.locator('pdx-form-field')).not.toContainText('already registered');
});

test('an external translation change blocks a stale draft', async ({ page }) => {
    const demo = await open(page, 'localized-input', 'draft', 9);
    await demo.getByRole('button', { name: 'Edit translations' }).click();
    const dialog = page.getByRole('dialog', { name: 'Translate product' });
    await dialog.getByRole('button', { name: 'Simulate external edit' }).click();
    const save = dialog.getByRole('button', { name: 'Confirm' });
    await expect(save).toBeDisabled();
    await dialog.getByRole('button', { name: 'Reload translations' }).click();
    await save.click();
    await expect(demo.getByRole('status')).toContainText('Desk lamp II');
});

test('the last page updates the active control', async ({ page }) => {
    const demo = await open(page, 'pagination', 'many-pages', 9);
    await demo.getByRole('button', { name: 'Last page' }).click();
    await expect(demo.getByRole('button', { name: 'Page 50' })).toHaveAttribute('aria-current', 'page');
});

test('an all-day event opens for editing and can be cancelled', async ({ page }) => {
    const demo = await open(page, 'scheduler', 'editor', 11);
    await demo.getByRole('button', { name: /^Offsite,/ }).press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Offsite');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
});

test('a duplicate tag cannot enter the list twice', async ({ page }) => {
    const demo = await open(page, 'tag-input', 'no-duplicates', 9);
    const input = demo.getByRole('textbox', { name: 'Add tag' });
    await input.fill('hello');
    await input.press('Enter');
    await expect(demo.getByRole('button', { name: 'Remove hello' })).toHaveCount(1);
    await input.fill('new');
    await input.press('Enter');
    await expect(demo.getByRole('button', { name: 'Remove new' })).toHaveCount(1);
});

test('clearing one appointment clears both clock formats', async ({ page }) => {
    const demo = await open(page, 'time-picker', 'analog', 9);
    await expect(demo.getByRole('status')).toHaveText('14:45');
    await demo.getByRole('button', { name: 'Clear appointment' }).click();
    await expect(demo.getByRole('status')).toHaveText('No appointment');
    await expect(demo.locator('pdx-time-picker')).toHaveCount(2);
    for (const picker of await demo.locator('pdx-time-picker').all()) await expect(picker).toHaveJSProperty('value', '');
});

test('undo restores the actual deleted item', async ({ page }) => {
    const demo = await open(page, 'toast', 'action', 9);
    const item = demo.getByText('Quarterly report', { exact: true });
    await expect(item).toBeVisible();
    await demo.getByRole('button', { name: 'Delete report' }).click();
    await expect(item).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(item).toBeVisible();
});
