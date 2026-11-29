import { test, expect } from '@playwright/test';

// The universal `aria-busy` veil does not replace a component's own busy look (#1498).
//
// `[aria-busy="true"]::after` in feedback.css (pdx.components) paints a white veil with the skeleton's
// pulse over any busy element. A loading button is busy too, and its spinner is its root's `::after`
// in buttons.css (pdx.surfaces, an earlier layer): the veil's background and animation won, and the
// button showed a pulsing disc. A component that draws its own busy state says so — the native
// `.pdx-loading` class, or `data-pdx-busy="own"` on what a component renders — and the veil is for
// everything else.

const HARNESS = '/demo/test-harness.html';

async function afterOf(page: import('@playwright/test').Page, html: string): Promise<{ animation: string; background: string }> {
    return page.evaluate((markup) => {
        const host = document.createElement('div');
        host.innerHTML = markup;
        document.body.append(host);
        const el = host.firstElementChild as HTMLElement;
        const cs = getComputedStyle(el, '::after');
        const out = { animation: cs.animationName, background: cs.backgroundColor };
        host.remove();
        return out;
    }, html);
}

test('a loading button keeps its spinner while it is aria-busy', async ({ page }) => {
    await page.goto(HARNESS);
    const after = await afterOf(page, '<button class="pdx-primary pdx-loading" aria-busy="true">Saving</button>');
    expect(after.animation).toBe('pdx-spin');
    expect(after.background).toBe('rgba(0, 0, 0, 0)');
});

test('an element that draws its own busy state gets no veil', async ({ page }) => {
    await page.goto(HARNESS);
    const after = await afterOf(page, '<div data-pdx-busy="own" aria-busy="true">Row</div>');
    expect(after.animation).not.toBe('pdx-shimmer');
});

test('any other busy element still gets the veil', async ({ page }) => {
    await page.goto(HARNESS);
    const after = await afterOf(page, '<div aria-busy="true" style="height: 40px">Region</div>');
    expect(after.animation).toBe('pdx-shimmer');
});
