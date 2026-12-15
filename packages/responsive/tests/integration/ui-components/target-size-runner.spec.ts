/**
 * Target size (WCAG 2.5.8, AA): every icon-only control on a scenario page takes a pointer in a
 * 24×24 area, in every theme (#1919).
 *
 * The scenarios are the manifests' a11y ones, the pages Dim 2 already opens. A control is icon-only
 * when its text has no letter and no digit: an icon button, a ×, a link around an image. A control
 * with words is left out, as WCAG leaves out a link inside a sentence.
 *
 * What is measured is where a pointer still lands on the control (elementFromPoint, from its centre
 * up, down, left and right), not its box: a glyph that keeps its drawing and takes the tap through a
 * centred pseudo-element (adaptive.css, E2) passes, as the criterion allows.
 *
 * Stricter than the criterion: WCAG's spacing exception (a short control whose 24px circle meets no
 * other control) is not taken. It holds for the layout on the scenario page and fails in the app that
 * puts a button next to the chip; a tap square costs nothing and holds in both.
 *
 * touch-targets.spec.ts measures the same thing for chosen commands with a coarse pointer, at 44.
 */
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario, applyTheme } from './contracts/measure';
import { manifests, blockManifests, scenarioPage } from './contracts/generated/manifests';
import { THEMES, schemeFor } from '../../manifests/_themes';

const MIN = 24;

interface Target { label: string; w: number; h: number; hitW: number; hitH: number; past: string }

/** Every visible, enabled, icon-only control in the visible section, with its box and hit extent. */
function measure(page: Page): Promise<Target[]> {
    return page.evaluate(() => {
        const section = document.querySelector('section:not([hidden])') ?? document.body;
        const controls = section.querySelectorAll<HTMLElement>(
            // A closable tab's × is aria-hidden — Delete and the tab's menu are its keyboard way — but
            // a pointer still closes the tab with it: it is a target (#1931).
            'button, a[href], summary, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [data-tab-close]',
        );
        const out: { label: string; w: number; h: number; hitW: number; hitH: number; past: string }[] = [];
        for (const el of controls) {
            // Inside a hidden or inert subtree, or switched off: not a target. A control hidden from
            // assistive technology by itself still takes a pointer, so it is measured.
            if (el.parentElement?.closest('[aria-hidden="true"], [inert]')) continue;
            if (el.closest('[disabled], [aria-disabled="true"]')) continue;
            const text = (el.textContent ?? '').trim();
            if (/[\p{L}\p{N}]/u.test(text)) continue;
            if (el.getBoundingClientRect().width === 0 || el.getBoundingClientRect().height === 0) continue;
            const cs = getComputedStyle(el);
            if (cs.visibility !== 'visible' || cs.pointerEvents === 'none') continue;
            // Scrolled into view first, the page and any scrolling box around it, as a user scrolls
            // to it: past the viewport's edge elementFromPoint answers nothing, and past a
            // scrolling toolbar's edge it answers the toolbar, so a control half scrolled out
            // would read short.
            el.scrollIntoView({ block: 'center', inline: 'nearest' });
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const hits = (x: number, y: number): boolean => {
                const h = document.elementFromPoint(x, y);
                return !!h && (h === el || el.contains(h));
            };
            // Covered at its centre (behind an overlay, scrolled out of a clipping box): not a
            // target a pointer can reach now, so not measured.
            if (!hits(cx, cy)) continue;
            const reach = (dx: number, dy: number): number => {
                let n = 0;
                while (n < 60 && hits(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
                return n;
            };
            const tagOf = (n: Element | null): string => {
                if (!n) return 'nothing';
                const c = typeof n.className === 'string' ? n.className.trim().split(/\s+/)[0] : '';
                return `${n.tagName.toLowerCase()}${c ? '.' + c : ''}`;
            };
            const name = el.getAttribute('aria-label') ?? el.getAttribute('title') ?? text;
            const up = reach(0, -1), down = reach(0, 1), left = reach(-1, 0), right = reach(1, 0);
            // What takes the pointer just past each edge of the area: the element to look at when
            // the area is short.
            const past = (dx: number, dy: number, n: number): string => tagOf(document.elementFromPoint(cx + dx * (n + 1), cy + dy * (n + 1)));
            out.push({
                label: `${tagOf(el)}${name ? ` "${name}"` : ''}`,
                w: r.width, h: r.height,
                hitW: left + right + 1,
                hitH: up + down + 1,
                past: `above ${past(0, -1, up)}, below ${past(0, 1, down)}, left ${past(-1, 0, left)}, right ${past(1, 0, right)}`,
            });
        }
        return out;
    });
}

/**
 * The controls a pointer reaches over less than 24px in either direction. A pixel of tolerance, what
 * hit testing can resolve (touch-targets.spec.ts, `failures`).
 */
function shortfalls(found: Target[]): string[] {
    return found
        .filter((t) => t.hitW < MIN - 1 || t.hitH < MIN - 1)
        .map((t) => `${t.label}: ${t.hitW}x${t.hitH} hit (box ${t.w.toFixed(1)}x${t.h.toFixed(1)}; ${t.past})`);
}

for (const m of [...manifests, ...blockManifests]) {
    if (!m.a11y) continue;
    const themes = m.themes ?? THEMES;

    for (const scenarioId of m.a11y.scenarios) {
        const pageSlug = scenarioPage[scenarioId];
        test.describe(`target size: ${scenarioId}`, () => {
            let shared: Page;
            test.beforeAll(async ({ sharedContext }) => {
                shared = await sharedContext.newPage();
                await shared.setViewportSize({ width: 1280, height: 800 });
                await goToScenario(shared, scenarioId, themes[0], { page: pageSlug, scheme: schemeFor(themes[0]) });
            });
            test.afterAll(async () => { await shared?.close(); });

            for (const theme of themes) {
                const label = theme === 'neutral' ? scenarioId : `${scenarioId} [${theme}]`;
                test(`target size: ${label}`, async () => {
                    const page = shared;
                    await applyTheme(page, theme, schemeFor(theme));
                    await expect(page.locator('html')).toHaveAttribute('pdx-theme', theme);
                    expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true);
                    const found = await measure(page);
                    expect(shortfalls(found), `${label}: icon-only controls under ${MIN}x${MIN}`).toEqual([]);
                });
            }
        });
    }
}
