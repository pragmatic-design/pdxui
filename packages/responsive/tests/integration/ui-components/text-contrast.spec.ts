/**
 * Rendered text: every text of every scenario reaches WCAG 1.4.3 in every theme and both schemes (#1915).
 *
 * The token pairs `validate()` checks say what a theme guarantees; they cannot see a component that
 * paints its text with a fill (`--pdx-color-warning` on the page, 2.15:1 in neutral) or with a
 * colour that ignores `pdx-scheme`. This check reads what is drawn: each text node's colour and the
 * colour under it, both as the browser computes them.
 *
 * The ground is composited, not guessed: from the text's element up to <html>, each element's
 * background and opacity are applied in paint order, over the page canvas (#121212 in the dark
 * scheme). The text is composited the same way, so a translucent label or a group at half opacity is
 * measured as it is seen. Colours are read back through a canvas, so oklch, relative colours and
 * light-dark() arrive as the sRGB the screen shows.
 *
 * Not measured, as WCAG exempts it or as no single colour stands under it:
 * - text of an inactive control (`:disabled`, `[aria-disabled="true"]`, `[disabled]`, `[inert]`);
 * - text under an element whose own `style` sets a `--pdx-*` token: its colours are the page's;
 * - text that is not seen: hidden, transparent, clipped to a pixel (a visually hidden label), or
 *   under something else at its centre (the page behind a modal's backdrop);
 * - text over a background image or gradient on its way to the canvas, and text painted with a
 *   gradient (`background-clip: text`). These are counted and named in the test's annotations, so
 *   what the check could not see is said, not hidden.
 *
 * One test per scenario, which loads its page once and re-themes it in place for the 13 themes × 2
 * schemes, with transitions off: a colour caught mid-transition is neither theme.
 */
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario, applyTheme } from './contracts/measure';
import { freezeAnimations } from './contracts/assertions';
import { manifests, scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

/** WCAG 1.4.3: normal text 4.5:1, large text (24px, or 18.66px bold) 3:1. */
const NORMAL = 4.5;
const LARGE = 3;

interface Reading {
    failures: string[];
    /** Texts the check could not measure, by reason. */
    unmeasured: string[];
}

/** Measures every text of the visible scenario. */
function measureScenario(page: Page, thresholds: { normal: number; large: number }): Promise<Reading> {
    return page.evaluate(({ normal, large }) => {
        const section = document.querySelector('section[data-scenario]:not([hidden])');
        if (!section) return { failures: ['no visible scenario'], unmeasured: [] };

        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const ctx = cv.getContext('2d', { willReadFrequently: true })!;
        const cache = new Map<string, number[]>();
        /** A CSS colour as premultiplied sRGB, the way it is drawn. */
        const rgba = (css: string): number[] => {
            const hit = cache.get(css);
            if (hit) return hit;
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = '#000';
            ctx.fillStyle = css;
            ctx.fillRect(0, 0, 1, 1);
            const d = ctx.getImageData(0, 0, 1, 1).data;
            const a = d[3] / 255;
            const c = [(d[0] / 255) * a, (d[1] / 255) * a, (d[2] / 255) * a, a];
            cache.set(css, c);
            return c;
        };
        const over = (top: number[], bottom: number[]) => top.map((v, i) => v + bottom[i] * (1 - top[3]));
        const scale = (c: number[], k: number) => c.map((v) => v * k);
        const lum = (c: number[]) => {
            const lin = c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
            return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
        };
        const hex = (c: number[]) => '#' + c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
        const dark = document.documentElement.getAttribute('pdx-scheme') === 'dark';
        const canvas = dark ? [18 / 255, 18 / 255, 18 / 255, 1] : [1, 1, 1, 1];
        const describe = (el: Element) => {
            const host = el.closest('[data-test]');
            const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '';
            return (host && host !== el ? `[data-test="${host.getAttribute('data-test')}"] ` : '') + el.tagName.toLowerCase() + cls;
        };

        const failures: string[] = [];
        const unmeasured: string[] = [];
        const seen = new Set<Element>();
        const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = (node.textContent ?? '').trim();
            if (!text) continue;
            const el = node.parentElement;
            if (!el || seen.has(el) || el.closest('svg, script, style, template')) continue;
            seen.add(el);

            if (el.closest(':disabled, [aria-disabled="true"], [disabled], [inert]')) continue;
            // Under an element whose own style sets a library token: the colours are the page's,
            // chosen by whoever set it (a `*-tokens` scenario paints sentinel colours to prove the
            // token is wired), not the library's.
            let overridden = false;
            for (let n: Element | null = el; n && n !== section; n = n.parentElement) {
                if (/(^|;)\s*--pdx-/.test(n.getAttribute('style') ?? '')) { overridden = true; break; }
            }
            if (overridden) continue;
            if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const box = [...range.getClientRects()].find((r) => r.width > 1 && r.height > 1);
            if (!box) continue;

            // Clipped to nothing on the way up: a visually hidden label.
            let clipped = false;
            for (let n: Element | null = el; n && n !== section; n = n.parentElement) {
                const cs = getComputedStyle(n);
                const r = n.getBoundingClientRect();
                if ((r.width <= 1 || r.height <= 1) && cs.overflow !== 'visible') { clipped = true; break; }
                if (cs.clip !== 'auto' && cs.position === 'absolute' && (r.width <= 2 || r.height <= 2)) { clipped = true; break; }
            }
            if (clipped) continue;

            // Under something else at its centre: the page behind an open modal, say.
            const cx = box.left + box.width / 2;
            const cy = box.top + box.height / 2;
            if (cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight) {
                const top = document.elementFromPoint(cx, cy);
                if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;
            }

            const ecs = getComputedStyle(el);
            const sample = text.slice(0, 32);
            const fill = ecs.webkitTextFillColor || ecs.color;
            if (ecs.backgroundClip === 'text' || rgba(fill)[3] === 0) {
                unmeasured.push(`gradient text: ${describe(el)} "${sample}"`);
                continue;
            }

            // Paint order from the text down: the text over its element's background, that group at
            // its opacity, over the parent's background, and so on to <html>, then the canvas.
            let withText = rgba(fill);
            let ground = [0, 0, 0, 0];
            let image: string | null = null;
            for (let n: Element | null = el; n; n = n.parentElement) {
                const cs = getComputedStyle(n);
                if (cs.backgroundImage !== 'none' && !image) image = describe(n);
                const bg = rgba(cs.backgroundColor);
                withText = over(withText, bg);
                ground = over(ground, bg);
                const o = Number(cs.opacity);
                if (o < 1) { withText = scale(withText, o); ground = scale(ground, o); }
            }
            if (image) {
                unmeasured.push(`on an image (${image}): ${describe(el)} "${sample}"`);
                continue;
            }
            withText = over(withText, canvas);
            ground = over(ground, canvas);

            const size = parseFloat(ecs.fontSize);
            const bold = Number(ecs.fontWeight) >= 700;
            const need = size >= 24 || (size >= 18.66 && bold) ? large : normal;
            const [a, b] = [lum(withText), lum(ground)];
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < need) {
                failures.push(`${describe(el)} "${sample}": ${ratio.toFixed(2)}:1 < ${need}, ${hex(withText)} on ${hex(ground)}`);
            }
        }
        return { failures, unmeasured };
    }, thresholds);
}

