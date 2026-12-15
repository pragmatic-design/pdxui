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
