// The Components page's preview avatar shows the person it names (#1921).
//
// The page wrote <pdx-avatar name="Ada Lovelace">, and pdx-avatar read the person's name from `alt`:
// the preview showed "?", hidden from screen readers. `name` is the avatar's prop for a person now.
import { test, expect } from './fixture';

test('the preview avatar shows Ada Lovelace\'s initials and is named after her', async ({ page }) => {
    await page.goto('/components', { waitUntil: 'networkidle' });
    const box = page.locator('pdx-avatar[name="Ada Lovelace"] [data-part="root"]').first();
    await expect(box.locator('[data-part="fallback"]')).toHaveText('AL');
    await expect(box).toHaveAttribute('role', 'img');
    await expect(box).toHaveAttribute('aria-label', 'Ada Lovelace');
});
