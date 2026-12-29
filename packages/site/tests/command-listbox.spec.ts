/**
 * pdx-command on the site, measured with getByRole in Chromium: the arrows move the input's
 * aria-activedescendant (without it, arrowing announces nothing), Tab does not walk into the list
 * through the options, a disabled command is listed and skipped, and the custom palette draws its
 * items through the slot and shows its empty text.
 */
import { test, expect, type Page } from './fixture';

/** The option the combobox's aria-activedescendant names, as its label text. */
async function highlighted(page: Page): Promise<string | null> {
    return page.evaluate(() => {
        const input = document.activeElement as HTMLElement | null;
        const id = input?.getAttribute('aria-activedescendant');
        return id ? document.getElementById(id)?.querySelector('.pdx-command-item-label')?.textContent?.trim() ?? null : null;
    });
}

test('the arrows move aria-activedescendant, over the disabled command; Tab stays in the input', async ({ page }) => {
    await page.goto('/components/pdx-command', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open command palette' }).click();
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    const input = dialog.getByRole('combobox');
    await expect(input).toBeFocused();
    expect(await highlighted(page)).toBe('Go to Dashboard');

    await page.keyboard.press('ArrowDown');
    await expect.poll(() => highlighted(page)).toBe('Open Analytics');

    await expect(dialog.getByRole('group', { name: 'Account' })).toBeVisible();
    const billing = dialog.getByRole('option', { name: 'Billing (admins only)' });
    await expect(billing).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => highlighted(page)).toBe('Go to Dashboard');
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => highlighted(page), { message: 'ArrowUp from the first wraps to the last enabled, over Billing' }).toBe('Settings');

    await page.keyboard.press('Tab');
    await expect(input, 'Tab walked into the list').toBeFocused();
    await expect(dialog.getByRole('option', { name: 'Search Projects' })).toHaveAttribute('aria-keyshortcuts', 'Control+P');
});

test('the custom palette draws items through the slot and shows its empty text', async ({ page }) => {
    await page.goto('/components/pdx-command', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Find a file' }).click();
    const dialog = page.getByRole('dialog').filter({ has: page.getByPlaceholder('Find a file…') });
    await expect(dialog.getByRole('option', { name: /README\.md/ })).toContainText('docs · 2 KB');
    await expect(dialog.getByRole('combobox')).toBeFocused();
    // Typing filters a palette opened by its `open` prop, without re-opening it on every key and
    // wiping the query.
    await page.keyboard.type('zzz');
    await expect(dialog.getByRole('combobox')).toHaveValue('zzz');
    await expect(dialog.getByText('No file with that name — check the spelling.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Find a file' })).toBeFocused();
});

test('a page owns only its current commands and leaves the shortcut alone while editing', async ({ page }) => {
    await page.goto('/components/pdx-command', { waitUntil: 'domcontentloaded' });
    const demo = page.locator('app-demo-comp-command-workspace');
    const trigger = demo.getByRole('button', { name: 'Page commands' });
    const status = demo.locator('output');
    await trigger.focus();
    await page.keyboard.press('Control+Enter');
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Invoice approved');
    const shipments = demo.getByRole('button', { name: 'Shipments' });
    await expect(shipments).toHaveAttribute('aria-pressed', 'false');
    await shipments.click();
    await expect(shipments).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByRole('button', { name: 'Invoices' })).toHaveAttribute('aria-pressed', 'false');
    await demo.getByRole('textbox').focus();
    await page.keyboard.press('Control+Enter');
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Invoice approved');
    await trigger.focus();
    await trigger.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true });
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(status).toHaveText('Invoice approved');
    await page.keyboard.press('Control+Enter');
    await expect(status).toHaveText('Shipment dispatched');
    await trigger.click();
    const search = demo.getByRole('combobox');
    await expect(search).toBeFocused();
    await expect(demo.getByRole('option', { name: 'Approve invoice' })).toHaveCount(0);
    await expect.poll(() => highlighted(page)).toBe('Open inbox');
    await expect(demo.getByRole('option', { name: 'Dispatch shipment' })).toHaveAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
    await search.press('ArrowDown');
    await expect.poll(() => highlighted(page)).toBe('Dispatch shipment');
    await search.press('Enter');
    await expect(trigger).toBeFocused();
    await expect(status).toHaveText('Shipment dispatched');
});

test('opening beneath a stationary pointer preserves the keyboard highlight until the pointer moves', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-command', { waitUntil: 'domcontentloaded' });
    const trigger = page.getByRole('button', { name: 'Open command palette' });
    await trigger.press('Enter');
    const settings = page.getByRole('option', { name: 'Settings' });
    await settings.hover();
    await expect.poll(() => highlighted(page)).toBe('Settings');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.press('Enter');
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await expect(palette.getByRole('combobox')).toBeFocused();
    await expect(settings).toBeVisible();
    await expect.poll(() => highlighted(page)).toBe('Go to Dashboard');
    await page.getByRole('option', { name: 'Open Analytics' }).hover();
    await expect.poll(() => highlighted(page)).toBe('Open Analytics');
    // A stationary pointer must not paint a second active option after a key press.
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => highlighted(page)).toBe('Go to Dashboard');
    const dashboard = page.getByRole('option', { name: 'Go to Dashboard' });
    const analytics = page.getByRole('option', { name: 'Open Analytics' });
    await expect(dashboard).toHaveAttribute('aria-selected', 'true');
    await expect(analytics).toHaveAttribute('aria-selected', 'false');
    await expect.poll(async () => {
        const color = (el: Element) => getComputedStyle(el).backgroundColor;
        return await dashboard.evaluate(color) !== await analytics.evaluate(color)
            && await analytics.evaluate(color) === await settings.evaluate(color);
    }).toBe(true);
});
