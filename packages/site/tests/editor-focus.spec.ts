import { test, expect, hydrated } from './fixture';

for (const [component, frameSelector, actionSelector] of [
    ['chat', '[data-part=composer]', 'button[data-command=send]'],
    ['code-editor', 'pdx-code-editor', 'button[data-command=find]'],
]) {
    test(`${component} draws one themed focus ring on the frame while typing`, async ({ page }) => {
        await page.goto('/components/pdx-' + component, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-comp-' + component + '-basic');
        const frame = demo.locator(frameSelector);
        const input = frame.locator('textarea');
        await frame.evaluate(el => {
            el.style.setProperty('--pdx-color-focus', 'rgb(34, 91, 177)');
            el.style.setProperty('--pdx-color-primary', 'rgb(48, 96, 165)');
            el.style.setProperty('--pdx-input-border-color-focus', 'rgb(0, 0, 0)');
        });
        await input.click();
        await expect(input).toBeFocused();
        await expect(frame).toHaveCSS('outline-style', 'solid');
        await expect(frame).toHaveCSS('border-top-color', 'rgb(48, 96, 165)');
        await expect(frame).toHaveCSS('outline-color', 'rgb(34, 91, 177)');
        expect(await frame.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThan(0);
        const innerRings = await input.evaluate(el =>
            [el, el.closest('.pdx-code-port')].filter(node => node && getComputedStyle(node).outlineStyle !== 'none').length);
        expect(innerRings).toBe(0);
        if (component === 'chat') await input.fill('Hello');
        const action = frame.locator(actionSelector);
        await expect(action).toBeEnabled();
        await input.press(component === 'chat' ? 'Tab' : 'Shift+Tab');
        await expect(action).toBeFocused();
        await expect(action).toHaveCSS('outline-style', 'solid');
        await expect(frame).toHaveCSS('outline-style', 'none');
    });
}
