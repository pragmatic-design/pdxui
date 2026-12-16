import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';

// What identifies a control must stand 3:1 against what is around it (WCAG 1.4.11, #1511). The
// boundaries were the decorative border: a text field's frame 1.27:1 in neutral, an unchecked
// checkbox 1.75:1, a switch's off track 1.67:1 (now a ring, #1913). Measured here as rendered, in every theme and scheme,
// with the input style the theme declares (`--pdx-input-style`, which the app shell mirrors into the
// attribute): the frame of an outlined field, the line under a filled or underlined one. A theme's own
// control colour counts as rendered, so one that sets a field border under 3:1 fails here.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));

async function boundaries(page: Page, theme: string, scheme: string): Promise<Record<string, number>> {
    return page.evaluate(([theme, scheme]) => {
        const html = document.documentElement;
        html.setAttribute('pdx-theme', theme);
        html.setAttribute('pdx-scheme', scheme);
        html.removeAttribute('pdx-input-style');
        const style = getComputedStyle(html).getPropertyValue('--pdx-input-style').trim();
        if (style && style !== 'outlined') html.setAttribute('pdx-input-style', style);
        let box = document.getElementById('control-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'control-box';
            document.body.appendChild(box);
        }
        box.innerHTML = '<input type="checkbox" class="pdx-checkbox" data-c="checkbox">'
            + '<input type="radio" class="pdx-radio" data-c="radio">'
            + '<input type="checkbox" role="switch" class="pdx-toggle" data-c="switch">'
            + '<div class="pdx-input-wrap" data-c="text field"><input class="pdx-input" placeholder="Name"></div>';

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const g = canvas.getContext('2d', { willReadFrequently: true })!;
        const lum = (...layers: string[]) => {
            g.clearRect(0, 0, 1, 1);
            for (const c of layers) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
            const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
            const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
        };
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const page = [getComputedStyle(html).backgroundColor, getComputedStyle(document.body).backgroundColor];
        const out: Record<string, number> = {};
        for (const el of box.querySelectorAll<HTMLElement>('[data-c]')) {
            const cs = getComputedStyle(el);
            const name = el.dataset.c!;
            // The switch's off track is its ring, an inset box-shadow (#1913: off is an outline, on is
            // filled); every other control is identified by its line — the bottom one under a filled
            // or underlined field, the frame otherwise.
            const ring = /^((?:rgb|oklch|oklab|lab|lch|color|hsl)a?\([^)]*\)|#[0-9a-f]+|[a-z]+)/i.exec(cs.boxShadow)?.[1] ?? 'transparent';
            const mark = name === 'switch' ? ring
                : (style === 'filled' || style === 'underlined') ? cs.borderBottomColor : cs.borderTopColor;
            const ground = lum(...page);
            // A filled field's line sits on its own fill; the others on the page.
            const under = name === 'text field' && style === 'filled' ? [...page, cs.backgroundColor] : page;
            out[name] = ratio(lum(...under, mark), lum(...under));
            if (name === 'switch') out[name] = ratio(lum(...page, mark), ground);
        }
        return out;
    }, [theme, scheme] as const);
}

test.beforeEach(async ({ page }) => {
    await page.goto(HARNESS);
});

for (const theme of THEMES) {
    test(`${theme}: checkbox, radio, switch and text field boundaries stand 3:1`, async ({ page }) => {
        const weak: string[] = [];
        for (const scheme of ['light', 'dark']) {
            for (const [control, r] of Object.entries(await boundaries(page, theme, scheme))) {
                if (r < 3) weak.push(`${scheme} ${control}: ${r.toFixed(2)}`);
            }
        }
        expect(weak, `${theme}: a control boundary under 3:1`).toEqual([]);
    });
}
