// pdx-time-picker is a field by default, typed and stepped from the keyboard, its arrows in a popup (#1517).
//
// It was a box with an arrow above and below every segment, 96px tall beside a 40px input. The field
// keeps the segments' keyboard contract — digits, Up and Down — and moves the arrows into a popup a
// clock button opens, as Alt+Down does; Escape closes it and gives the focus back.
import { test, expect } from './contracts/fixture';
import type { Page } from '@playwright/test';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const HOST = 'section:not([hidden]) [data-test="tp-md"]';
const seg = (label: string) => `${HOST} [data-part="segment"][aria-label="${label}"]`;
const popupShown = (page: Page) => page.locator(`${HOST} [data-part="popup"]`).first().evaluate((p) => getComputedStyle(p).display !== 'none');
const value = (page: Page) => page.locator(HOST).first().evaluate((h) => (h as HTMLElement & { value: string }).value);

async function open(page: Page): Promise<void> {
    await goToScenario(page, 'time-picker-field-row', 'neutral', { page: scenarioPage['time-picker-field-row'] });
    await page.locator(seg('Hour')).first().waitFor();
    await settle(page);
}

test('typing 0930 into the hour gives 09:30', async ({ page }) => {
    await open(page);
    await page.locator(seg('Hour')).first().focus();
    await page.keyboard.type('0930');
    await expect.poll(() => value(page)).toBe('09:30');
});

test('Up on the minutes adds the step', async ({ page }) => {
    await open(page);
    await page.locator(HOST).first().evaluate((h) => h.setAttribute('step', '15'));
    await page.locator(seg('Minute')).first().focus();
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => value(page)).toBe('09:45');
});

test('Alt+Down opens the popup, Escape closes it and the focus stays on the segment', async ({ page }) => {
    await open(page);
    const hour = page.locator(seg('Hour')).first();
    await hour.focus();
    expect(await popupShown(page), 'closed at first').toBe(false);
    await page.keyboard.press('Alt+ArrowDown');
    await expect.poll(() => popupShown(page)).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => popupShown(page)).toBe(false);
    await expect(hour).toBeFocused();
});

test('the clock button opens the popup, its arrows step the time, Escape gives the focus back to the button', async ({ page }) => {
    await open(page);
    const toggle = page.locator(`${HOST} [data-part="toggle"]`).first();
    await toggle.click();
    await expect.poll(() => popupShown(page)).toBe(true);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    // Under the whole field: anchored to the button, it covered the field's lower edge.
    const gap = await page.locator(HOST).first().evaluate((h) =>
        h.querySelector('[data-part="popup"]')!.getBoundingClientRect().top - h.querySelector('[data-part="root"]')!.getBoundingClientRect().bottom);
    expect(gap, 'the popup starts below the field').toBeGreaterThanOrEqual(0);
    await page.locator(`${HOST} [data-part="popup"] .pdx-time-arrow-up`).nth(1).click();
    await expect.poll(() => value(page)).toBe('09:31');
    await page.keyboard.press('Escape');
    await expect.poll(() => popupShown(page)).toBe(false);
    await expect(toggle).toBeFocused();
});
