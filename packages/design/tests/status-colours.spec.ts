import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// A status has one colour, and a status fill has one label (#1914).
//
// Info did not read its own colour: the banner, the toast and the alert took the primary, the button,
// the filled chip and badge the accent, so neutral's info banner was charcoal and its info button
// teal, 15° from success. Every info variant now reads `--pdx-color-info` and its derived tokens.
// And on every status fill — success, warning, danger, info — the label is that fill's `-text`, in
// buttons, banners, chips and badges, so the same fill never carries a white label in one component
// and a dark one in another.
//
// Measured in Chromium, every theme in both schemes: the computed colours are oklch() and
// light-dark(), which only the browser resolves, so each is painted on a 1px canvas and read back.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));
const STATUSES = ['success', 'warning', 'danger', 'info'] as const;

/** What a piece of markup must paint, per CSS property: a token's name, or a colour expression. */
interface Probe { name: string; html: string; expect: Record<string, string> }

function probes(): Probe[] {
    const out: Probe[] = [];
    for (const s of STATUSES) {
        const fill = `--pdx-color-${s}`, label = `--pdx-color-${s}-text`;
        const ink = `--pdx-color-${s}-ink`, soft = `--pdx-color-${s}-soft`;
        out.push(
            { name: `${s} button`, html: `<button class="pdx-${s}">x</button>`,
                expect: { 'background-color': fill, color: label } },
            { name: `${s} banner`, html: `<div class="pdx-banner pdx-banner-${s}">x</div>`,
                expect: { 'background-color': fill, color: label } },
            // A chip is filled when it is selected: `:state(selected)` on its host, which the stand-in
            // `pdx-chip` element below sets from a `selected` attribute.
            { name: `${s} selected chip`, html: `<pdx-chip variant="${s}" selected><span class="pdx-chip" data-part="root">x</span></pdx-chip>`,
                expect: { 'background-color': fill, color: label } },
            { name: `${s} chip host class`, html: `<pdx-chip class="pdx-${s}"><span class="pdx-chip">x</span></pdx-chip>`,
                expect: { 'background-color': fill, color: label } },
            // The native chip with the status class (#1948): the chip's own base, a layer above the
            // surfaces, painted it transparent.
            { name: `${s} native chip`, html: `<span class="pdx-chip pdx-${s}">x</span>`,
                expect: { 'background-color': fill, color: label } },
            { name: `${s} filled badge`, html: `<span class="pdx-badge pdx-${s}">x</span>`,
                expect: { 'background-color': fill, color: label } },
            { name: `${s} tonal badge`, html: `<span class="pdx-badge pdx-badge-${s}">x</span>`,
                expect: { 'background-color': soft, color: ink } },
            { name: `${s} outline chip`, html: `<pdx-chip variant="${s}"><span class="pdx-chip" data-part="root">x</span></pdx-chip>`,
                expect: { 'border-top-color': fill, color: ink } },
        );
    }
    // The tinted surfaces, alert and toast, of every status (#1949): the ground is the status's `-soft`,
    // the edge its colour, and a toast's frame that colour at low alpha. Their class says `error` for
    // danger. Success, warning and error had fixed hex and oklch tints, which ignored the theme.
    for (const s of STATUSES) {
        const kind = s === 'danger' ? 'error' : s;
        const colour = `--pdx-color-${s}`, soft = `--pdx-color-${s}-soft`;
        out.push(
            { name: `${s} alert`, html: `<div class="pdx-alert-${kind}">x</div>`,
                expect: { 'border-left-color': colour, 'background-color': soft } },
            { name: `${s} toast`, html: `<div class="pdx-toast pdx-toast-${kind}">x</div>`,
                expect: { 'border-left-color': colour, 'background-color': soft, 'border-top-color': `oklch(from var(${colour}) l c h / 0.35)` } },
        );
    }
    // The info variants of the surfaces that have no filled form.
    out.push(
        { name: 'info toast, bordered', html: '<div class="pdx-toast pdx-toast-bordered pdx-toast-info">x</div>',
            expect: { 'border-left-color': '--pdx-color-info' } },
        { name: 'info toast icon', html: '<div class="pdx-toast pdx-toast-info"><span class="pdx-toast-icon">i</span></div>',
            expect: { color: '--pdx-color-info-ink' } },
        { name: 'info toast progress', html: '<div class="pdx-toast pdx-toast-info"><div class="pdx-toast-progress"></div></div>',
            expect: { 'background-color': '--pdx-color-info' } },
        { name: 'info callout', html: '<div class="pdx-callout pdx-callout-info">x</div>',
            expect: { 'border-top-color': '--pdx-color-info' } },
    );
    return out;
}

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark']) {
        test(`status colours: ${theme} · ${scheme}`, async ({ page }) => {
            await page.goto(HARNESS);
            const wrong = await page.evaluate(([theme, scheme, list]) => {
                // The chip's selected fill is keyed on a custom state, which only an element with
                // ElementInternals carries: a stand-in for the component, setting nothing else. A
                // plain field, not `#internals`: the test runner's transform turns a private field into
                // a helper call the page does not have, and the element fails to construct.
                if (!customElements.get('pdx-chip')) {
                    customElements.define('pdx-chip', class extends HTMLElement {
                        internals = this.attachInternals();
                        connectedCallback() { if (this.hasAttribute('selected')) this.internals.states.add('selected'); }
                    });
                }
                const html = document.documentElement;
                html.setAttribute('pdx-theme', theme);
                html.setAttribute('pdx-scheme', scheme);
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 1;
                const g = canvas.getContext('2d', { willReadFrequently: true })!;
                const rgb = (css: string) => {
                    g.clearRect(0, 0, 1, 1);
                    g.fillStyle = css;
                    g.fillRect(0, 0, 1, 1);
                    return Array.from(g.getImageData(0, 0, 1, 1).data).join(',');
                };
                // A token's colour, or a colour expression over tokens, resolved where the markup sits:
                // the theme root.
                const tokenProbe = document.createElement('i');
                document.body.appendChild(tokenProbe);
                const token = (name: string) => {
                    tokenProbe.style.color = name.startsWith('--') ? `var(${name})` : name;
                    return rgb(getComputedStyle(tokenProbe).color);
                };
                const box = document.createElement('div');
                document.body.appendChild(box);
                const out: string[] = [];
                for (const p of list) {
                    box.innerHTML = p.html;
                    // The element that paints: the innermost carrying a pdx- class.
                    const el = [...box.querySelectorAll('[class]')].pop()!;
                    const cs = getComputedStyle(el);
                    for (const [prop, name] of Object.entries(p.expect)) {
                        const got = rgb(cs.getPropertyValue(prop));
                        const want = token(name);
                        if (got !== want) out.push(`${p.name}: ${prop} is ${cs.getPropertyValue(prop)}, not ${name}`);
                    }
                }
                box.remove();
                tokenProbe.remove();
                return out;
            }, [theme, scheme, probes()] as const);
            expect(wrong, `${theme} · ${scheme}`).toEqual([]);
        });
    }
}
