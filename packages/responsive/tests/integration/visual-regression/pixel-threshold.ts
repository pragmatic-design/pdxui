// How far a pixel's colour may move before Dimension 5 counts it as changed.
//
// `toHaveScreenshot` compares each pixel with pixelmatch, whose `threshold` is a colour distance from
// 0 to 1. Left unset it is Playwright's 0.2, and `maxDiffPixelRatio: 0` then only counts pixels that
// moved by MORE than that: a dialog backdrop going from 0.4 to 0.5 alpha — a grey moving from about
// 148 to about 125 — passes all 1708 screenshots. A tint, a shadow's alpha, a muted text colour: the
// changes a design system makes most often would be invisible.
//
// 0, and that is a measurement, on the Docker image (Playwright 1.58.2):
//
//   threshold 0, stale baselines           the same failures twice, with the same pixel counts
//                                          both times: deterministic, not noise
//   threshold 0, current baselines         1708 passed, twice
//   backdrop put back to 0.4, threshold 0  dialog-open red in all 13 themes (~94 000 pixels)
//   the same at 0.2                        13 passed — the defect this file exists for
//
// With 0 there was no margin left for noise to hide in, and a runner's CPU turned out to make some
// (#1577). pdx-localized-input in neumorphic came out of two GitHub runners with its rounded edges 1
// or 2 units in 255 off in colour, on 17 and 16 pixels, over the cap below, and never in the
// container: 80 runs, 0 red. Those pairs are in `runner-noise/`. The largest threshold any of their
// pixels needs is 0.0055.
//
// 0.01 passes a pixel moved by up to 2 units of grey in 255, and fails one moved by 3. The backdrop
// above needs 0.087, and it still fails all 13 themes. `packages/core/tests/visual-pixel-threshold.test.ts`
// holds the four facts: both pairs pass, a tint of 3 fails, the backdrop fails.
//
// One value, for the config's floor and for the runner's two calls.
export const PIXEL_THRESHOLD = 0.01;

// How many pixels may differ at all — not by how much, which stays 0 above.
//
// The baselines are made in the Docker image on a developer's machine and compared on GitHub's
// runners, and the same image and the same Chromium do not rasterise every edge alike on every CPU:
// Skia picks its SIMD path from the processor. Measured on the runner: slider-basic [neutral] 6
// pixels off and split-open [neumorphic] 3, identical in every run on any commit (deterministic,
// not noise), and tabs-bordered [neutral] 3 once, on one runner. All of it antialiasing at an edge
// or a rounded corner.
//
// 10 lets that through and nothing a design change makes: a tint, a shadow or a backdrop moves
// thousands of pixels, and a focus ring a pixel wider a few hundred. What it gives up is a change
// of ten pixels or fewer.
//
// A scenario whose subject repeats such an edge can have a count of its own, in its manifest's
// `visual.maxDiffPixels` (#1641): slider-vertical draws three round thumbs, about 4 pixels each, 12
// on some runners in every run. The pair is in `runner-noise/`. The bar stays 10 everywhere else.
export const MAX_DIFF_PIXELS = 10;

/**
 * The pixel tolerance of one screenshot: MAX_DIFF_PIXELS, or the count a manifest declares for that
 * scenario, or the ratio it declares for a component whose scenarios carry state or movement. A count
 * or a ratio, never both — Playwright takes the SMALLER of the two, so a ratio of 0 next to a count
 * would leave nothing.
 */
export function pixelTolerance(ratio?: number, pixels?: number): { maxDiffPixels?: number; maxDiffPixelRatio?: number } {
    if (ratio !== undefined && pixels !== undefined) {
        throw new Error('a screenshot takes a ratio or a count of pixels, not both: Playwright would keep the smaller');
    }
    return ratio === undefined
        ? { maxDiffPixels: pixels ?? MAX_DIFF_PIXELS, maxDiffPixelRatio: undefined }
        : { maxDiffPixels: undefined, maxDiffPixelRatio: ratio };
}
