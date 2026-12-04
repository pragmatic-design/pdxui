// pdx-number-input's steppers at the ends of the range, in Chromium. At max the increase is off,
// and drawn so; pressing it up to max keeps the focus on it (aria-disabled, not `disabled`, which
// would drop the focus to <body>); a readonly field draws both off. One theme: the behaviour and
// the rule that draws it are the component's.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '240px';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const part = (page: Page, name: string) => page.locator(`#f [data-part="${name}"]`);
const opacity = (page: Page, name: string) => part(page, name).evaluate((b) => Number(getComputedStyle(b).opacity));

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=number-input-steppers'); });

for (const controls of ['both', 'right']) {
    test(`controls="${controls}": pressing + up to max keeps the focus on it, and it is drawn off`, async ({ page }) => {
        await mount(page, `<pdx-number-input value="8" min="0" max="10" controls="${controls}" aria-label="Seats"></pdx-number-input>`);
        expect(await opacity(page, 'increment')).toBe(1);
        await part(page, 'increment').click();
        await part(page, 'increment').click();
        await expect(page.locator('#f input')).toHaveAttribute('aria-valuenow', '10');
        await expect(part(page, 'increment')).toHaveAttribute('aria-disabled', 'true');
        await expect(part(page, 'increment')).toBeFocused();
        expect(await opacity(page, 'increment')).toBeLessThan(1);
        expect(await part(page, 'increment').evaluate((b) => getComputedStyle(b).cursor)).toBe('not-allowed');
        // A press at max, from the keyboard on the focused button, changes nothing; the decrease is still on.
        await page.keyboard.press('Enter');
        await expect(page.locator('#f input')).toHaveAttribute('aria-valuenow', '10');
        expect(await opacity(page, 'decrement')).toBe(1);
    });
}

test('a readonly field draws both steppers off', async ({ page }) => {
    // The steppers are drawn on request since #1617.
    await mount(page, '<pdx-number-input value="12" readonly controls="both" aria-label="Seats"></pdx-number-input>');
    expect(await opacity(page, 'increment')).toBeLessThan(1);
    expect(await opacity(page, 'decrement')).toBeLessThan(1);
});
