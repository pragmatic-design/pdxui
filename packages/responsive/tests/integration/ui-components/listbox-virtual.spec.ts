// A virtual pdx-listbox walked with the keyboard (#1721). Only the options in view are in the DOM, and
// the focus stays on the list, which names the active option with aria-activedescendant. A key that
// makes an option outside the window active must bring it in: otherwise the name points at nothing,
// and a screen reader announces nothing.
//
// Measured in Chromium, where the list lays out and scrolls: happy-dom fires no scroll of its own.

import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES, schemeFor } from '../../manifests/_themes';

const SCENARIO = 'listbox-virtual';
const THEME = THEMES[0];
const LIST = 'section:not([hidden]) [data-test="lb"] [role="listbox"]';

/** The active option: the element aria-activedescendant names, whether it is in view, and its text. */
function active(page: Page): Promise<{ id: string | null; exists: boolean; inView: boolean; text: string; posinset: string | null }> {
    return page.locator(LIST).evaluate((list) => {
        const id = list.getAttribute('aria-activedescendant');
        const el = id ? document.getElementById(id) : null;
        const box = list.getBoundingClientRect();
        const r = el?.getBoundingClientRect();
        const inView = !!r && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
        return { id, exists: !!el, inView, text: el?.textContent?.trim() ?? '', posinset: el?.getAttribute('aria-posinset') ?? null };
    });
}

test.describe('a virtual pdx-listbox and the keyboard', () => {
    test.beforeEach(async ({ page }) => {
        await goToScenario(page, SCENARIO, THEME, { page: scenarioPage[SCENARIO], scheme: schemeFor(THEME) });
    });

    test('only the options in view are rendered, and none is a tab stop', async ({ page }) => {
        const options = page.locator(`${LIST} [role="option"]`);
        await expect(options.first()).toBeVisible();
        expect(await options.count()).toBeLessThan(60);
        await expect(options.first()).toHaveAttribute('aria-setsize', '2000');
        expect(await page.locator(`${LIST} [role="option"][tabindex]`).count()).toBe(0);
    });

    test('Tab, End: the last option is active, rendered and in view', async ({ page }) => {
        await page.keyboard.press('Tab');
        await expect(page.locator(LIST)).toBeFocused();
        await page.keyboard.press('End');
        await expect.poll(async () => (await active(page)).inView, { timeout: 3000 }).toBe(true);
        const a = await active(page);
        expect(a.text).toBe('Customer 2000');
        expect(a.posinset).toBe('2000');
    });

    test('End then ArrowUp: the option before the last is active and in view', async ({ page }) => {
        await page.keyboard.press('Tab');
        await page.keyboard.press('End');
        await expect.poll(async () => (await active(page)).inView, { timeout: 3000 }).toBe(true);
        await page.keyboard.press('ArrowUp');
        await expect.poll(async () => (await active(page)).text, { timeout: 3000 }).toBe('Customer 1999');
        expect((await active(page)).inView).toBe(true);
    });

    test('scrolled away with the wheel, the active option stays in the DOM while the list has focus', async ({ page }) => {
        await page.keyboard.press('Tab');
        await page.keyboard.press('ArrowDown');
        await expect.poll(async () => (await active(page)).exists).toBe(true);
        await page.locator(LIST).evaluate((list) => { list.scrollTop = list.scrollHeight / 2; });
        // The window moved to the middle of the set.
        await expect.poll(() => page.locator(LIST).evaluate((list) => Math.max(...[...list.querySelectorAll('[role="option"]')]
            .map((o) => Number(o.getAttribute('aria-posinset'))))), { timeout: 3000 }).toBeGreaterThan(900);
        expect((await active(page)).exists, 'aria-activedescendant names an option the window let go').toBe(true);
    });
});
