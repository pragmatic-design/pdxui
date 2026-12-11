// No seam between two stripes of a flag, on a screen scaled by a fraction too.
//
// A stripe's edge falls inside a device pixel at most sizes: Italy 20px tall on a 1.5 screen has
// stripes 13⅓ pixels wide. Anti-aliased, that pixel is a third colour, a light line between the green
// and the white that a dark page shows (the owner saw it on the flag page). The flags draw their
// straight horizontal and vertical shapes on whole pixels (`crispStripes` in scripts/gen-flags.mjs),
// so the row through the middle of the flag is green, white and red only, with no column between.
// The flag's outer edges are not measured: they meet the page, wherever the layout puts them.
import { chromium } from '@playwright/test';
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const STRIPES = [[0, 146, 70], [255, 255, 255], [206, 43, 55]];
/** Sizes whose stripes are not a whole number of device pixels at 1.25 or 1.5. */
const SIZES = [16, 20, 32, 40];

const isStripe = (p: number[]) => STRIPES.some((s) => s.every((v, i) => Math.abs(v - p[i]) <= 2));

for (const dpr of [1.25, 1.5]) {
    test.describe(`devicePixelRatio ${dpr}`, () => {
        test.use({ deviceScaleFactor: dpr });
        test('neutral dark: no seam between Italy\'s stripes', async ({ page }) => {
            await goToScenario(page, 'flag-named', 'neutral', { page: scenarioPage['flag-named'], scheme: 'dark' });
            await page.evaluate((sizes) => {
                for (const s of sizes) {
                    const row = document.createElement('div');
                    row.dataset.probe = String(s);
                    row.style.padding = '4px 8px';
                    const flag = document.createElement('pdx-flag');
                    flag.setAttribute('region', 'it');
                    flag.setAttribute('size', String(s));
                    row.append(flag);
                    document.body.append(row);
                }
            }, SIZES);
            await page.locator('[data-probe] pdx-flag [data-part="root"]').nth(SIZES.length - 1).waitFor();
            await settle(page);

            const seams: string[] = [];
            for (const s of SIZES) {
                const root = page.locator(`[data-probe="${s}"] [data-part="root"]`);
                await root.evaluate((img: HTMLImageElement) => img.decode());
                const r = (await root.boundingBox())!;
                // Inside the flag only: one CSS pixel in from each side, so no column meets the page.
                const clip = { x: Math.ceil(r.x) + 1, y: Math.floor(r.y + r.height / 2), width: Math.floor(r.width) - 3, height: 1 };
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
                    const d = g.getImageData(0, Math.floor(im.height / 2), im.width, 1).data;
                    return Array.from({ length: im.width }, (_v, x) => [d[x * 4], d[x * 4 + 1], d[x * 4 + 2]]);
                }, png);
                const odd = row.map((p, x) => [x, p] as const).filter(([, p]) => !isStripe(p));
                if (odd.length) seams.push(`size ${s}: ${odd.map(([x, p]) => `x${x} rgb(${p.join(',')})`).join(', ')}`);
            }
            expect(seams, 'a column between two stripes is a mix of their colours').toEqual([]);
        });
    });
}

