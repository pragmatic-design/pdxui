import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';

// A pressed toggle must be told from a resting one at a glance (#1515). It rested on its border alone:
// the pressed fill was `--pdx-color-inset`, the hover's, about 1.06:1 against the page. WCAG 1.4.11
// asks 3:1 for the state of a component, so the pressed toggle differs from a resting one by 3:1 on
// its fill or on its border, measured in every theme and scheme, for each variant that has a resting
// look without a fill (outline and ghost; solid's pressed fill is the primary).

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));

interface Measure { fill: number; border: number; same: boolean }

/** Contrast of the pressed toggle's fill and border against the resting toggle's fill, both painted on the page. */
async function measure(page: Page, theme: string, scheme: string, variant: string): Promise<Measure> {
    return page.evaluate(([theme, scheme, variant]) => {
        const html = document.documentElement;
        html.setAttribute('pdx-theme', theme);
        html.setAttribute('pdx-scheme', scheme);
        let box = document.getElementById('toggle-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'toggle-box';
            document.body.appendChild(box);
        }
        box.innerHTML = `<button class="pdx-toggle-btn pdx-${variant}" aria-pressed="false">Rest</button>`
            + `<button class="pdx-toggle-btn pdx-${variant}" aria-pressed="true">On</button>`;
        const [rest, on] = box.querySelectorAll('button');
        // Every colour drawn on a 1px canvas over the page's ground and read back as sRGB: the
        // computed values are oklch() and color-mix(), which only the browser resolves.
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const g = canvas.getContext('2d', { willReadFrequently: true })!;
        const ground = getComputedStyle(document.body).backgroundColor;
        const paint = (...layers: string[]) => {
            g.clearRect(0, 0, 1, 1);
            for (const c of [getComputedStyle(html).backgroundColor, ground, ...layers]) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
            const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
            const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
        };
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const restFill = paint(getComputedStyle(rest).backgroundColor);
        const onFill = paint(getComputedStyle(on).backgroundColor);
        const onBorder = paint(getComputedStyle(on).backgroundColor, getComputedStyle(on).borderTopColor);
        return {
            fill: ratio(onFill, restFill),
            border: ratio(onBorder, restFill),
            same: getComputedStyle(on).backgroundColor === getComputedStyle(rest).backgroundColor,
        };
    }, [theme, scheme, variant] as const);
}

test.beforeEach(async ({ page }) => {
    await page.goto(HARNESS);
});

test('control: the measure tells a pressed fill from none', async ({ page }) => {
    // solid's pressed fill is the primary: if this reads below 3:1 the canvas reads nothing.
    const solid = await measure(page, 'neutral', 'light', 'solid');
    expect(solid.fill, 'solid pressed against resting').toBeGreaterThanOrEqual(3);
});

for (const theme of THEMES) {
    test(`${theme}: a pressed outline or ghost toggle stands 3:1 from a resting one, by fill or border`, async ({ page }) => {
        const weak: string[] = [];
        for (const scheme of ['light', 'dark']) {
            for (const variant of ['outline', 'ghost']) {
                const m = await measure(page, theme, scheme, variant);
                // The issue's second ask too: the pressed state is a fill, not only a border.
                if (m.same) weak.push(`${scheme}/${variant}: pressed has the resting fill`);
                if (Math.max(m.fill, m.border) < 3) weak.push(`${scheme}/${variant}: fill ${m.fill.toFixed(2)}, border ${m.border.toFixed(2)}`);
            }
        }
        expect(weak, `${theme}: the pressed toggle is not told apart`).toEqual([]);
    });
}
