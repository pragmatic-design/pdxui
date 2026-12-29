import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, section: string, key = name) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name.startsWith('chart-') || name === 'skeleton') await page.locator('.cmp-examples').getByRole('tab', { name: name === 'skeleton' ? 'Skeleton' : 'Advanced' }).click();
    const host = page.locator('app-comp-' + name).first();
    const count = name === 'skeleton' ? 8 : ['avatar-group', 'bottom-sheet', 'button'].includes(name) ? 7 : 6;
    await expect(host.locator('.demo-section')).toHaveCount(count);
    return host.locator('app-demo-comp-' + name + '-' + section);
}

test('the chart updates the accessible values with the bars', async ({ page }) => {
    const demo = await open(page, 'chart-advanced', 'dynamic', 'chart');
    const cells = demo.getByRole('cell');
    await expect(cells).toHaveCount(6);
    const before = await cells.allTextContents();
    await demo.getByRole('button', { name: 'Randomize Data' }).click();
    await expect.poll(() => cells.allTextContents()).not.toEqual(before);
});

test('a checkbox in a dropdown updates its owner without dismissing the menu', async ({ page }) => {
    const demo = await open(page, 'dropdown-menu', 'checkbox-radio');
    await demo.getByRole('button', { name: 'View options' }).click();
    const compact = page.getByRole('menuitemcheckbox', { name: 'Compact rows' });
    await compact.click();
    await expect(compact).toBeChecked();
    await expect(demo.locator('strong')).toContainText('compact');
});

test('collapsing a fieldset retains its input', async ({ page }) => {
    const demo = await open(page, 'fieldset', 'collapsible');
    const button = demo.getByRole('button', { name: 'Advanced Options' });
    const field = demo.getByRole('textbox', { name: 'Timeout' });
    await field.fill('250');
    await button.press('Enter');
    await expect(field).toBeHidden();
    await button.press('Enter');
    await expect(field).toHaveValue('250');
});

test('the input group applies and clears an explicit filter', async ({ page }) => {
    const demo = await open(page, 'input-group', 'multiple-buttons');
    const input = demo.getByRole('textbox', { name: 'Filter projects' });
    await expect(input).toBeVisible();
    await input.fill('atlas');
    await expect(demo.getByRole('listitem')).toHaveCount(3);
    await demo.getByRole('button', { name: 'Apply' }).click();
    await expect(demo.getByRole('listitem')).toHaveText(['Atlas']);
    await demo.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(input).toHaveValue('');
    await expect(demo.getByRole('listitem')).toHaveCount(3);
    await input.fill('unknown');
    await input.press('Enter');
    await expect(demo.locator('output')).toHaveText('No projects found');
});

test('the keyboard reference renders separate key caps for each chord', async ({ page }) => {
    const demo = await open(page, 'kbd', 'composition');
    await expect(demo.locator('pdx-kbd')).toHaveCount(6);
    await expect(demo.locator('pdx-kbd').first().locator('kbd.pdx-kbd')).toHaveText(['Ctrl', 'N']);
});

test('the menu allows one text size at a time', async ({ page }) => {
    const demo = await open(page, 'menu', 'checkbox-radio');
    await demo.getByRole('button', { name: 'Text size' }).click();
    const large = page.getByRole('menuitemradio', { name: 'Large' });
    await large.click();
    await expect(large).toBeChecked();
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(1);
});

test('the sign switch changes the amount without losing precision', async ({ page }) => {
    const demo = await open(page, 'number-input', 'sign-toggle');
    const sign = demo.getByRole('button', { name: 'Negative' }).first();
    await sign.click();
    await expect(sign).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByRole('spinbutton', { name: 'Amount' })).toHaveAttribute('aria-valuenow', '-100');
});

test('square OTP entry advances to the next digit', async ({ page }) => {
    const demo = await open(page, 'otp', 'shapes', 'otp-input');
    const boxes = demo.getByRole('group', { name: 'Square' }).getByRole('textbox');
    await boxes.first().press('5');
    await expect(boxes.first()).toHaveValue('5');
    await expect(boxes.nth(1)).toBeFocused();
});

test('the same instant gets four localised readings', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    const demo = await open(page, 'relative-time', 'locales');
    const times = demo.locator('time');
    await expect(times).toHaveCount(4);
    await expect(times.nth(1)).toHaveText('2 ore fa');
    const dates = await times.evaluateAll(els => els.map(el => el.getAttribute('datetime')));
    expect(dates[0]).toBeTruthy();
    expect(new Set(dates).size).toBe(1);
});

test('the skeleton disappears when content is ready and returns on reload', async ({ page }) => {
    const demo = await open(page, 'skeleton', 'accessibility', 'spinner');
    const status = demo.getByRole('region', { name: 'Order summary' });
    await expect(status).toHaveAttribute('aria-busy', 'true');
    await expect(status.locator('.pdx-skeleton[aria-hidden=true]')).toHaveCount(2);
    await demo.getByRole('button', { name: 'Show order' }).click();
    await expect(status).not.toHaveAttribute('aria-busy');
    await expect(status.locator('.pdx-skeleton')).toHaveCount(0);
    await expect(status).toContainText('2 seats');
    await demo.getByRole('button', { name: 'Reload' }).click();
    await expect(status).toHaveAttribute('aria-busy', 'true');
});

test('the tooltip follows keyboard focus and dismisses on Escape', async ({ page }) => {
    const demo = await open(page, 'tooltip', 'basic');
    const trigger = demo.getByRole('button', { name: 'Hover me' });
    await trigger.focus();
    const tip = page.getByRole('tooltip').filter({ hasText: 'This is a tooltip' });
    await expect(tip).toBeVisible();
    await trigger.press('Escape');
    await expect(tip).toBeHidden();
});

test('searching the department tree selects a leaf', async ({ page }) => {
    const demo = await open(page, 'tree-select', 'searchable');
    const combo = demo.getByRole('combobox', { name: 'Department' });
    await combo.click();
    await page.locator('pdx-tree-select input:visible').first().fill('Frontend');
    await page.getByText('Frontend', { exact: true }).filter({ visible: true }).first().click();
    await expect(combo).toContainText('Frontend');
});

test('the avatar group distinguishes a person from its overflow', async ({ page }) => {
    const demo = await open(page, 'avatar-group', 'clickable');
    await demo.getByRole('button', { name: 'Bob Smith' }).press('Enter');
    await expect(demo.locator('#click-log')).toContainText('Bob Smith');
    await demo.getByRole('button', { name: '4 more' }).press('Space');
    await expect(demo.locator('#click-log')).toContainText('+4 hidden avatars');
});

test('an action sheet selection survives a second cancelled visit', async ({ page }) => {
    const demo = await open(page, 'bottom-sheet', 'action-sheet');
    const openSheet = demo.getByRole('button', { name: 'Show Actions' });
    await openSheet.click();
    await page.getByRole('button', { name: 'Copy Link' }).click();
    await expect(demo.getByRole('status')).toHaveText('Selected Copy Link');
    await openSheet.click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(demo.getByRole('status')).toHaveText('Selected Copy Link');
});

test('only the pending button disables and returns to idle on completion', async ({ page }) => {
    const demo = await open(page, 'button', 'loading');
    const save = demo.locator('pdx-button button').first();
    await save.click();
    await expect(save).toHaveAttribute('aria-busy', 'true');
    await expect(save).toBeDisabled();
    await expect(demo.getByRole('button', { name: 'Load Data' })).toBeEnabled();
    await expect(save).toBeEnabled();
    await expect(demo.locator('output')).toHaveText('Saved');
});