// Italy's three stripes are as wide as each other, in device pixels, at every size and scale. A width
// of four thirds of the height is rarely three whole stripes (64px is 21, 22, 21), and the white a
// pixel wider than the green made the green look narrow on a dark page (the owner saw it at 100%).
// Each scale is a browser launched at it (--force-device-scale-factor), not an emulated one: an
// emulated scale lays the page out in whole CSS pixels and draws a stripe a pixel short at 1.25 that a
// real screen at 1.25 draws whole, measured both ways.
for (const dpr of [1, 1.25, 1.5]) {
    test.describe(`device scale ${dpr}`, () => {
        test('neutral dark: Italy\'s three stripes are equally wide', async () => {
            const browser = await chromium.launch({ args: [`--force-device-scale-factor=${dpr}`] });
            const page = await browser.newPage({ viewport: null });
            const sizes = [12, 16, 20, 24, 32, 48];
            await goToScenario(page, 'flag-named', 'neutral', { page: scenarioPage['flag-named'], scheme: 'dark' });
            await page.evaluate((list) => {
                for (const s of list) {
                    const row = document.createElement('div');
                    row.dataset.probe = `w${s}`;
                    row.style.padding = '4px 8px';
                    const flag = document.createElement('pdx-flag');
                    flag.setAttribute('region', 'it');
                    flag.setAttribute('size', String(s));
                    row.append(flag);
                    document.body.append(row);
                }
            }, sizes);
            await page.locator('[data-probe] pdx-flag [data-part="root"]').nth(sizes.length - 1).waitFor();
            await settle(page);
            const unequal: string[] = [];
            for (const s of sizes) {
                const root = page.locator(`[data-probe="w${s}"] [data-part="root"]`);
                await root.evaluate((img: HTMLImageElement) => img.decode());
                const r = (await root.boundingBox())!;
                const clip = { x: Math.floor(r.x) - 2, y: Math.floor(r.y + r.height / 2), width: Math.ceil(r.width) + 4, height: 1 };
                const png = (await page.screenshot({ clip })).toString('base64');
                const runs = await page.evaluate(async ({ data, stripes }) => {
                    const im = new Image();
                    im.src = `data:image/png;base64,${data}`;
                    await im.decode();
                    const c = document.createElement('canvas');
                    c.width = im.width;
                    c.height = im.height;
                    const g = c.getContext('2d')!;
                    g.drawImage(im, 0, 0);
                    const d = g.getImageData(0, Math.floor(im.height / 2), im.width, 1).data;
                    const count = [0, 0, 0];
                    for (let x = 0; x < im.width; x++) {
                        const i = stripes.findIndex((st: number[]) => st.every((v, k) => Math.abs(v - d[x * 4 + k]) <= 2));
                        if (i >= 0) count[i]++;
                    }
                    return count;
                }, { data: png, stripes: STRIPES });
                if (new Set(runs).size !== 1) unequal.push(`size ${s}: ${runs.join('/')}`);
            }
            expect(await page.evaluate(() => devicePixelRatio), 'the browser is not at the scale asked').toBe(dpr);
            await browser.close();
            expect(unequal, 'the stripes are not equally wide').toEqual([]);
        });
    });
}

// A flag's corners are square. Rounded by 2px they took a pixel or two off the green and the red at
// each corner and none off the white between them, which stands out as a step on a dark page, and
// most on the green, whose blended corner pixel is the darkest (the owner saw it at 100%).
test('neutral dark: the four corners of a flag are its stripes\' colours', async ({ page }) => {
    await goToScenario(page, 'flag-named', 'neutral', { page: scenarioPage['flag-named'], scheme: 'dark' });
    await page.evaluate(() => {
        const flag = document.createElement('pdx-flag');
        flag.dataset.probe = 'corners';
        flag.setAttribute('region', 'it');
        flag.setAttribute('size', '30');
        flag.style.cssText = 'position: fixed; left: 40px; top: 40px';
        document.body.append(flag);
    });
    const root = page.locator('[data-probe="corners"] [data-part="root"]');
    await root.waitFor();
    await root.evaluate((img: HTMLImageElement) => img.decode());
    await settle(page);
    const r = (await root.boundingBox())!;
    expect([r.x, r.y, r.width, r.height], 'the probe is not on whole pixels').toEqual([40, 40, 39, 30]);
    const png = (await page.screenshot({ clip: { x: 40, y: 40, width: 39, height: 30 } })).toString('base64');
    const corners = await page.evaluate(async (data) => {
        const im = new Image();
        im.src = `data:image/png;base64,${data}`;
        await im.decode();
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const g = c.getContext('2d')!;
        g.drawImage(im, 0, 0);
        const at = (x: number, y: number) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)];
        const [w, h] = [im.width - 1, im.height - 1];
        return { topLeft: at(0, 0), bottomLeft: at(0, h), topRight: at(w, 0), bottomRight: at(w, h) };
    }, png);
    const near = (p: number[], s: number[]) => s.every((v, i) => Math.abs(v - p[i]) <= 2);
    expect(Object.entries(corners).filter(([k, p]) => !near(p, k.endsWith('Left') ? STRIPES[0] : STRIPES[2])),
        'a corner of the flag is not its stripe\'s colour').toEqual([]);
});