for (const m of manifests) {
    const themes = m.themes ?? THEMES;
    for (const scenario of m.scenarios) {
        const pageSlug = scenarioPage[scenario.id];
        if (!pageSlug) continue;

        test(`text contrast: ${scenario.id}`, async ({ sharedContext }) => {
            const page = await sharedContext.newPage();
            try {
                await goToScenario(page, scenario.id, themes[0], { page: pageSlug, scheme: 'light' });
                await freezeAnimations(page);
                const failures: string[] = [];
                const unmeasured = new Set<string>();
                for (const theme of themes) {
                    for (const scheme of ['light', 'dark'] as const) {
                        await applyTheme(page, theme, scheme);
                        // The page is reused: prove the re-theme happened, or 26 readings measure one theme.
                        expect(await page.evaluate(() => [document.documentElement.getAttribute('pdx-theme'), document.documentElement.getAttribute('pdx-scheme')]))
                            .toEqual([theme, scheme]);
                        const r = await measureScenario(page, { normal: NORMAL, large: LARGE });
                        for (const f of r.failures) failures.push(`[${theme} · ${scheme}] ${f}`);
                        for (const u of r.unmeasured) unmeasured.add(u);
                    }
                }
                for (const u of unmeasured) test.info().annotations.push({ type: 'unmeasured', description: u });
                expect(failures, `${scenario.id}: rendered text under WCAG 1.4.3`).toEqual([]);
            } finally {
                await page.close();
            }
        });
    }
}
