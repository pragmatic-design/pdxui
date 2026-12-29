// pdx-flag's ring separates the flag from the page and never draws over it (#1492).
//
// The ring was an outline with a -1px offset: inside the image, over the flag's own edge pixels. In
// light, the theme's light border kept a white flag apart from a white page; in dark, the dark border
// framed every flag in charcoal. The ring now sits outside the image (offset 0 or more) and stays
// visible on the page in both schemes: 1.5:1 or more against the background it sits on, a threshold
// this test chose (a flag is not a control, so WCAG 1.4.11's 3:1 does not bind it). Since #1591 the
// ring is the host's background round the padded image, not the image's outline.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

// Dark rings every flag, as light does. Without a ring a flag's stripes met the near-black page
// directly, and the white one, brighter, looked taller than a dark green or blue beside it: a step at
// the top and bottom of Italy's and France's flags that no pixel showed (rows measured equal in the
// owner's screenshot), and that the ring takes away, as Germany's showed. In dark it leans further toward the text colour.

const IMG = 'section:not([hidden]) [data-test="flag-it"] [data-part="root"]';

for (const theme of THEMES) {
    // Germany's black top stripe would melt into the near-black page without one: visible on the page
    // by the same 1.5:1 as in light.
    test(`${theme} dark: a flag with a near-black edge keeps its ring`, async ({ page }) => {
        const DE = 'section:not([hidden]) [data-test="flag-de"] [data-part="root"]';
        await goToScenario(page, 'flag-decorative', theme, { page: scenarioPage['flag-decorative'], scheme: 'dark' });
        await page.locator(DE).first().waitFor();
        await settle(page);
        const ratio = await page.locator(DE).first().evaluate((img) => {
            const rgb = (c: string) => {
                const ctx = document.createElement('canvas').getContext('2d')!;
                ctx.fillStyle = c;
                ctx.fillRect(0, 0, 1, 1);
                return [...ctx.getImageData(0, 0, 1, 1).data];
            };
            const lum = ([r, g, b]: number[]) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
                .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
            const ring = rgb(getComputedStyle(img.closest('pdx-flag')!).backgroundColor);
            let el: Element | null = img.closest('pdx-flag')!.parentElement;
            let bg = 'rgba(0, 0, 0, 0)';
            while (el && rgb(bg)[3] === 0) { bg = getComputedStyle(el).backgroundColor; el = el.parentElement; }
            if (ring[3] === 0) return 0;
            const [a, b] = [lum(ring), lum(rgb(bg))].sort((x, y) => y - x);
            return (a + 0.05) / (b + 0.05);
        });
        expect(ratio, 'the dark-edged flag has no ring visible on the dark page').toBeGreaterThanOrEqual(1.5);
    });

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
                // The first ancestor with an opaque background: what the ring sits on. The host's own is
                // the ring (#1591).
                const host = img.closest('pdx-flag')!;
                let bgEl: Element | null = host.parentElement;
                let bg = [255, 255, 255, 255];
                while (bgEl) {
                    const c = rgba(getComputedStyle(bgEl).backgroundColor);
                    if (c[3] === 255) { bg = c; break; }
                    bgEl = bgEl.parentElement;
                }
                // The ring is the host's background round the image it pads: its width the padding, and
                // outside the flag when the image sits that far inside the host on every side.
                const hs = getComputedStyle(host);
                const ring = rgba(hs.backgroundColor);
                const [ir, hr] = [img.getBoundingClientRect(), host.getBoundingClientRect()];
                const inset = Math.min(ir.left - hr.left, ir.top - hr.top, hr.right - ir.right, hr.bottom - ir.bottom);
                const a = ring[3] / 255;
                const over = [0, 1, 2].map((i) => ring[i] * a + bg[i] * (1 - a));
                const lum = (c: number[]) => {
                    const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
                    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                };
                const [hi, lo] = [lum(over), lum(bg)].sort((x, y) => y - x);
                return { inset, width: parseFloat(hs.paddingLeft), ratio: (hi + 0.05) / (lo + 0.05) };
            });
            expect(m.width, 'the flag has a ring').toBeGreaterThan(0);
            expect(m.inset, `the image is ${m.inset}px inside the ring: the ring is over the flag`).toBeGreaterThanOrEqual(m.width - 0.01);
            expect(m.ratio, `the ring is ${m.ratio.toFixed(2)}:1 on the page`).toBeGreaterThanOrEqual(1.5);
        });
    }
}

