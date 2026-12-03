/**
 * The pdx-fab gallery's circle layout opens inside its frame (#1608).
 *
 * A `type="circle"` FAB spreads its actions all round its button. Placed in a frame's bottom-right
 * corner, half the circle fell outside the frame, over the next demo's label; the section now centres
 * that FAB in its frame. Layout is measured here, in Chromium, on the gallery the site ships.
 */
import { test, expect, hydrated } from './fixture';

test('the circle FAB\'s open actions lie inside their demo frame', async ({ page }) => {
    await page.goto('/components/pdx-fab', { waitUntil: 'domcontentloaded' });
    const fab = page.locator('.cmp-gallery pdx-fab[type="circle"]');
    await fab.waitFor();
    await hydrated(page);
    await fab.locator('button.pdx-fab').click();
    const actions = fab.locator('.pdx-fab-action');
    await expect(actions.first()).toBeVisible();
    // Opening animates the actions out: measure them once every animation and transition has ended.
    await fab.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    const boxes = await actions.evaluateAll((els) => els.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom].map(Math.round);
    }));
    const frame = await fab.evaluate((el) => {
        const r = el.closest('.demo-frame')!.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });
    const out = boxes.filter(([l, t, r, b]) =>
        l < frame.left - 0.5 || t < frame.top - 0.5 || r > frame.right + 0.5 || b > frame.bottom + 0.5);
    expect(out, `actions outside the ${Math.round(frame.right - frame.left)}px frame at (${Math.round(frame.left)}, ${Math.round(frame.top)}): ${JSON.stringify(out)}`)
        .toEqual([]);
});
