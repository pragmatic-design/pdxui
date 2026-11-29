// pdx-chart's canvas is the size of its container, whatever the layout does to it (#1528).
//
// The canvas had `height: 100%` of a container that is a flex item. Shrunk by its column (240 → 200
// on the showcase's gauge cards), that container's height was not definite for a percentage, the
// canvas fell back to its drawing buffer's 96px, and the resize observer, measuring the canvas, kept
// the buffer at 96: a gauge 20px across with its label on the title. Measured here in three
// containers — a 240px block, a flex column that shrinks the chart to 200px, and a 120px card:
//   - the canvas's box is its container's (±1px);
//   - the gauge's arc spans at least 70% of the container's smaller side, its radius 35%: the widest
//     run of drawn pixels across a row is the arc and its track, 2.15 radii.
// Measured while writing it: the canvas was 160 in a 200px box, then 96 once the box had shrunk; the
// `height` prop was ignored in a flex host (the box's `flex: 1` made its basis 0); and a gauge with
// no axis kept a line for one, a quarter of a 120px card.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const GAUGE = 'type="gauge" title="CPU Usage" value="72" max="100" format="{value}%" height="240px" legend="false"';

/** [name, markup, the arc's least span against the smaller side, or null where it is not asserted]. */
const CASES: [string, string, number | null][] = [
    ['a 240px block', `<div style="width: 320px"><pdx-chart ${GAUGE}></pdx-chart></div>`, 0.7],
    // The chart may shrink here: a flex column 200px tall, the chart's min-height released.
    ['a flex column that shrinks it to 200px', `<div style="display: flex; flex-direction: column; width: 192px; height: 200px"><pdx-chart style="min-height: 0" ${GAUGE}></pdx-chart></div>`, 0.7],
    // A 120px card with a title: the title and its margins take 36px, and the arc that fits under it
    // spans 65% of the smaller side (a radius of 32%). Measured, not asserted at 70%: the gauge
    // layout test holds that the arc stays clear of the title at any size.
    ['a 120px card with a title', `<div style="display: flex; flex-direction: column; width: 200px; height: 120px"><pdx-chart ${GAUGE.replace('height="240px"', 'height="120px"')}></pdx-chart></div>`, 0.6],
    ['a 120px card', `<div style="display: flex; flex-direction: column; width: 200px; height: 120px"><pdx-chart ${GAUGE.replace('height="240px"', 'height="120px"').replace('title="CPU Usage" ', '')}></pdx-chart></div>`, 0.7],
];

/** Put `html` in a fresh <div id="f"> and wait for the chart to draw. */
async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
}

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=chart-canvas-size'); });

for (const [name, html, span] of CASES) {
    test(`in ${name}, the canvas is its container's size and the gauge fills it`, async ({ page }) => {
        await mount(page, html);
        const canvas = page.locator('#f pdx-chart canvas');
        await expect(canvas).toHaveCount(1);
        await expect.poll(() => canvas.evaluate((c) => {
            const box = c.getBoundingClientRect();
            const host = c.parentElement!.getBoundingClientRect();
            return Math.max(Math.abs(box.width - host.width), Math.abs(box.height - host.height));
        }), { message: 'canvas box against its container' }).toBeLessThanOrEqual(1);
        // The chart keeps to the box it is put in: its `height`, or less, never the old 200px floor
        // spilling out of a 120px card.
        const spill = await canvas.evaluate((c) => {
            const card = c.closest('pdx-chart')!.parentElement!.getBoundingClientRect();
            return c.getBoundingClientRect().bottom - card.bottom;
        });
        expect(spill, 'the canvas spills out of its card').toBeLessThanOrEqual(1);

        // The arc: the widest run of opaque pixels across a row, in CSS pixels, once the draw settles.
        await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => {
            const ctx = c.getContext('2d')!;
            const dpr = c.width / c.getBoundingClientRect().width;
            const { data } = ctx.getImageData(0, 0, c.width, c.height);
            let widest = 0;
            for (let y = 0; y < c.height; y++) {
                let first = -1, last = -1;
                for (let x = 0; x < c.width; x++) {
                    if (data[(y * c.width + x) * 4 + 3] > 128) { if (first < 0) first = x; last = x; }
                }
                if (first >= 0) widest = Math.max(widest, last - first);
            }
            const box = c.parentElement!.getBoundingClientRect();
            return widest / dpr / Math.min(box.width, box.height);
        }), { message: 'the arc\'s span against the container\'s smaller side', timeout: 5000 }).toBeGreaterThanOrEqual(span!);
    });
}
