// Dimension 5's colour threshold lets through what a runner's CPU rasterises differently, and not a
// change a design makes (#1577).
//
// The visual runner compares every screenshot at `threshold: PIXEL_THRESHOLD` with at most
// MAX_DIFF_PIXELS pixels off. Twice on GitHub's runners, pdx-localized-input in neumorphic came out
// with its rounded edges 1 or 2 units in 255 off in colour, on more pixels than the cap allows: noise
// that a threshold of 0 counts as a change. The pairs, as the runners wrote them, are in
// `runner-noise/`; each is compared here by Playwright's own comparator, the one `toHaveScreenshot`
// calls, with the options the runner gives it.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { PIXEL_THRESHOLD, pixelTolerance } from '../../responsive/tests/integration/visual-regression/pixel-threshold';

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

/** `png` with every pixel's red, green and blue moved by `by`: a tint, the smallest a theme makes. */
function tinted(png: Buffer, by: number): Buffer {
    const image = PNG.sync.read(png);
    for (let i = 0; i < image.data.length; i += 4) {
        for (let c = 0; c < 3; c++) image.data[i + c] = Math.max(0, Math.min(255, image.data[i + c] - by));
    }
    return PNG.sync.write(image);
}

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
        const { expected } = pair(OCCURRENCES[1].name);
        expect(verdict(tinted(expected, 3), expected)).toMatch(/pixels .* are different/);
    });

    it('still fails a dialog backdrop moved from 0.4 to 0.5 alpha (a grey from 148 to 125)', () => {
        const { expected } = pair(OCCURRENCES[0].name);
        expect(verdict(tinted(expected, 23), expected)).toMatch(/pixels .* are different/);
    });
});
