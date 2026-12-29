import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, key = name) {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name === 'otp-pin') await page.getByRole('tab', { name: 'Pin', exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(name === 'command' || name === 'auto-form' ? 4 : 3);
    return host;
}

test('the manual feed preserves existing rows, prevents duplicate loads and stops after the last page', async ({ page }) => {
    const host = await open(page, 'infinite-scroll');
    const feed = host.locator('#manual-items');
    const rows = feed.locator('.scroll-item');
    await expect(rows).toHaveCount(10);
    const first = await rows.first().elementHandle();
    if (!first) throw new Error('The initial feed has no first row');
    const next = host.getByRole('button', { name: 'Load More' });
    for (const count of [20, 30, 40, 50]) {
        await next.press('Enter');
        await expect(rows).toHaveCount(count);
        expect(await first.evaluate(el => el.isConnected)).toBe(true);
    }
    await expect(next).toBeHidden();
    await expect(host.locator('#manual-log')).toContainText('50');
    const automatic = host.locator('#end-scroll-box');
    await automatic.scrollIntoViewIfNeeded();
    await expect(automatic.locator('.scroll-item').first()).toBeVisible();
    await automatic.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(automatic.locator('.scroll-item')).toHaveCount(20);
    await expect(automatic.getByText('All items loaded!', { exact: true })).toBeVisible();
});

test('the formatting toolbar applies real formatting and the file toolbar restores the draft', async ({ page }) => {
    const host = await open(page, 'toolbar');
    const format = host.locator('app-demo-comp-toolbar-text-editor');
    await format.getByRole('button', { name: 'Bold' }).press('Enter');
    await expect(format.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
    await expect(format.locator('output')).toHaveCSS('font-weight', '700');
    const compact = host.locator('app-demo-comp-toolbar-compact');
    const larger = compact.getByRole('button', { name: 'Larger' });
    for (let i = 0; i < 4; i++) await larger.press('Enter');
    await expect(larger).toBeDisabled();
    await expect(compact.locator('output')).toHaveText('200%');
    await compact.getByRole('button', { name: 'Reset size' }).click();
    await expect(compact.locator('output')).toHaveText('100%');
    const files = host.locator('app-demo-comp-toolbar-file-actions');
    const draft = files.getByLabel('Document title');
    await draft.fill('Release notes');
    await files.getByRole('button', { name: 'Save' }).press('Enter');
    await files.getByRole('button', { name: 'New' }).click();
    await expect(draft).toHaveValue('');
    await files.getByRole('button', { name: 'Undo' }).press('Enter');
    await expect(draft).toHaveValue('Release notes');
    await files.getByRole('button', { name: 'Publish' }).click();
    await expect(files.locator('output')).toContainText('Published');
});

test('the employee form confirms only a valid submission', async ({ page }) => {
    const host = await open(page, 'auto-form');
    const form = host.locator('app-demo-comp-auto-form-field-definitions');
    const submit = form.getByRole('button', { name: 'Save' });
    await submit.press('Enter');
    await expect(form.locator('output')).toHaveText('No profile saved');
    await form.locator('input').first().fill('Val Lee');
    await submit.click();
    await expect(form.locator('output')).toHaveText('Saved Val Lee');
});

test('order changes stay nested through submission', async ({ page }) => {
    const host = await open(page, 'field-group');
    const form = host.locator('app-demo-comp-field-group-nested-object');
    const mail = form.locator('input').filter({ visible: true }).last();
    await mail.fill('test@example.com');
    await mail.press('Tab');
    await form.getByRole('button', { name: 'Place order' }).click();
    await expect(form.getByText(/^Submitted:/)).toContainText('test@example.com');
    expect(JSON.parse(await form.locator('.values-json').innerText()).customer.email).toBe('test@example.com');
});

test('the search input narrows the directory and explains empty results', async ({ page }) => {
    const host = await open(page, 'search', 'search-input');
    const basic = host.locator('app-demo-comp-search-basic');
    const input = basic.locator('input[type=search]').first();
    await input.fill('mira');
    await expect(basic.getByRole('listitem')).toHaveText(['Mira Lee']);
    await input.fill('no such user');
    await expect(basic.locator('output')).toHaveText('No matches');
    await input.clear();
    await expect(basic.getByRole('listitem')).toHaveCount(3);
});

for (const [name, label] of [['app-layout', 'Toggle navigation'], ['sidebar', 'Toggle sidebar']]) {
    test(name + ' can collapse and restore navigation with the keyboard', async ({ page }) => {
        const host = await open(page, name);
        const toggle = host.getByRole('button', { name: label });
        const region = host.locator('#' + await toggle.getAttribute('aria-controls'));
        if (name === 'app-layout') {
            await expect(region).toHaveAttribute('inert', '');
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
            await toggle.press('Enter');
            await expect(region).not.toHaveAttribute('inert', '');
            await expect(toggle).toHaveAttribute('aria-expanded', 'true');
            await host.locator('app-demo-comp-app-layout-full [data-part=overlay]').click({ position: { x: 250, y: 120 } });
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
            await expect(region).toHaveAttribute('inert', '');
            await page.setViewportSize({ width: 1280, height: 844 });
            await expect(region).not.toHaveAttribute('inert', '');
        }
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const initial = await region.evaluate(el => el.getBoundingClientRect().width);
        await toggle.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(() => region.evaluate(el => el.getBoundingClientRect().width)).toBeLessThan(initial);
        await toggle.press('Space');
        await expect.poll(() => region.evaluate(el => el.getBoundingClientRect().width)).toBe(initial);
    });
}

test('the archive command protects its shortcut when access is revoked', async ({ page }) => {
    const host = await open(page, 'command');
    const ticket = host.locator('app-demo-comp-command-archive');
    const status = ticket.getByRole('status');
    await ticket.getByRole('button', { name: 'Revoke access' }).click();
    await expect(status).toHaveText('Read only');
    await ticket.getByRole('button', { name: 'Allow access' }).press('ControlOrMeta+Enter');
    await expect(status).toHaveText('Read only');
    await expect(ticket.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await expect(ticket.getByRole('button', { name: 'Archive', exact: true })).toBeDisabled();
    await ticket.getByRole('button', { name: 'Allow access' }).click();
    await expect(ticket.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await expect(status).toHaveText('Open');
    await ticket.getByRole('button', { name: 'Revoke access' }).press('ControlOrMeta+Enter');
    await expect(status).toHaveText('Archived');
    await ticket.getByRole('button', { name: 'Undo' }).click();
    await expect(status).toHaveText('Open');
});

test('the PIN moves focus while keeping every digit masked', async ({ page }) => {
    const host = await open(page, 'otp-pin', 'otp-input');
    const cells = host.locator('app-demo-comp-otp-pin-pin pdx-otp-input').first().locator('input');
    await expect(cells).toHaveCount(4);
    await cells.first().press('4');
    await expect(cells.first()).toHaveValue('4');
    await expect(cells.nth(1)).toBeFocused();
    for (const cell of await cells.all()) {
        await expect(cell).toHaveAttribute('type', 'password');
        await expect(cell).toHaveAttribute('autocomplete', 'off');
    }
});

test('revealing and masking the password preserves the entry', async ({ page }) => {
    const host = await open(page, 'password', 'password-input');
    const field = host.locator('app-demo-comp-password-basic pdx-password-input').first();
    const input = field.locator('input');
    await input.fill('example only');
    await field.getByRole('button').press('Enter');
    await expect(input).toHaveAttribute('type', 'text');
    await field.getByRole('button').press('Enter');
    await expect(input).toHaveAttribute('type', 'password');
    await expect(input).toHaveValue('example only');
});

test('vertical mixer readouts follow the selected channel at both limits', async ({ page }) => {
    const host = await open(page, 'slider');
    const mixer = host.locator('.mixer');
    const bass = mixer.getByRole('slider', { name: 'Bass' });
    const readouts = mixer.locator('strong');
    const other = await readouts.last().innerText();
    await bass.press('End');
    await expect(readouts.first()).toHaveText('100');
    await bass.press('Home');
    await expect(readouts.first()).toHaveText('0');
    await expect(readouts.last()).toHaveText(other);
});
