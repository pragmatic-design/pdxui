// No seam between two stripes of a flag, on a screen scaled by a fraction too.
//
// A stripe's edge falls inside a device pixel at most sizes: Italy 20px tall on a 1.5 screen has
// stripes 13⅓ pixels wide. Anti-aliased, that pixel is a third colour, a light line between the green
// and the white that a dark page shows (the owner saw it on the flag page). The flags draw their
// straight horizontal and vertical shapes on whole pixels (`crispStripes` in scripts/gen-flags.mjs),
// so the row through the middle of the flag is green, white and red only, with no column between.
// The flag's outer edges are not measured: they meet the page, wherever the layout puts them.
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
