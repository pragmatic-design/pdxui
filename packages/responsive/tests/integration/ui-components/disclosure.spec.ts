// One disclosure arrow for everything that expands, its shape set by the theme (#1491). pdx-tree drew
// an 8px bordered box, pdx-tree-select the text glyph › in an 18px button: two arrows side by side, and
// no theme could reshape either. Both draw the `.pdx-disclosure` primitive now. Measured in Chromium in
// every theme, each loaded by its own navigation: the two arrows have one box and one mark, and
// Cupertino's is the triangle of Apple's HIG (macOS outline views), every other theme's a chevron.
// The theme's `--pdx-disclosure-shape` reaches the CSS as setTheme puts it: the attribute on <html>
// under baseline-2024 (written here from the token, as applyTheme writes it), a style query under
// baseline-2026.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup, applyTheme } from './contracts/measure';

const THEMES = ['neutral', 'material', 'fluent', 'cupertino', 'metro', 'corporate', 'playful', 'editorial',
    'cyberpunk', 'glass', 'neumorphic', 'pragmatic', 'pragmatic-gold'];
const TRIANGLE = new Set(['cupertino']);

const NODES = [{ id: 'fruits', label: 'Fruits', children: [{ id: 'apple', label: 'Apple' }] }];
const OPTIONS = JSON.stringify([{ value: 'fruits', label: 'Fruits', children: [{ value: 'apple', label: 'Apple' }] }]);

async function mount(page: Page, theme: string): Promise<void> {
    await openPage(page, `/gotchas.html?case=disclosure&theme=${theme}`);
    await applyTheme(page, theme);
    const html = `<pdx-tree id="t"></pdx-tree><pdx-tree-select id="s" options='${OPTIONS}'></pdx-tree-select>`;
    await loadMarkup(page, html);
    await page.evaluate(([markup, nodes]) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.paddingBottom = '200px';
        f.innerHTML = markup;
        document.body.appendChild(f);
        (document.getElementById('t') as unknown as { nodes: unknown }).nodes = nodes;
    }, [html, NODES] as const);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.locator('#s [data-part="root"]').click();
    await expect(page.locator('#s .pdx-tree-toggle .pdx-disclosure').first()).toBeAttached();
}

test('pdx-tree and pdx-tree-select draw one arrow, the theme\'s shape, in every theme', async ({ page }) => {
    const wrong: string[] = [];
    const primaries = new Set<string>();
    for (const theme of THEMES) {
        await mount(page, theme);
        const arrows = await page.evaluate(() => {
            const root = getComputedStyle(document.documentElement);
            const read = (sel: string) => {
                const el = document.querySelector(sel)!;
                const box = el.getBoundingClientRect();
                const mark = getComputedStyle(el, '::before');
                return { box: `${box.width}x${box.height}`, mark: `${mark.width}x${mark.height}`, clip: mark.clipPath, text: el.textContent };
            };
            return {
                shape: root.getPropertyValue('--pdx-disclosure-shape').trim(),
                primary: getComputedStyle(document.querySelector('#s')!).getPropertyValue('--pdx-color-primary').trim(),
                tree: read('#t .pdx-tree-item[aria-expanded] > .pdx-disclosure'),
                select: read('#s .pdx-tree-toggle .pdx-disclosure'),
            };
        });
        primaries.add(arrows.primary);
        const expected = TRIANGLE.has(theme) ? 'triangle' : 'chevron';
        if (arrows.shape !== expected) wrong.push(`${theme}: --pdx-disclosure-shape is "${arrows.shape}", not ${expected}`);
        if (arrows.tree.box !== arrows.select.box) wrong.push(`${theme}: boxes ${arrows.tree.box} vs ${arrows.select.box}`);
        if (arrows.tree.mark !== arrows.select.mark) wrong.push(`${theme}: marks ${arrows.tree.mark} vs ${arrows.select.mark}`);
        const drawnTriangle = arrows.tree.clip.startsWith('polygon') && arrows.select.clip.startsWith('polygon');
        if (drawnTriangle !== (expected === 'triangle')) wrong.push(`${theme}: drawn as ${drawnTriangle ? 'a triangle' : 'a chevron'}, not ${expected}`);
        if (arrows.select.text) wrong.push(`${theme}: the tree-select arrow holds text "${arrows.select.text}"`);
    }
    // The control: the themes really changed, or this measured one theme thirteen times.
    expect(primaries.size, `the 13 themes gave one primary colour: ${[...primaries].join(' | ')}`).toBeGreaterThan(8);
    expect(wrong).toEqual([]);
});

