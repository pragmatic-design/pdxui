import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';

// A loading button paints no label and draws its spinner in its label's colour (#1925). The label was
// hidden with `color: transparent`, which every variant's colour outweighed; now its fill is
// transparent and its `color` stays the variant's, which the spinner draws in. That holds only if a
// variant's label colour stands out from its fill, so the spinner is measured against the fill — 3:1,
// WCAG 1.4.11 for a graphic — in every theme and scheme, for every variant.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));
const VARIANTS = ['primary', 'secondary', 'outline', 'ghost', 'danger', 'success', 'warning', 'info'];

interface Seen { variant: string; paint: number; spinner: number; widthDelta: number }

async function measure(page: Page, theme: string, scheme: string): Promise<Seen[]> {
    return page.evaluate(([theme, scheme, variants]) => {
        const html = document.documentElement;
        html.setAttribute('pdx-theme', theme);
        html.setAttribute('pdx-scheme', scheme);
        let box = document.getElementById('loading-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'loading-box';
            document.body.appendChild(box);
        }
        box.innerHTML = variants.map((v) => `<button class="pdx-${v}">Saving changes</button>`).join('');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const g = canvas.getContext('2d', { willReadFrequently: true })!;
        const paint = (...layers: string[]) => {
            g.clearRect(0, 0, 1, 1);
            for (const c of layers) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
            return [...g.getImageData(0, 0, 1, 1).data];
        };
        const lum = ([r, gr, b]: number[]) => {
            const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
        };
        const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const ground = [getComputedStyle(html).backgroundColor, getComputedStyle(document.body).backgroundColor];
        return [...box.querySelectorAll('button')].map((btn, i) => {
            const idle = btn.getBoundingClientRect().width;
            btn.classList.add('pdx-loading');
            const s = getComputedStyle(btn);
            // A gradient covers the box: then the fill is each of its stops.
            const stops = s.backgroundImage.match(/(?:oklch|oklab|rgba?|hsla?|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi) ?? [];
            const fills = stops.length ? stops.map((c) => paint(...ground, s.backgroundColor, c)) : [paint(...ground, s.backgroundColor)];
            const spinner = getComputedStyle(btn, '::after').borderTopColor;
            return {
                variant: variants[i],
                paint: paint('transparent', s.webkitTextFillColor)[3],
                spinner: Math.min(...fills.map((f) => ratio(f, paint(`rgb(${f.slice(0, 3).join(',')})`, spinner)))),
                widthDelta: Math.abs(btn.getBoundingClientRect().width - idle),
            };
        });
    }, [theme, scheme, VARIANTS] as const);
}

test.beforeEach(async ({ page }) => {
    await page.goto(HARNESS);
});

for (const theme of THEMES) {
    test(`${theme}: a loading button hides its label, keeps its width and shows its spinner, every variant`, async ({ page }) => {
        const bad: string[] = [];
        for (const scheme of ['light', 'dark']) {
            for (const b of await measure(page, theme, scheme)) {
                if (b.paint !== 0) bad.push(`${scheme}/${b.variant}: the label is painted (alpha ${b.paint})`);
                if (b.widthDelta > 0.5) bad.push(`${scheme}/${b.variant}: width moved ${b.widthDelta.toFixed(2)}px`);
                if (b.spinner < 3) bad.push(`${scheme}/${b.variant}: spinner ${b.spinner.toFixed(2)}:1 against its fill`);
            }
        }
        expect(bad, theme).toEqual([]);
    });
}
