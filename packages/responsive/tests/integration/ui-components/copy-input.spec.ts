import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test.use({ hasTouch: true });

test('keyboard, touch and pen each copy once and denial is announced', async ({ page }) => {
    // Exercise native activation without touching the workstation clipboard.
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async (value: string) => {
                const root = document.documentElement;
                if (root.hasAttribute('data-deny')) throw new DOMException('Denied', 'NotAllowedError');
                root.dataset.copies = (root.dataset.copies ?? '') + value;
            },
        } });
    });
    await openPage(page, '/gotchas.html?case=copy-input');
    const markup = '<pdx-copy-button id="copy" value="x" icon-only></pdx-copy-button>';
    await loadMarkup(page, markup);
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), markup);
    const copy = page.locator('#copy');
    const button = copy.locator('button');
    const live = copy.locator('[aria-live=polite]');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(live).toHaveText('Copied');
    await expect(page.locator('html')).toHaveAttribute('data-copies', 'x');
    await button.tap();
    await expect(page.locator('html')).toHaveAttribute('data-copies', 'xx');
    const box = (await button.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    for (const type of ['mousePressed', 'mouseReleased'] as const) {
        await cdp.send('Input.dispatchMouseEvent', { type, pointerType: 'pen', button: 'left', clickCount: 1,
            x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    await expect(page.locator('html')).toHaveAttribute('data-copies', 'xxx');
    await page.evaluate(() => document.documentElement.setAttribute('data-deny', ''));
    await button.click();
    await expect(live).toHaveText('Copy failed');
    await expect(button).toHaveAccessibleName('Copy failed');
    await expect(page.locator('html')).toHaveAttribute('data-copies', 'xxx');
});
