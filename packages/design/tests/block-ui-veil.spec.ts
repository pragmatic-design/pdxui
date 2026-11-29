import { test, expect } from '@playwright/test';

// pdx-block-ui's veil is the background's alpha, not the overlay's opacity (#1530).
//
// The drawn overlay had `opacity: 0.7` on the whole element, so its spinner and its message were
// drawn at 70% too, over the blocked content showing through: on the showcase the message "Saving
// changes…" collided with the panel's own text, both washed out. The veil now lets the content show
// through its background, and the message sits on the surface, at full strength.

const HARNESS = '/demo/test-harness.html';

test('a drawn overlay is opaque as an element, translucent as a background, and its message sits on the surface', async ({ page }) => {
    await page.goto(HARNESS);
    const read = await page.evaluate(() => {
        const host = document.createElement('div');
        host.className = 'pdx-block-ui';
        host.style.height = '200px';
        host.innerHTML = '<p>Blocked content</p><div class="pdx-block-ui-overlay pdx-block-ui-visible">'
            + '<div class="pdx-block-ui-spinner"><span class="pdx-block-ui-message">Saving changes…</span></div></div>';
        document.body.append(host);
        const overlay = host.querySelector('.pdx-block-ui-overlay') as HTMLElement;
        overlay.style.transition = 'none';
        const o = getComputedStyle(overlay);
        const m = getComputedStyle(host.querySelector('.pdx-block-ui-message') as HTMLElement);
        // The alpha of a computed colour: drawn on a 1px canvas over nothing, read back (any colour space).
        const alpha = (c: string) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d')!; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return Math.round((x.getImageData(0, 0, 1, 1).data[3] / 255) * 100) / 100; };
        const out = { opacity: o.opacity, overlayAlpha: alpha(o.backgroundColor), messageAlpha: alpha(m.backgroundColor), messageColor: m.color };
        host.remove();
        return out;
    });
    expect(read.opacity).toBe('1');
    expect(read.overlayAlpha).toBeLessThan(1);
    expect(read.overlayAlpha).toBeGreaterThan(0.5);
    expect(read.messageAlpha).toBe(1);
});
