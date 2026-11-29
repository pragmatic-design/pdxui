import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';

// Filled buttons in a group ran together into one block of colour (#1500): each had a transparent
// border and no shadow, so nothing marked where one ended and the next began. A filled button after
// the first draws a divider on its leading edge, inside its own border, so the group is as wide as
// before. The same holds for a split button's caret. Measured in every theme and scheme: the divider,
// composited over the fill, stands at least 1.5:1 from the fill.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));

const FILLED = ['primary', 'secondary', 'danger', 'success', 'warning', 'info'];
const MIN = 1.5;

interface Divider { where: string; ratio: number }

async function dividers(page: Page, theme: string, scheme: string): Promise<{ list: Divider[]; widths: [number, number] }> {
    return page.evaluate(([theme, scheme, filled]) => {
        const html = document.documentElement;
        html.setAttribute('pdx-theme', theme);
        html.setAttribute('pdx-scheme', scheme);
        let box = document.getElementById('group-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'group-box';
            document.body.appendChild(box);
        }
        box.innerHTML = filled.map((v) =>
            `<div class="pdx-btn-group" data-v="${v}"><button class="pdx-${v}">One</button><button class="pdx-${v}">Two</button></div>`
            + `<div class="pdx-btn-group-vertical" data-v="${v}"><button class="pdx-${v}">One</button><button class="pdx-${v}">Two</button></div>`
            + `<div class="pdx-split-button-group pdx-${v}" data-v="${v}"><button class="pdx-${v} pdx-split-primary">Go</button><button class="pdx-${v} pdx-split-arrow">v</button></div>`,
        ).join('') + '<div id="solo"><button class="pdx-primary">One</button><button class="pdx-primary">Two</button></div>';

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const g = canvas.getContext('2d', { willReadFrequently: true })!;
        const ground = [getComputedStyle(html).backgroundColor, getComputedStyle(document.body).backgroundColor];
        const lum = (...layers: string[]) => {
            g.clearRect(0, 0, 1, 1);
            for (const c of [...ground, ...layers]) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
            const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
            const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
        };
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const list: { where: string; ratio: number }[] = [];
        for (const group of box.querySelectorAll<HTMLElement>('[data-v]')) {
            const second = group.children[1] as HTMLElement;
            const cs = getComputedStyle(second);
            const vertical = group.classList.contains('pdx-btn-group-vertical');
            const edge = vertical ? cs.borderTopColor : cs.borderLeftColor;
            const width = parseFloat(vertical ? cs.borderTopWidth : cs.borderLeftWidth);
            // pragmatic and pragmatic-gold fill a primary with a gradient and no background colour: the
            // fill is the gradient's first stop, where the divider meets it at the top.
            const stop = cs.backgroundImage.match(/(?:oklch|oklab|rgba?|hsla?|color)\([^()]*\)/)?.[0];
            const paint = /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) && stop ? stop : cs.backgroundColor;
            const fill = lum(paint);
            const line = width > 0 ? lum(paint, edge) : fill;
            list.push({ where: `${group.className.split(' ')[0]} ${group.dataset.v}`, ratio: ratio(line, fill) });
        }
        // The width control: the two buttons in a group are as wide as the two side by side, minus
        // the one border-width they overlap by.
        const grouped = box.querySelector<HTMLElement>('.pdx-btn-group[data-v="primary"]')!.getBoundingClientRect().width;
        const solo = [...box.querySelectorAll<HTMLElement>('#solo > button')].reduce((w, b) => w + b.getBoundingClientRect().width, 0);
        const overlap = parseFloat(getComputedStyle(box.querySelector('#solo > button')!).borderLeftWidth);
        return { list, widths: [grouped, solo - overlap] as [number, number] };
    }, [theme, scheme, FILLED] as const);
}

test.beforeEach(async ({ page }) => {
    await page.goto(HARNESS);
});

for (const theme of THEMES) {
    test(`${theme}: filled grouped buttons and a split caret are divided, and the group keeps its width`, async ({ page }) => {
        const faint: string[] = [];
        for (const scheme of ['light', 'dark']) {
            const { list, widths } = await dividers(page, theme, scheme);
            for (const d of list) if (d.ratio < MIN) faint.push(`${scheme} ${d.where}: ${d.ratio.toFixed(2)}`);
            expect(widths[0], `${theme}/${scheme}: the group's width`).toBeCloseTo(widths[1], 0);
        }
        expect(faint, `${theme}: a divider below ${MIN}:1 against the fill`).toEqual([]);
    });
}
