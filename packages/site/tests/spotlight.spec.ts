import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/infra/tour', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-tour-spotlight');
    const start = demo.getByRole('button', { name: 'Find invoice 9000' });
    await start.scrollIntoViewIfNeeded();
    return { demo, start, list: demo.locator('[data-invoices]'), ring: page.locator('[data-pdx-spotlight]'),
        target: demo.locator('[data-invoice="9000"]') };
}

test('the guide finds a virtual invoice, tracks scroll, clips and returns keyboard focus', async ({ page }) => {
    const { demo, start, list, target, ring } = await open(page);
    await expect(target).toHaveCount(0);
    await page.evaluate(() => document.documentElement.style.setProperty('--pdx-color-backdrop', 'rgba(0, 0, 0, 0.4)'));
    await start.press('Enter');
    await expect(target).toBeFocused();
    await expect(ring).toHaveCSS('box-shadow', /rgba\(0, 0, 0, 0\.4\)/);
    expect(await list.locator('[data-invoice]').count()).toBeLessThan(30);
    await expect(ring).toHaveAttribute('aria-hidden', 'true');
    const aligned = async () => {
        const a = await ring.boundingBox(), b = await target.boundingBox();
        return !!a && !!b && Math.abs(a.x - b.x + 4) < 1 && Math.abs(a.y - b.y + 4) < 1 &&
            Math.abs(a.height - b.height - 8) < 1 && Math.abs(a.width - b.width - 8) < 1;
    };
    await expect.poll(aligned).toBe(true);
    await list.evaluate(el => { el.scrollTop += 35; });
    await expect.poll(aligned).toBe(true);
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    await page.setViewportSize({ width: 360, height: 800 });
    // The content above the pane can now occupy several additional screens.
    await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(aligned).toBe(true);
    await target.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await list.evaluate(el => { el.scrollTop -= 55; });
    await expect(ring).toBeHidden();
    await expect(ring).toHaveCount(1);
    await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(aligned).toBe(true);
    await list.evaluate(el => {
        const row = el.querySelector('[data-invoice="9000"]')!;
        el.scrollTop += row.getBoundingClientRect().top - el.getBoundingClientRect().top + 15;
    });
    await expect.poll(async () => {
        const a = await ring.boundingBox(), b = await list.boundingBox();
        return !!a && !!b && a.y >= b.y && a.y < b.y + 4 && a.height < 44;
    }).toBe(true);
    await page.keyboard.press('Escape');
    await expect(ring).toHaveCount(0);
    await expect(start).toBeFocused();
});

test('a recycled target never highlights a different invoice or steals subsequent focus', async ({ page }) => {
    const { demo, start, target, ring } = await open(page);
    await start.click();
    await expect(target).toBeFocused();
    await target.evaluate(el => el.replaceWith(el.cloneNode(true)));
    await expect(target).toBeFocused();
    await demo.getByRole('button', { name: 'Back to first invoice' }).focus();
    await target.evaluate(el => el.setAttribute('data-invoice', '9001'));
    await expect(ring).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Back to first invoice' })).toBeFocused();
    await expect(demo.locator('output')).toHaveText('Invoice left the list');
});

test('unmounting an active guide releases its portal', async ({ page }) => {
    const { demo, start, target, ring } = await open(page);
    await start.click();
    await expect(target).toBeFocused();
    await expect(ring).toBeVisible();
    await demo.evaluate(el => el.remove());
    await expect(ring).toHaveCount(0);
});

test('the page respects reduced motion during keyboard navigation', async ({ page }) => {
    const { start, target, list } = await open(page);
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    const before = await list.evaluate(el => el.scrollTop);
    await start.press('Enter');
    await expect(target).toBeFocused();
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
    await page.keyboard.press('Escape');
    await expect(start).toBeFocused();
});

test('focus reaches an offscreen control on short screens and returns visibly on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 320 });
    const { start, target, ring } = await open(page);
    // Also cover host pages that scroll smoothly, including an immediate reversal.
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'smooth'; });
    await start.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await start.press('Enter');
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport({ ratio: 1 });
    await expect(ring).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(start).toBeFocused();
    await expect(start).toBeInViewport({ ratio: 1 });
});

test.describe('touch', () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 800 } });
    test('the original invoice remains actionable through the highlight', async ({ page }) => {
        const { demo, start, target, ring } = await open(page);
        await start.tap();
        await expect(ring).toBeVisible();
        await target.tap();
        await expect(demo.locator('output')).toHaveText('Reviewed invoice 9000');
        await expect(ring).toHaveCount(0);
        await expect(start).toBeFocused();
    });
});
