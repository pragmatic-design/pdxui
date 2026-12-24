import { test, expect } from './contracts/fixture';
import { openPage } from './contracts/measure';

test('a change of app language reaches an open calendar without losing the active day', async ({ page }) => {
    await openPage(page, '/picker-locale.html');
    const picker = page.locator('#picker');
    const title = picker.locator('[data-part="title"]');
    const trigger = picker.locator('[aria-expanded]').first();
    const day = picker.locator('[data-iso="2026-03-15"]');
    await trigger.click();
    await expect(day).toBeFocused();
    await expect(title).toHaveText('March 2026');
    await page.evaluate(() => document.dispatchEvent(new Event('switch-language')));
    await expect(title).toHaveText('marzo 2026');
    await expect(day).toHaveAccessibleName(/15 marzo 2026/);
    await expect(day).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(picker.locator('[data-iso="2026-03-16"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

test('redrawing the calendar respects an explicit locale and focus elsewhere', async ({ page }) => {
    await openPage(page, '/picker-locale.html');
    const calendar = page.locator('#calendar');
    const day = calendar.locator('[data-iso="2026-03-15"]');
    await day.focus();
    await calendar.evaluate(el => el.setAttribute('locale', 'de'));
    await expect(calendar.locator('[data-part="title"]')).toHaveText('März 2026');
    await expect(day).toBeFocused();
    const other = page.getByRole('button', { name: 'Outside' });
    await other.focus();
    await page.evaluate(() => document.dispatchEvent(new Event('switch-language')));
    await expect(page.locator('#picker pdx-calendar [data-part="title"]')).toHaveText('marzo 2026');
    await expect(calendar.locator('[data-part="title"]')).toHaveText('März 2026');
    await expect(other).toBeFocused();
});

test('Escape dismisses the picker before its drawer and unmount releases the stack', async ({ page }) => {
    await openPage(page, '/picker-locale.html');
    const drawer = page.locator('pdx-drawer');
    const picker = drawer.locator('pdx-date-picker');
    const trigger = picker.locator('[aria-expanded]').first();
    await drawer.evaluate(el => (el as HTMLElement & { show(): void }).show());
    await trigger.click();
    await expect(picker.locator('[data-iso="2026-03-15"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveJSProperty('open', true);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await picker.evaluate(el => el.remove());
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveJSProperty('open', false);
    await expect(drawer.getByRole('dialog', { name: 'Booking' })).toBeHidden();
});

test('the transparent Today button switches its text colour with its surface', async ({ page }) => {
    await openPage(page, '/picker-locale.html');
    const picker = page.locator('#picker');
    await picker.locator('[aria-expanded]').first().click();
    const today = picker.getByRole('button', { name: 'Today', exact: true });
    await expect(today).toBeVisible();
    const textFades = await today.evaluate(button => {
        const root = document.documentElement;
        root.style.colorScheme = 'light';
        const before = getComputedStyle(button).color;
        root.style.colorScheme = 'dark';
        return { before, after: getComputedStyle(button).color, fading: button.getAnimations().some(a => a instanceof CSSTransition && a.transitionProperty === 'color') };
    });
    expect(textFades.fading).toBe(false);
    expect(textFades.after).not.toBe(textFades.before);
});
