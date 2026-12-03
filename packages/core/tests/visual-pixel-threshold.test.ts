// Dimension 5's colour threshold lets through what a runner's CPU rasterises differently, and not a
// change a design makes (#1577).
//
// The visual runner compares every screenshot at `threshold: PIXEL_THRESHOLD` with at most
// MAX_DIFF_PIXELS pixels off. Twice on GitHub's runners, pdx-localized-input in neumorphic came out
// with its rounded edges 1 or 2 units in 255 off in colour, on more pixels than the cap allows: noise
// that a threshold of 0 counts as a change. The pairs the runners wrote are in `runner-noise/`; each is
// compared here by Playwright's own comparator, the one `toHaveScreenshot` calls, with the options the
// runner gives it. The dialog's pair is cut from its 1280×800 viewport to the 240×140 round its 19
// differing pixels, 49 px or more around them on every side (pixelmatch reads a pixel's neighbours to
// tell antialiasing): it gives the runner's verdict, 17 pixels, and compares in a fraction of the time
// the whole pair took under the coverage suite (#1632).

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { PIXEL_THRESHOLD, pixelTolerance } from '../../responsive/tests/integration/visual-regression/pixel-threshold';
import { manifests } from '../../responsive/tests/integration/ui-components/contracts/generated/manifests';
import { slider } from '../../responsive/tests/manifests/slider.manifest';

// playwright-core through the packages that bring it: core depends on @playwright/test, which
// depends on playwright, which depends on playwright-core.
const fromTest = createRequire(createRequire(join(__dirname, '..', 'package.json')).resolve('@playwright/test'));
const fromPlaywright = createRequire(fromTest.resolve('playwright'));
const { getComparator } = fromPlaywright('playwright-core/lib/utils') as {
    getComparator(mime: string): (actual: Buffer, expected: Buffer, options: object) => { errorMessage: string } | null;
};
const { PNG } = fromPlaywright('playwright-core/lib/utilsBundle') as {
    PNG: { sync: { read(b: Buffer): { width: number; height: number; data: Buffer }; write(p: object): Buffer } };
};
const compare = getComparator('image/png');

const NOISE = join(__dirname, '..', '..', 'responsive', 'tests', 'integration', 'visual-regression', 'runner-noise');
const pair = (name: string) => ({
    expected: readFileSync(join(NOISE, `${name}-expected.png`)),
    actual: readFileSync(join(NOISE, `${name}-actual.png`)),
});

/** What the visual runner asks of a resting screenshot. */
const RUNNER = { ...pixelTolerance(), threshold: PIXEL_THRESHOLD };

/** The runner's verdict: null when the screenshots match, else Playwright's message. */
const verdict = (actual: Buffer, expected: Buffer, options: object = RUNNER) =>
    compare(actual, expected, options)?.errorMessage ?? null;

/**
 * `png` with every pixel's red, green and blue moved by `by`: a tint, the smallest a theme makes.
 * One pass over the bytes, skipping alpha: under the coverage suite this loop is instrumented, and on
 * the dialog's 1280×800 it took 6 s of CPU and timed the test out on a runner (#1632).
 */
function tinted(png: Buffer, by: number): Buffer {
    const image = PNG.sync.read(png);
    const data = image.data;
    for (let i = 0; i < data.length; i++) {
        if ((i & 3) !== 3) data[i] = data[i] > by ? data[i] - by : 0;
    }
    return PNG.sync.write(image);
}

/** The smaller pair (1200×203): a tint is a change of colour wherever it lands, so the size buys nothing. */
const TINTED = '2026-12-02-localized-input-flags-neumorphic';

const OCCURRENCES = [
    { name: '2026-11-30-localized-input-dialog-neumorphic', where: '#1576, the all-languages dialog' },
    { name: '2026-12-02-localized-input-flags-neumorphic', where: '#1627, the flag tabs' },
];

describe('the visual runner\'s pixel threshold (#1577)', () => {
    for (const o of OCCURRENCES) {
        it(`passes a runner's rasterisation of ${o.where}`, () => {
            const { expected, actual } = pair(o.name);
            // The pair is noise the runner reported as a change: at a threshold of 0 it fails,
            // as it did on the runner, so it is not a pair that would pass anyway.
            expect(verdict(actual, expected, { ...pixelTolerance(), threshold: 0 })).toMatch(/pixels .* are different/);
            expect(verdict(actual, expected)).toBeNull();
        });
    }

    it('still fails a tint of 3 units in 255 over the whole screenshot', () => {
        const { expected } = pair(TINTED);
        expect(verdict(tinted(expected, 3), expected)).toMatch(/pixels .* are different/);
    });

    it('still fails a dialog backdrop moved from 0.4 to 0.5 alpha (a grey from 148 to 125)', () => {
        const { expected } = pair(TINTED);
        expect(verdict(tinted(expected, 23), expected)).toMatch(/pixels .* are different/);
    });
});

// A count of pixels per scenario, where the cause is (#1641). slider-vertical draws three round thumbs,
// and a runner's CPU rasterises each one's top and bottom edge differently: 12 pixels, over the global
// cap, in every run on some runners. The manifest names it, and only it, a count of its own.
describe('a scenario\'s own pixel count (#1641)', () => {
    const SLIDER = '2026-12-03-slider-vertical-neutral';
    const own = slider.visual!.maxDiffPixels?.['slider-vertical'];

    it('the slider manifest gives slider-vertical a count of its own, and slider-basic none', () => {
        expect(own).toBe(16);
        expect(slider.visual!.maxDiffPixels?.['slider-basic']).toBeUndefined();
    });

    it('the runner\'s slider-vertical fails the global cap, and passes its own count', () => {
        const { expected, actual } = pair(SLIDER);
        expect(verdict(actual, expected)).toMatch(/12 pixels .* are different/);
        expect(verdict(actual, expected, { ...pixelTolerance(undefined, own), threshold: PIXEL_THRESHOLD })).toBeNull();
    });

    it('its own count still fails a tint of 3 over the slider', () => {
        const { expected } = pair(SLIDER);
        expect(verdict(tinted(expected, 3), expected, { ...pixelTolerance(undefined, own), threshold: PIXEL_THRESHOLD }))
            .toMatch(/pixels .* are different/);
    });

    it('a count and a ratio are not given together: Playwright would take the smaller', () => {
        expect(() => pixelTolerance(0.02, 16)).toThrow(/ratio or a count/);
    });

    it('every scenario a manifest counts is one it screenshots, and none also declares a ratio', () => {
        const wrong: string[] = [];
        for (const m of manifests) {
            const counts = m.visual?.maxDiffPixels ?? {};
            for (const id of Object.keys(counts)) {
                if (!m.visual!.scenarios.includes(id)) wrong.push(`${m.name}: ${id} is not a visual scenario`);
                if (m.visual!.maxDiffPixelRatio !== undefined) wrong.push(`${m.name}: ${id} has a count and the manifest a ratio`);
            }
        }
        expect(wrong).toEqual([]);
    });
});