// The other components that open and close in place draw the same arrow (#1491): a pdx-nav-menu group
// and heading, a collapsible pdx-fieldset, a pdx-data-grid group row. Same mark as the tree's, the
// theme's shape, and turned when open.
test('nav-menu groups, a collapsible fieldset and data-grid groups draw the same arrow', async ({ page }) => {
    const wrong: string[] = [];
    for (const theme of ['neutral', 'cupertino']) {
        await mount(page, theme);
        // Their modules loaded first: a property set on an element not yet upgraded shadows the component's.
        await loadMarkup(page, '<pdx-nav-menu></pdx-nav-menu><pdx-fieldset></pdx-fieldset><pdx-data-grid></pdx-data-grid>');
        await page.evaluate(() => {
            const f = document.getElementById('f')!;
            f.insertAdjacentHTML('beforeend',
                '<pdx-nav-menu id="n"></pdx-nav-menu>'
                + '<pdx-fieldset id="fs" legend="Address" collapsible><input aria-label="Street"></pdx-fieldset>'
                + '<pdx-data-grid id="g" style="height: 240px"></pdx-data-grid>');
            (document.getElementById('n') as unknown as { items: unknown }).items = [
                { key: 'tickets', label: 'Tickets', children: [{ key: 'open', label: 'Open', href: '#open' }] },
                { key: 'admin', label: 'Admin', type: 'header', children: [{ key: 'users', label: 'Users', href: '#users' }] },
            ];
            const g = document.getElementById('g') as unknown as Record<string, unknown>;
            g.columns = [{ field: 'name', header: 'Name' }, { field: 'team', header: 'Team' }];
            g.data = [{ id: 1, name: 'Ada', team: 'Core' }, { id: 2, name: 'Linus', team: 'Kernel' }];
            g.groupBy = [{ field: 'team' }];
        });
        await expect(page.locator('#g .pdx-dg-group-toggle .pdx-disclosure').first()).toBeAttached();
        const arrows = await page.evaluate(() => {
            const read = (sel: string) => {
                const el = document.querySelector(sel);
                if (!el) return null;
                const mark = getComputedStyle(el, '::before');
                return { mark: `${mark.width}x${mark.height}`, clip: mark.clipPath, transform: getComputedStyle(el).transform };
            };
            return {
                tree: read('#t .pdx-tree-item[aria-expanded] > .pdx-disclosure'),
                navGroup: read('#n .pdx-nav-group-trigger > .pdx-disclosure'),
                navHeading: read('#n .pdx-nav-heading-toggle > .pdx-disclosure'),
                fieldset: read('#fs .pdx-fieldset-toggle > .pdx-disclosure'),
                gridGroup: read('#g .pdx-dg-group-toggle > .pdx-disclosure'),
            };
        });
        const triangle = theme === 'cupertino';
        for (const [name, a] of Object.entries(arrows)) {
            if (!a) { wrong.push(`${theme}: ${name} has no .pdx-disclosure arrow`); continue; }
            if (a.mark !== arrows.tree!.mark) wrong.push(`${theme}: ${name} mark ${a.mark}, the tree's ${arrows.tree!.mark}`);
            if (a.clip.startsWith('polygon') !== triangle) wrong.push(`${theme}: ${name} is not the theme's ${triangle ? 'triangle' : 'chevron'}`);
        }
        // Turned when its toggle closes: the fieldset, open by default, folded by a click.
        const before = arrows.fieldset?.transform;
        await page.locator('#fs .pdx-fieldset-toggle').click();
        await expect(page.locator('#fs .pdx-fieldset-toggle')).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(() => page.locator('#fs .pdx-fieldset-toggle > .pdx-disclosure')
            .evaluate((el) => getComputedStyle(el).transform)).not.toBe(before);
    }
    expect(wrong).toEqual([]);
});

test('no pdx-tree-select row draws its arrow as the text ›', async ({ page }) => {
    await mount(page, 'neutral');
    const rows = await page.locator('#s [role="treeitem"]').allTextContents();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((t) => t.includes('›'))).toEqual([]);
});
