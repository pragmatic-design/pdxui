import { test, expect } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/infra/access', { waitUntil: 'networkidle' });
});

test('preview availability and export permission change independently', async ({ page }) => {
    const policy = page.locator('app-demo-infra-access-policy');
    const preview = policy.getByRole('switch', { name: 'Preview for this account' });
    const grant = policy.getByRole('switch', { name: 'May export reports' });
    const button = policy.getByRole('button', { name: 'Export report' });
    await expect(button).toHaveCount(0);
    await preview.click();
    await expect(button).toBeDisabled();
    await grant.click();
    await button.click();
    await expect(policy.locator('output')).toHaveText('Exports · 1');
    await grant.click();
    await expect(button).toBeDisabled();
    await grant.click();
    await preview.click();
    await expect(button).toHaveCount(0);
});

test('switching account or signing out drops cached drafts and open commands', async ({ page }) => {
    const desk = page.locator('app-demo-infra-access-workspace');
    const button = (name: string) => desk.getByRole('button', { name, exact: true });
    const draft = desk.locator('[data-draft]');
    await button('Ada · Editor').click();
    await button('Load draft').click();
    await expect(draft).toContainText('Ada · Spring issue');
    await button('Publish draft').click();
    await expect(button('Confirm publication')).toBeVisible();
    await button('Ben · Reader').click();
    await expect(button('Confirm publication')).toHaveCount(0);
    await expect(draft).toHaveText('No draft loaded');
    await button('Load draft').click();
    await expect(draft).toHaveText('Ben · Travel notes');
    await expect(button('Publish draft')).toBeDisabled();
    await button('Sign out').click();
    await expect(desk.locator('pdx-badge')).toHaveText('Signed out');
    await expect(button('Load draft')).toBeDisabled();
    await expect(draft).toHaveText('No draft loaded');
    await button('Ada · Editor').click();
    await expect(draft).toHaveText('No draft loaded');
});

test('expiry revokes access, two views renew once, a refused command retains the draft', async ({ page }) => {
    const desk = page.locator('app-demo-infra-access-workspace');
    const press = (name: string) => desk.getByRole('button', { name, exact: true }).click();
    await press('Ada · Editor');
    await press('Load draft');
    await press('Publish draft');
    await press('Expire session');
    await expect(desk.locator('pdx-badge')).toHaveText('Session expired');
    await expect(desk.locator('[data-draft]')).toHaveText('No draft loaded');
    await expect(desk.getByRole('button', { name: 'Confirm publication' })).toHaveCount(0);
    await press('Renew both views');
    await expect(desk.locator('output')).toHaveText('Both views renewed');
    await expect(desk.locator('[data-renewals]')).toHaveText('Exchanges · 1');
    await expect(desk.locator('pdx-badge')).toHaveText('Ada');
    await press('Load draft');
    await press('Publish draft');
    const refusal = desk.getByRole('switch', { name: 'Server refuses publication' });
    await refusal.click();
    await press('Confirm publication');
    await expect(desk.locator('output')).toContainText('Server refused');
    await expect(desk.locator('[data-draft]')).toHaveText('Ada · Spring issue');
    await refusal.click();
    await press('Publish draft');
    await press('Confirm publication');
    await expect(desk.locator('output')).toContainText('Published Ada · Spring issue');
});
