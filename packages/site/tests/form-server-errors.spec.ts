/**
 * pdx-form's `save` puts the server's field errors on the fields (#1888).
 *
 * The form page's "A Save the Server Refuses" demo saves through `:save`, and its stand-in API
 * rejects an address at example.com the way a 422 does, `{ errors: { Email: [...] } }`. Before the
 * prop, pdx-form saved outside the form's own submit, and a rejection never reached the fields.
 */
import { test, expect } from './fixture';

test('pdx-form: a save the server refuses shows its message on the field', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    const form = page.locator('[data-test="server-errors-form"]');
    const field = form.locator('[data-test="server-errors-email"]');
    await field.locator('input').fill('ada@example.com');
    await form.getByRole('button', { name: 'Register' }).click();
    await expect(field).toContainText('This address is already registered.');
    await expect(field.locator('input')).toHaveAttribute('aria-invalid', 'true');

    // Typing again clears what the server said about the last submit, and another address saves.
    await field.locator('input').fill('ada@pdxui.dev');
    await form.getByRole('button', { name: 'Register' }).click();
    await expect(field).not.toContainText('This address is already registered.');
});
