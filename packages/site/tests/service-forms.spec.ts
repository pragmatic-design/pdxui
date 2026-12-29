import { test, expect, type Page } from './fixture';

function wouldBlockUnload(page: Page) {
    return page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
}

async function openOrders(page: Page) {
    await page.goto('/infra/forms', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-forms-order');
    await expect(demo.getByRole('button', { name: 'Save order', exact: true })).toBeVisible();
    return demo;
}

test('validation runs by step, with a keyboard route to a hidden field and an async check', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    const demo = await openOrders(page);
    const email = demo.locator('pdx-input[name=email] input');
    await email.fill('bad');
    await demo.getByRole('tab', { name: 'Shipping' }).click();
    await demo.getByRole('button', { name: 'Check shipping' }).click();
    await expect(demo.locator('[data-result]')).toHaveText('Shipping checked');
    await demo.getByRole('button', { name: 'Save order' }).click();
    const jump = demo.getByRole('button', { name: 'Enter a valid email' });
    await expect(demo.locator('[data-result]')).toHaveText('Check the highlighted fields');
    await jump.press('Enter');
    await expect(email).toBeFocused();
    await email.fill('taken@example.test');
    await demo.getByRole('button', { name: 'Save order' }).click();
    await expect(demo.getByRole('button', { name: 'Email already in use' })).toBeVisible();
    await email.fill('new@example.test');
    await demo.getByRole('button', { name: 'Save order' }).click();
    await expect(demo.locator('[data-confirmed]')).toContainText('new@example.test');
    for (const dir of ['ltr', 'rtl']) {
        const panel = demo.locator('section').first();
        await panel.evaluate((el, d) => el.setAttribute('dir', d), dir);
        expect(await panel.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
    }
});

test('record navigation offers stay, discard and save, and never drops a rejected draft', async ({ page }) => {
    const demo = await openOrders(page);
    const field = demo.locator('pdx-input[name=customer] input');
    const next = demo.getByRole('button', { name: 'Open ORD-102' });
    expect(await wouldBlockUnload(page)).toBe(false);
    await field.fill('Stay here');
    expect(await wouldBlockUnload(page)).toBe(true);
    await next.click();
    await demo.getByRole('button', { name: 'Stay' }).click();
    await expect(field).toHaveValue('Stay here');
    await next.click();
    await demo.getByRole('button', { name: 'Discard changes' }).click();
    await expect(field).toHaveValue('Uma Patel');
    await demo.getByRole('button', { name: 'Open ORD-101' }).click();
    await expect(field).toHaveValue('Mira Lee');
    await field.fill('Keep this');
    await demo.getByRole('switch', { name: 'Reject next save' }).click();
    await next.click();
    await demo.getByRole('button', { name: 'Save and switch' }).click();
    await expect(demo.locator('[data-result]')).toContainText('Save failed');
    await expect(field).toHaveValue('Keep this');
    await demo.getByRole('button', { name: 'Save and switch' }).click();
    await expect(field).toHaveValue('Uma Patel');
    await demo.getByRole('button', { name: 'Open ORD-101' }).click();
    await expect(field).toHaveValue('Keep this');
    expect(await wouldBlockUnload(page)).toBe(false);
});

for (const mode of ['immediate', 'onBlur', 'onChange']) {
    test('whole-order save mode ' + mode, async ({ page }) => {
        const demo = await openOrders(page);
        await demo.locator('select').selectOption(mode);
        const input = demo.locator('pdx-input[name=customer] input');
        await input.fill('First edit');
        await input.fill('Latest edit');
        const confirmed = demo.locator('[data-confirmed]');
        if (mode === 'onBlur') {
            await expect(confirmed).not.toContainText('Latest edit');
            await input.press('Tab');
        }
        await expect(confirmed).toContainText('Latest edit');
        await expect(demo.locator('[data-result]')).toHaveText('Saved');
    });
}

test('restore a local draft, detect a peer edit and explicitly resolve the conflict', async ({ page, context }) => {
    const demo = await openOrders(page);
    const peer = await context.newPage();
    const other = await openOrders(peer);
    const customer = (d: typeof demo) => d.locator('pdx-input[name=customer] input');
    await customer(demo).fill('Local version');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(customer(demo)).toHaveValue('Local version');
    await expect(demo.locator('[data-result]')).toHaveText('Draft restored');
    await customer(other).fill('Peer version');
    await other.getByRole('button', { name: 'Save order' }).click();
    await expect(other.locator('[data-confirmed]')).toContainText('Peer version');
    await expect(demo.locator('[data-confirmed]')).toContainText('Peer version');
    await demo.getByRole('button', { name: 'Save order' }).click();
    await expect(demo.locator('[data-result]')).toContainText('Conflict');
    await expect(customer(demo)).toHaveValue('Local version');
    await customer(demo).fill('');
    await demo.getByRole('button', { name: 'Save my version' }).click();
    await expect(demo.getByRole('button', { name: 'Enter a customer name' })).toBeVisible();
    await expect(demo.getByRole('button', { name: 'Use saved version' })).toBeVisible();
    await customer(demo).fill('Merged version');
    await demo.getByRole('button', { name: 'Save my version' }).click();
    await expect(other.locator('[data-confirmed]')).toContainText('Merged version');
    await expect(customer(other)).toHaveValue('Peer version');
    await other.getByRole('button', { name: 'Use saved version' }).click();
    await expect(customer(other)).toHaveValue('Merged version');
    await customer(other).fill('Peer version');
    await other.getByRole('button', { name: 'Save order' }).click();
    await expect(demo.locator('[data-confirmed]')).toContainText('Peer version');
    await demo.getByRole('button', { name: 'Use saved version' }).click();
    await expect(customer(demo)).toHaveValue('Peer version');
    await peer.close();
});

test('checking the contact section leaves the other fields alone', async ({ page }) => {
    await page.goto('/components/pdx-form-section', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-form-section-in-a-form');
    await demo.getByRole('button', { name: 'Check contact' }).click();
    await expect(demo.locator('output')).toHaveText('Email is required');
    await demo.locator('pdx-input[name=email] input').fill('contact@example.test');
    await demo.getByRole('button', { name: 'Check contact' }).click();
    await expect(demo.locator('output')).toHaveText('Contact checked');
});

test('closing a dirty drawer offers to keep editing before discard', async ({ page }) => {
    await page.goto('/components/pdx-edit-drawer', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Edit Alice' }).click();
    const field = page.locator('.pdx-edit-drawer-body input').first();
    await expect(field).toHaveValue('Alice Johnson');
    expect(await wouldBlockUnload(page)).toBe(false);
    await field.fill('Alice updated');
    await expect.poll(() => wouldBlockUnload(page)).toBe(true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(field).toHaveValue('Alice updated');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await expect(field).toBeHidden();
    expect(await wouldBlockUnload(page)).toBe(false);
});