// No page shows between the ring and the flag, on either side, on a screen scaled by a fraction (#1591).
//
// At devicePixelRatio 1 Chromium snaps the image and its outline to whole pixels: the ring is one
// full pixel on each side wherever the flag starts. At 1.5 a 1px ring is a pixel and a half, and the
// outline and the image snap apart: on pdxui.com, Italy's left edge read page, ring (92,89,85), a
// column of page and ring (48,45,43), then green. That dark column between the ring and the green
// stripe is what made the left edge look unringed; the red edge had none.
//
// Each pixel of the flag's middle row, from inside the stripe outward, is split into the colours it can
// be made of: the page, the ring, the stripe, and white. White because flag-icons draws many flags on
// a white base (Italy's is a white rectangle with the green and the red over it), and an edge pixel the
// stripe covers in part lets some of that white through: 25% of one, measured at 1.25. The page is
// painted magenta for the test, a colour no flag here is, so the flag's white is never taken for it.
// Moving outward the page's share may only grow: a pixel with more page than the one outside it is
// page seen through a gap between the ring and the flag. Measured with the outline ring, at 1.25 and at
// 1.5 in both themes: a pixel a quarter page (0.25) inside a pixel of pure ring (0.00), on the left or
// the right with where the flag starts, and none at 1. With the ring on the host, none anywhere. The
// tolerance, 0.15, is what the screenshot's rounding of a blend to whole channel values can move a
// share by.
const SIDE_TOLERANCE = 0.15;
const PAGE = 'rgb(255, 0, 255)';
const WHITE = [255, 255, 255];

/** The page's share of each pixel, from the stripe outward: `px` from the stripe's interior to the page. */
function pageShares(px: number[][], page: number[], ring: number[], stripe: number[]): number[] {
    const minus = (x: number[], y: number[]) => [0, 1, 2].map((i) => x[i] - y[i]);
    // p - S = a (P - S) + b (R - S) + c (W - S): three unknowns, three channels, by Cramer's rule.
    const [u, v, w] = [minus(page, stripe), minus(ring, stripe), minus(WHITE, stripe)];
    const det3 = (x: number[], y: number[], z: number[]) =>
        x[0] * (y[1] * z[2] - y[2] * z[1]) - y[0] * (x[1] * z[2] - x[2] * z[1]) + z[0] * (x[1] * y[2] - x[2] * y[1]);
    const det = det3(u, v, w);
    return px.map((p) => {
        // A white stripe: white is the stripe, and the page is what remains of the other two.
        if (Math.abs(det) < 1) {
            const q = minus(p, stripe);
            const dot = (x: number[], y: number[]) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
            const [uu, uv, vv, qu, qv] = [dot(u, u), dot(u, v), dot(v, v), dot(q, u), dot(q, v)];
            const d2 = uu * vv - uv * uv;
            return d2 === 0 ? 0 : Math.min(1, Math.max(0, (qu * vv - qv * uv) / d2));
        }
        return Math.min(1, Math.max(0, det3(minus(p, stripe), v, w) / det));
    });
}

