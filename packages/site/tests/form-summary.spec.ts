import { test, expect } from './fixture';

test('a summary entry opens the hidden group and focuses its nested input', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-form-nested-dto');
    const email = demo.locator('pdx-input[name="customer.email"] input');
    const summary = demo.getByRole('region', { name: 'Fields to correct' });
    await email.fill('bad');
    await demo.getByRole('tab', { name: 'Shipping' }).click();
    await expect(email).toBeHidden();
    await demo.getByRole('button', { name: 'Save Order', exact: true }).click();
    const jump = summary.getByRole('button', { name: 'Invalid email' });
    await expect(jump).toBeVisible();
    await jump.focus();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('tab', { name: 'Customer' })).toHaveAttribute('aria-selected', 'true');
    await expect(email).toBeFocused();
    await email.fill('valid@example.test');
    await expect(summary).toHaveCount(0);
    await demo.getByRole('button', { name: 'Save Order' }).click();
    await expect(demo.getByRole('status').filter({ hasText: 'Order saved' })).toBeVisible();
});

test('a summary can return to a multiline address without losing the other tab', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-form-nested-dto');
    const customer = demo.getByRole('tab', { name: 'Customer' });
    const email = demo.locator('pdx-input[name="customer.email"] input');
    await email.fill('bad');
    await demo.getByRole('tab', { name: 'Shipping' }).click();
    const street = demo.getByRole('textbox', { name: 'Street' });
    await street.fill('Suite 12, Floor 8, Building 4, North Office Park, 123 Main Street');
    await customer.click();
    await demo.getByRole('button', { name: 'Save Order', exact: true }).click();
    const summary = demo.getByRole('region', { name: 'Fields to correct' });
    await expect(summary.getByRole('button')).toHaveCount(2);
    await summary.getByRole('button', { name: 'Use up to 60 characters for the street' }).press('Enter');
    await expect(street).toBeFocused();
    await street.fill('123 Main Street');
    await summary.getByRole('button', { name: 'Invalid email' }).press('Enter');
    await expect(email).toBeFocused();
    await expect(customer).toHaveAttribute('aria-selected', 'true');
    await email.fill('valid@example.test');
    await expect(summary).toHaveCount(0);
});

test('the built-in summary takes focus once and routes a server error back to the control', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    const demo = page.locator('[data-test="server-errors-form"]');
    const email = demo.locator('input[type=email]');
    await email.fill('test@example.com');
    await demo.getByRole('button', { name: 'Register' }).click();
    const summary = demo.getByRole('region', { name: 'Check your address' });
    await expect(summary).toBeFocused();
    await page.keyboard.press('Tab');
    const jump = summary.getByRole('button', { name: 'This address is already registered.' });
    await expect(jump).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(email).toBeFocused();
    await email.fill('member@example.test');
    await expect(summary).toHaveCount(0);
    await expect(email).toBeFocused();
});
