/**
 * What a /design page says about its component is what the component's stylesheet does: the sizes and
 * placements it lists are the stylesheet's, with the stylesheet's values, and its previews show them.
 *
 * Each page was written once, against a stylesheet that then moved: the drawer page listed widths the
 * drawer no longer had and showed no drawer (#1938), the dialog page named four sizes of five (#1939),
 * the popover page counted twelve placements and listed eight (#1940). The facts are read from the
 * stylesheet here, so the next change to it fails the page that describes it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixture';

const css = (name: string) => readFileSync(fileURLToPath(new URL(`../../design/src/${name}`, import.meta.url)), 'utf8');
const tokens = css('tokens.css');

/** Every match of a pattern's first group, in order, once each. */
const all = (text: string, re: RegExp) => [...new Set([...text.matchAll(re)].map((m) => m[1]))];

test('/design/drawer: every preview shows its drawer, at the size the stylesheet gives it', async ({ page }) => {
    // The sizes and their widths, as drawer.css sets them.
    const sizes = [...css('components/drawer.css').matchAll(/\.pdx-drawer\[size="(\w+)"\]\s*\{\s*--_drawer-width:\s*(\d+)px/g)]
        .map((m) => ({ size: m[1], px: Number(m[2]) }));
    expect(sizes.map((s) => s.size), 'drawer.css sizes').toEqual(['sm', 'md', 'lg']);

    await page.goto('/design/drawer', { waitUntil: 'networkidle' });
    // A drawer is fixed, translated off the page and hidden until it opens: a preview draws it in place.
    const previews = await page.locator('.drawer-preview').evaluateAll((frames) => frames.map((frame) => {
        const drawer = frame.querySelector<HTMLElement>('.pdx-drawer');
        if (!drawer) return { ok: false, why: 'no .pdx-drawer' };
        const f = frame.getBoundingClientRect(), d = drawer.getBoundingClientRect();
        const s = getComputedStyle(drawer);
        const inside = d.width > 0 && d.height > 0 && d.left >= f.left - 0.5 && d.right <= f.right + 0.5
            && d.top >= f.top - 0.5 && d.bottom <= f.bottom + 0.5;
        return { ok: inside && s.visibility === 'visible', why: `${Math.round(d.left)},${Math.round(d.top)} ${Math.round(d.width)}x${Math.round(d.height)} in ${Math.round(f.left)},${Math.round(f.top)} ${Math.round(f.width)}x${Math.round(f.height)}, ${s.visibility}` };
    }));
    expect(previews.length, 'drawer previews on the page').toBeGreaterThanOrEqual(4);
    expect(previews.filter((p) => !p.ok).map((p) => p.why), 'previews whose drawer is not drawn inside them').toEqual([]);

    // The Sizes section: a caption and a drawer per size, each as wide as the stylesheet says.
    const shown = await page.locator('.size-demo-item').evaluateAll((items) => items.map((item) => ({
        caption: item.querySelector('.pdx-txt-caption')?.textContent?.trim() ?? '',
        width: Math.round(item.querySelector('.pdx-drawer')?.getBoundingClientRect().width ?? 0),
    })));
    expect(shown).toEqual(sizes.map((s) => ({ caption: `${s.size} (${s.px}px)`, width: s.px })));
    // And the Reference table says the same widths.
    for (const s of sizes) {
        await expect(page.locator('.opt-row').filter({ has: page.locator('code', { hasText: `size="${s.size}"` }) })).toContainText(`${s.px}px`);
    }
});

test('/design/dialog: the Sizes section names and shows every size of the stylesheet', async ({ page }) => {
    const sizes = all(css('components/dialog.css'), /\.pdx-dialog-(sm|md|lg|xl|full)\b/g);
    expect(sizes, 'dialog.css sizes').toEqual(['sm', 'md', 'lg', 'xl', 'full']);
    const width = (s: string) => tokens.match(new RegExp(`--pdx-dialog-width-${s}:\\s*([\\d.]+px)`))?.[1];

    await page.goto('/design/dialog', { waitUntil: 'networkidle' });
    const cards = await page.locator('.size-card').evaluateAll((list) => list.map((card) => ({
        caption: card.querySelector('.pdx-txt-caption')?.textContent?.trim() ?? '',
        maxWidth: getComputedStyle(card.querySelector('.pdx-dialog')!).maxWidth,
    })));
    expect(cards.map((c) => c.caption.split(' ')[0]), 'the sizes the previews show').toEqual(sizes);
    for (const [i, s] of sizes.entries()) {
        // The fixed sizes are their token's width; full is the width of the page it covers.
        if (s !== 'full') expect(cards[i].maxWidth, `${s}'s preview`).toBe(width(s));
    }
    const intro = await page.locator('.size-grid').locator('xpath=preceding-sibling::p[1]').textContent();
    for (const s of sizes) expect(intro, `the Sizes text names ${s}`).toContain(s);
    // The Reference table lists each size class.
    for (const s of sizes) await expect(page.locator('.opt-row code', { hasText: new RegExp(`^\\.pdx-dialog-${s}$`) })).toHaveCount(1);
});

test('/design/popover: the Placements section lists every placement of the stylesheet, and counts them right', async ({ page }) => {
    const placements = all(css('components/popover.css'), /\.pdx-popover-((?:top|bottom|left|right)(?:-(?:start|end|left|right))?)\b/g).sort();
    expect(placements.length, 'popover.css placements').toBe(16);

    await page.goto('/design/popover', { waitUntil: 'networkidle' });
    const listed = (await page.locator('.placement-row code').allTextContents()).map((t) => t.trim().replace(/^pdx-popover-/, '')).sort();
    expect(listed).toEqual(placements);
    const intro = await page.locator('.placement-list').locator('xpath=preceding-sibling::p[1]').textContent();
    expect(intro).toContain(`${placements.length} placements`);
    await expect(page.locator('.opt-row').filter({ has: page.locator('code', { hasText: '.pdx-popover-{pos}' }) }))
        .toContainText(`${placements.length} placements`);
});
