import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// Tones, measured where they are painted (#1913).
//
// 1. A popup sits above the surface it opens from. Select, popover, date picker and cascader had a
//    card's tone in dark, menus 0.205 and dialogs 0.225: over a card a popup separated only by its
//    border. Every popup that opens from a control now reads `--pdx-color-raised`, every dialog and
//    drawer `--pdx-color-overlay`: one level, one tone, and in dark each a step above the card.
// 2. An on state differs from its off state by 3:1 (WCAG 1.4.11): a checked radio's dot against
//    its field, a switch's on track against its off track (1.2:1 in most themes, both were filled)
//    and its off knob against the card, a slider's fill and a progress bar against their track
//    (2.7:1 on an inset track), a card's accent and the first chart colour (a sparkline's line)
//    against the card.
// 3. A theme's own card border never covers an accent: five themes redeclared `border` on the card
//    from the themes' layer and took .pdx-card-accent's top edge away, and pragmatic's primary top
//    edge took the colour of .pdx-card-accent-danger.
//
// Every theme, both schemes. Colours are read back through a canvas as sRGB, a translucent one
// composited over what it sits on.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));

/** The popups that open from a control: `--pdx-color-raised`. */
const RAISED = [
    'div.pdx-select-dropdown', 'div.pdx-autocomplete-dropdown', 'div.pdx-cascader-panel', 'div.pdx-date-picker-panel',
    'div.pdx-time-popup', 'div.pdx-tree-select-panel', 'div.pdx-color-panel', 'div.pdx-mention-dropdown', 'div.pdx-menu',
    'div.pdx-nav-flyout', 'div.pdx-popover', 'div.pdx-popover-float', 'div.pdx-dg-filter-popover', 'div.pdx-dg-col-menu',
    'div.pdx-dg-filter-op-dropdown', 'div.pdx-dg-row-menu', 'div.pdx-fb-popover', 'div.pdx-rt-panel', 'div.pdx-rt-bubble',
];
/** The dialogs and drawers: `--pdx-color-overlay`. */
const OVERLAY = [
    'dialog.pdx-dialog', 'div.pdx-dialog-panel', 'div.pdx-drawer', 'div.pdx-bottom-sheet', 'div.pdx-command', 'div.pdx-toast',
    'div.jed-box', 'div.pdx-field-list-dialog', 'div.pdx-navbar-drawer', 'div.pdx-app-shell-catalog',
];