for (const dpr of [1, 1.25, 1.5, 2]) {
    test.describe(`devicePixelRatio ${dpr}`, () => {
        test.use({ deviceScaleFactor: dpr });
        test('neutral dark: the ring contrasts with each stripe of the Italian flag', async ({ page }) => {
            await goToScenario(page, 'flag-named', 'neutral', { page: scenarioPage['flag-named'], scheme: 'dark' });
            const ratios = await page.locator(IMG).first().evaluate(async (img: HTMLImageElement) => {
                await img.decode();
                const c = document.createElement('canvas');
                c.width = 30;
                c.height = 2;
                const g = c.getContext('2d')!;
                g.fillStyle = getComputedStyle(img.closest('pdx-flag')!).backgroundColor;
                g.fillRect(0, 0, 1, 1);
                g.drawImage(img, 0, 1, 30, 1);
                const pixels = g.getImageData(0, 0, c.width, c.height).data;
                const lum = (x: number, y: number) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
                    const value = pixels[(y * c.width + x) * 4 + i] / 255;
                    return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
                }, 0);
                const ring = lum(0, 0);
                return [5, 15, 25].map(x => {
                    const band = lum(x, 1);
                    return (Math.max(ring, band) + 0.05) / (Math.min(ring, band) + 0.05);
                });
            });
            expect(Math.min(...ratios), 'green, white, red contrast ' + ratios.join(', ')).toBeGreaterThanOrEqual(1.5);
        });
        for (const [theme, scheme] of [['pragmatic-gold', 'light'], ['neutral', 'light'], ['neutral', 'dark']] as const) {
            test(`${theme} ${scheme}: no page between the ring and a vertical stripe, on either side`, async ({ page }) => {
                await goToScenario(page, 'flag-named', theme, { page: scenarioPage['flag-named'], scheme });
                const img = page.locator(IMG).first();
                await img.waitFor();
                const fails: string[] = [];
                // Where the flag starts within a pixel changes which side snaps which way.
                for (const shift of [0, 0.25, 0.5, 0.594]) {
                    const colours = await img.evaluate((el, [s, pageColour]) => {
                        const host = el.closest('pdx-flag') as HTMLElement;
                        host.style.marginLeft = `${s}px`;
                        // A page no flag is painted in, so the page's share cannot be the flag's white.
                        for (let a = host.parentElement; a; a = a.parentElement) a.style.background = pageColour;
                        const ctx = document.createElement('canvas').getContext('2d')!;
                        const rgb = (c: string): number[] => {
                            ctx.clearRect(0, 0, 1, 1);
                            ctx.fillStyle = '#000';
                            ctx.fillStyle = c;
                            ctx.fillRect(0, 0, 1, 1);
                            return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
                        };
                        let bgEl: Element | null = host.parentElement;
                        let bg = [255, 255, 255];
                        while (bgEl) {
                            const c = getComputedStyle(bgEl).backgroundColor;
                            ctx.clearRect(0, 0, 1, 1);
                            ctx.fillStyle = c;
                            ctx.fillRect(0, 0, 1, 1);
                            if (ctx.getImageData(0, 0, 1, 1).data[3] === 255) { bg = rgb(c); break; }
                            bgEl = bgEl.parentElement;
                        }
                        // The ring is the image's outline, or the host's background behind a padded image.
                        const ics = getComputedStyle(el);
                        const ring = ics.outlineStyle !== 'none' && parseFloat(ics.outlineWidth) > 0
                            ? rgb(ics.outlineColor) : rgb(getComputedStyle(host).backgroundColor);
                        return { bg, ring };
                    }, [shift, PAGE] as const);
                    await settle(page);
                    const r = (await img.boundingBox())!;
                    const clip = { x: Math.floor(r.x) - 3, y: Math.floor(r.y), width: Math.ceil(r.width) + 7, height: Math.ceil(r.height) };
                    const png = (await page.screenshot({ clip })).toString('base64');
                    const row = await page.evaluate(async (data) => {
                        const im = new Image();
                        im.src = `data:image/png;base64,${data}`;
                        await im.decode();
                        const c = document.createElement('canvas');
                        c.width = im.width;
                        c.height = im.height;
                        const g = c.getContext('2d')!;
                        g.drawImage(im, 0, 0);
                        const y = Math.floor(im.height / 2);
                        return Array.from({ length: im.width }, (_v, x) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3));
                    }, png);
                    // The image's edges in device pixels; a stripe's colour is taken 3 pixels inside each.
                    const left = Math.round((r.x - clip.x) * dpr);
                    const right = Math.round((r.x + r.width - clip.x) * dpr) - 1;
                    const sides = [
                        { name: 'left', px: row.slice(0, left + 4).reverse(), stripe: row[left + 3] },
                        { name: 'right', px: row.slice(right - 3), stripe: row[right - 3] },
                    ];
                    for (const side of sides) {
                        const shares = pageShares(side.px, colours.bg, colours.ring, side.stripe);
                        for (let k = 1; k < shares.length; k++) {
                            if (shares[k] < shares[k - 1] - SIDE_TOLERANCE) {
                                fails.push(`shift ${shift} ${side.name}: page share ${shares.map((s) => s.toFixed(2)).join(' ')} (pixels ${side.px.map((p) => p.join(',')).join(' | ')})`);
                                break;
                            }
                        }
                    }
                }
                expect(fails, 'the page shows between the ring and the flag').toEqual([]);
            });
        }
    });
}
