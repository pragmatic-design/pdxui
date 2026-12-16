import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// In a nested navigation only the current page wears the current-page fill (#1933).
//
// The /design/nav demo marked "Settings" and its child "Security" both `.active`, and the sheet drew
// the two with the same filled background: two items read as the current page. The parent of the
// current page now shows that it holds it, by colour and weight, and keeps a plain background,
// whether or not it carries `.active` itself. Measured in every theme and scheme.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));

interface Item { background: string; color: string; weight: string }

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark']) {
        test(`${theme}/${scheme}: one item has the current-page fill, its parent shows it holds it`, async ({ page }) => {
            await page.goto(HARNESS);
            const items = await page.evaluate(([theme, scheme]) => {
                const html = document.documentElement;
                html.setAttribute('pdx-theme', theme);
                html.setAttribute('pdx-scheme', scheme);
                const box = document.createElement('div');
                box.style.width = '280px';
                // The parent marked as the demo marked it, and a second parent with no mark at all.
                box.innerHTML = `
                    <nav class="pdx-nav">
                        <a href="#" class="pdx-nav-item" data-k="plain">Dashboard</a>
                        <a href="#" class="pdx-nav-item active" data-k="marked-parent">Settings</a>
                        <nav class="pdx-nav">
                            <a href="#" class="pdx-nav-item" data-k="sibling">General</a>
                            <a href="#" class="pdx-nav-item" aria-current="page" data-k="current">Security</a>
                        </nav>
                    </nav>
                    <nav class="pdx-nav">
                        <a href="#" class="pdx-nav-item" data-k="parent">Account</a>
                        <nav class="pdx-nav">
                            <a href="#" class="pdx-nav-item active" data-k="current-by-class">Profile</a>
                        </nav>
                    </nav>`;
                document.body.appendChild(box);
                const out: Record<string, { background: string; color: string; weight: string }> = {};
                for (const el of box.querySelectorAll<HTMLElement>('[data-k]')) {
                    const cs = getComputedStyle(el);
                    out[el.dataset.k!] = { background: cs.backgroundColor, color: cs.color, weight: cs.fontWeight };
                }
                return out;
            }, [theme, scheme]) as Record<string, Item>;

            const same = (a: Item, b: Item) => a.background === b.background && a.color === b.color && a.weight === b.weight;
            // The premise: the current page differs from a plain item.
            expect(items.current.background, 'the current page has a fill of its own').not.toBe(items.plain.background);
            // Only the current page has its fill: neither parent shares it.
            expect(items['marked-parent'].background, 'a parent marked .active').toBe(items.plain.background);
            expect(items.parent.background, 'an unmarked parent').toBe(items.plain.background);
            // The parent shows that it holds the current page: it is not drawn as a plain item.
            expect(same(items['marked-parent'], items.plain), 'a parent marked .active reads as a plain item').toBe(false);
            expect(same(items.parent, items.plain), 'an unmarked parent reads as a plain item').toBe(false);
            expect(same(items['marked-parent'], items.parent), 'the two parents are drawn alike').toBe(true);
            // `.active` on a leaf is still the current page.
            expect(items['current-by-class'].background).toBe(items.current.background);
        });
    }
}