/** WCAG 1.4.11. */
const ON_OFF_MIN = 3;
/** In dark, the least lightness between two levels (OKLab L), as the engine's gate asks. */
const STEP = 0.02;

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`tones: ${theme} · ${scheme}`, async ({ page }) => {
            await page.goto(HARNESS);
            const read = await page.evaluate(([theme, scheme, raised, overlay]) => {
                const html = document.documentElement;
                html.setAttribute('pdx-theme', theme);
                html.setAttribute('pdx-scheme', scheme);

                const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
                /** A computed colour as sRGB 0–255 and alpha 0–1. */
                const rgba = (css: string): [number, number, number, number] => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = css;
                    ctx.fillRect(0, 0, 1, 1);
                    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
                    return [r, g, b, a / 255];
                };
                const over = (top: number[], bottom: number[]) => top.slice(0, 3).map((v, i) => v * top[3] + bottom[i] * (1 - top[3])).concat(1);
                const lum = (c: number[]) => {
                    const ch = c.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
                    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
                };
                const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
                /** OKLab lightness of an opaque sRGB colour. */
                const okL = (c: number[]) => {
                    const [r, g, b] = c.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
                    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
                    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
                    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
                    return 0.2104542553 * l + 0.793617963 * m - 0.0040720468 * s;
                };

                const stage = document.createElement('div');
                document.body.appendChild(stage);
                const make = (spec: string, parent: Element = stage) => {
                    const [tag, ...classes] = spec.split('.');
                    const el = document.createElement(tag);
                    el.className = classes.join(' ');
                    parent.appendChild(el);
                    return el;
                };
                const bg = (el: Element) => rgba(getComputedStyle(el).backgroundColor);

                // The page: the theme's bg, over the browser's canvas of the scheme.
                const canvas = scheme === 'light' ? [255, 255, 255, 1] : [18, 18, 18, 1];
                const probe = make('div');
                probe.style.background = 'var(--pdx-color-bg)';
                const page = over(bg(probe), canvas);
                const cardEl = make('div.pdx-surface-card');
                const card = over(bg(cardEl), page);
                // A dialog sits on the page; a popup opens from a card or from inside a dialog.
                const levels = (specs: string[], under: number[]) => specs.map((s) => {
                    const el = make(s, cardEl);
                    const c = bg(el);
                    return { spec: s, alpha: c[3], l: okL(over([...c.slice(0, 3), 1], under)) };
                });

                // On and off.
                const pairs: Record<string, number> = {};
                const radio = make('input.pdx-radio', cardEl) as HTMLInputElement;
                radio.type = 'radio'; radio.checked = true;
                const dot = /^(\w+\([^)]*\))/.exec(getComputedStyle(radio).boxShadow)?.[1];
                pairs['radio dot on its field'] = dot ? ratio(over(rgba(dot), card), over(bg(radio), card)) : 0;
                const offSwitch = make('input.pdx-toggle', cardEl) as HTMLInputElement;
                offSwitch.type = 'checkbox';
                const onSwitch = make('input.pdx-toggle', cardEl) as HTMLInputElement;
                onSwitch.type = 'checkbox'; onSwitch.checked = true;
                pairs['switch on track on its off track'] = ratio(over(bg(onSwitch), card), over(bg(offSwitch), card));
                const track = make('div.pdx-slider-track', cardEl);
                const fill = make('div.pdx-slider-fill', track);
                const trackBg = over(bg(track), card);
                pairs['slider fill on its track'] = ratio(over(bg(fill), trackBg), trackBg);
                const bar = make('div.pdx-progress', cardEl);
                const barFill = make('div.pdx-progress-bar', bar);
                const barBg = over(bg(bar), card);
                pairs['progress bar on its track'] = ratio(over(bg(barFill), barBg), barBg);
                const accent = make('div.pdx-surface-card.pdx-card-accent', stage);
                const accentCard = over(bg(accent), page);
                // A border that is not drawn still has a colour, currentColor: no width, no accent.
                const top = getComputedStyle(accent);
                pairs['card accent on its card'] = top.borderTopStyle === 'none' || parseFloat(top.borderTopWidth) < 2
                    ? 0
                    : ratio(over(rgba(top.borderTopColor), accentCard), accentCard);
                // A theme's own top edge on every card must not cover a coloured accent either.
                const dangerCard = make('div.pdx-surface-card.pdx-card-accent-danger', stage);
                const danger = make('i', stage);
                danger.style.color = 'var(--pdx-color-danger)';
                const accents: string[] = [];
                if (getComputedStyle(dangerCard).borderTopColor !== getComputedStyle(danger).color) {
                    accents.push(`.pdx-card-accent-danger draws ${getComputedStyle(dangerCard).borderTopColor}, not the danger colour`);
                }
                const knob = getComputedStyle(offSwitch, '::before');
                pairs['switch off knob on its card'] = ratio(over(rgba(knob.backgroundColor), card), card);
                const ink = make('span', cardEl);
                ink.style.color = 'var(--pdx-chart-1)';
                pairs['first chart colour on a card'] = ratio(over(rgba(getComputedStyle(ink).color), card), card);

                const out = {
                    card: okL(card),
                    raised: levels(raised, card),
                    overlay: levels(overlay, page),
                    pairs,
                    accents,
                };
                stage.remove();
                return out;
            }, [theme, scheme, RAISED, OVERLAY] as const);

            const tone = (xs: { spec: string; l: number }[]) => xs.map((x) => `${x.spec} ${x.l.toFixed(3)}`).join(', ');
            // One level, one tone.
            for (const level of [read.raised, read.overlay]) {
                const ls = level.map((x) => x.l);
                expect(Math.max(...ls) - Math.min(...ls), `${theme}/${scheme}: one level, several tones: ${tone(level)}`).toBeLessThan(0.005);
            }
            const [raised, overlay] = [read.raised[0].l, read.overlay[0].l];
            if (scheme === 'dark') {
                expect(overlay - read.card, `${theme}/dark: a dialog is not a step above the card (${read.card.toFixed(3)}): ${tone(read.overlay)}`).toBeGreaterThanOrEqual(STEP);
                expect(raised - overlay, `${theme}/dark: a popup is not a step above a dialog (${overlay.toFixed(3)}): ${tone(read.raised)}`).toBeGreaterThanOrEqual(STEP);
            } else {
                expect(Math.min(raised, overlay), `${theme}/light: a level darker than the card (${read.card.toFixed(3)})`).toBeGreaterThanOrEqual(read.card - 0.001);
            }
            const low = Object.entries(read.pairs).filter(([, r]) => r < ON_OFF_MIN).map(([k, r]) => `${k}: ${r.toFixed(2)}`);
            expect(low, `${theme}/${scheme}: an on state below ${ON_OFF_MIN}:1 against its off state`).toEqual([]);
            expect(read.accents, `${theme}/${scheme}: a card accent covered by the theme`).toEqual([]);
        });
    }
}
