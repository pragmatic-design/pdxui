// pdx-flag's ring separates the flag from the page and never draws over it (#1492).
//
// The ring was an outline with a -1px offset: inside the image, over the flag's own edge pixels. In
// light, the theme's light border kept a white flag apart from a white page; in dark, the dark border
// framed every flag in charcoal. The ring now sits outside the image (offset 0 or more) and stays
// visible on the page in both schemes: 1.5:1 or more against the background it sits on, a threshold
// this test chose (a flag is not a control, so WCAG 1.4.11's 3:1 does not bind it).
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const IMG = 'section:not([hidden]) [data-test="flag-it"] [data-part="root"]';

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`${theme} ${scheme}: the ring is outside the flag and visible on the page`, async ({ page }) => {
            await goToScenario(page, 'flag-named', theme, { page: scenarioPage['flag-named'], scheme });
            await page.locator(IMG).first().waitFor();
            await settle(page);
            const m = await page.locator(IMG).first().evaluate((img) => {
                // Resolve a colour to sRGB through a 1x1 canvas, so oklch and color-mix compare.
                const ctx = document.createElement('canvas').getContext('2d')!;
                const rgba = (c: string): number[] => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = '#000';
                    ctx.fillStyle = c;
                    ctx.fillRect(0, 0, 1, 1);
                    return [...ctx.getImageData(0, 0, 1, 1).data];
                };
                // The first ancestor with an opaque background: what the ring sits on.
                let bgEl: Element | null = img.parentElement;
                let bg = [255, 255, 255, 255];
                while (bgEl) {
                    const c = rgba(getComputedStyle(bgEl).backgroundColor);
                    if (c[3] === 255) { bg = c; break; }
                    bgEl = bgEl.parentElement;
                }
                const cs = getComputedStyle(img);
                const ring = rgba(cs.outlineColor);
                const a = ring[3] / 255;
                const over = [0, 1, 2].map((i) => ring[i] * a + bg[i] * (1 - a));
                const lum = (c: number[]) => {
                    const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
                    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                };
                const [hi, lo] = [lum(over), lum(bg)].sort((x, y) => y - x);
                return { offset: parseFloat(cs.outlineOffset), width: parseFloat(cs.outlineWidth), ratio: (hi + 0.05) / (lo + 0.05) };
            });
            expect(m.width, 'the flag has a ring').toBeGreaterThan(0);
            expect(m.offset, `the ring is drawn at offset ${m.offset}px, over the flag`).toBeGreaterThanOrEqual(0);
            expect(m.ratio, `the ring is ${m.ratio.toFixed(2)}:1 on the page`).toBeGreaterThanOrEqual(1.5);
        });
    }
}
