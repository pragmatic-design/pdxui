/**
 * The CSS-only tier's states on its own /design pages, measured in Chromium: a state the page shows
 * must be drawn by the stylesheet, with the markup the page tells a reader to write.
 */
import { test, expect } from './fixture';

test.describe('/design/tabs', () => {
    // #1923: the page documented `.active`, which no stylesheet drew; the state is
    // `aria-selected="true"`, the one a screen reader hears, and every bar shows exactly one tab as it.
    test('every tab bar shows exactly one tab as the active one, the aria-selected one', async ({ page }) => {
        await page.goto('/design/tabs', { waitUntil: 'networkidle' });
        const bars = page.locator('div.pdx-tabs');
        expect(await bars.count()).toBeGreaterThanOrEqual(3);
        const found = await bars.evaluateAll((list) => list.map((bar) => {
            const tabs = [...bar.querySelectorAll<HTMLElement>('.pdx-tab:not([disabled])')];
            const look = (t: HTMLElement) => {
                const s = getComputedStyle(t);
                return [s.color, s.fontWeight, s.borderBottomColor, s.backgroundColor].join('|');
            };
            const looks = tabs.map(look);
            const count = new Map<string, number>();
            for (const l of looks) count.set(l, (count.get(l) ?? 0) + 1);
            const apart = tabs.filter((_, i) => count.get(looks[i]) === 1);
            return {
                text: tabs.map((t) => t.textContent!.trim()).join(' / '),
                apart: apart.map((t) => t.textContent!.trim()),
                selected: tabs.filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.textContent!.trim()),
            };
        }));
        for (const bar of found) {
            expect(bar.selected, `${bar.text}: one tab is aria-selected`).toHaveLength(1);
            expect(bar.apart, `${bar.text}: the tab drawn apart from the others`).toEqual(bar.selected);
        }
    });

    test('the page documents one active state, aria-selected', async ({ page }) => {
        await page.goto('/design/tabs', { waitUntil: 'networkidle' });
        await expect(page.locator('main')).not.toContainText('.active');
    });

    // One state, in every theme: a class `active` on a tab that is not aria-selected draws nothing.
    // Material kept `.pdx-tab:is(.active, [aria-selected="true"])` after #1923 and drew its indicator.
    test('no theme draws a tab with the class active as the active tab', async ({ page }) => {
        await page.goto('/design/tabs', { waitUntil: 'networkidle' });
        const tab = page.locator('div.pdx-tabs > .pdx-tab[aria-selected="false"]:not([disabled])').first();
        await expect(tab).toHaveCount(1);
        const themes = ['neutral', 'material', 'fluent', 'cupertino', 'metro', 'corporate', 'playful', 'editorial', 'cyberpunk', 'glass', 'neumorphic', 'pragmatic', 'pragmatic-gold'];
        const drawn = await tab.evaluate((t, list) => {
            const look = () => {
                const s = getComputedStyle(t);
                return [s.color, s.fontWeight, s.borderBottomColor, s.backgroundColor, s.boxShadow].join('|');
            };
            const out: string[] = [];
            for (const theme of list) {
                document.documentElement.setAttribute('pdx-theme', theme);
                t.classList.remove('active');
                const before = look();
                t.classList.add('active');
                if (look() !== before) out.push(theme);
                t.classList.remove('active');
            }
            return out;
        }, themes);
        expect(drawn, 'themes that draw .active').toEqual([]);
    });
});

test.describe('loading buttons', () => {
    // #1925: `.pdx-loading { color: transparent }` lost to every variant's colour, so the label stayed
    // under the spinner. A loading button paints no label, keeps its idle width, and its spinner is
    // seen on its fill: 3:1 against what is behind it, measured on the colours the browser resolves.
    type Seen = { label: string; paint: number; spinner: number; widthDelta: number };
    /** `class`: the native button takes `.pdx-loading`; `prop`: the pdx-button's `loading` is set. */
    async function measure(page: import('@playwright/test').Page, selector: string, how: 'class' | 'prop'): Promise<Seen[]> {
        return page.locator(selector).evaluateAll(async (els, mode) => {
            const toggle = (el: Element, on: boolean) => {
                if (mode === 'class') el.classList.toggle('pdx-loading', on);
                else (el as HTMLElement & { loading: boolean }).loading = on;
            };
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const g = canvas.getContext('2d', { willReadFrequently: true })!;
            const rgba = (c: string) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
            const lum = ([r, gr, b]: number[]) => {
                const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
                return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
            };
            // The colour behind the button: the first ancestor with a background, else the page.
            const behind = (el: Element) => {
                for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
                    const bg = getComputedStyle(n).backgroundColor;
                    if (rgba(bg)[3] > 0) return bg;
                }
                return getComputedStyle(document.documentElement).backgroundColor;
            };
            const paintOver = (base: string, top: string) => { g.clearRect(0, 0, 1, 1); g.fillStyle = base; g.fillRect(0, 0, 1, 1); g.fillStyle = top; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
            const out = [];
            for (const host of els) {
                const btn = (host.matches('pdx-button') ? host.querySelector('[data-part="root"]') : host) as HTMLElement;
                toggle(host, false);
                await new Promise(requestAnimationFrame);
                const idle = btn.getBoundingClientRect().width;
                toggle(host, true);
                await new Promise(requestAnimationFrame);
                // The scheme change can still be interpolating foreground and fill.
                // Wait for CSS transitions only. The spinner itself runs forever.
                await Promise.all(btn.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
                const s = getComputedStyle(btn);
                // The fill is the background colour over what is behind; a gradient (the Pragmatic
                // themes paint their primary as one) covers the box, so then the fill is each of its
                // stops. The spinner is measured against each, and the worst counts.
                const base = paintOver(behind(btn), s.backgroundColor);
                const baseCss = `rgb(${base.slice(0, 3).join(',')})`;
                const stops = s.backgroundImage.match(/(?:oklch|oklab|rgba?|hsla?|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi) ?? [];
                const fills = stops.length ? stops.map((c) => paintOver(baseCss, c)) : [base];
                const spinColour = getComputedStyle(btn, '::after').borderTopColor;
                const ratios = fills.map((fill) => {
                    const spin = paintOver(`rgb(${fill.slice(0, 3).join(',')})`, spinColour);
                    const [a, b] = [lum(fill), lum(spin)];
                    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
                });
                out.push({
                    label: `${btn.className || host.getAttribute('variant')} "${btn.textContent!.trim()}"`,
                    paint: rgba(s.webkitTextFillColor)[3],
                    spinner: Math.min(...ratios),
                    widthDelta: Math.abs(btn.getBoundingClientRect().width - idle),
                });
            }
            return out;
        }, how);
    }
    const check = (seen: Seen[]) => {
        expect(seen.length).toBeGreaterThanOrEqual(3);
        for (const b of seen) {
            expect(b.paint, `${b.label}: the label's paint alpha`).toBe(0);
            expect(b.spinner, `${b.label}: spinner against its fill`).toBeGreaterThanOrEqual(3);
            expect(b.widthDelta, `${b.label}: width change`).toBeLessThanOrEqual(0.5);
        }
    };

    for (const scheme of ['light', 'dark']) {
        test(`/design/buttons, ${scheme}: a .pdx-loading button shows its spinner and no label, at its idle width`, async ({ page }) => {
            await page.goto('/design/buttons', { waitUntil: 'networkidle' });
            await page.evaluate((s) => document.documentElement.setAttribute('pdx-scheme', s), scheme);
            check(await measure(page, 'button.pdx-loading', 'class'));
        });

        test(`/components/pdx-button, ${scheme}: a loading pdx-button shows its spinner and no label, at its idle width`, async ({ page }) => {
            await page.goto('/components/pdx-button', { waitUntil: 'networkidle' });
            await page.evaluate((s) => document.documentElement.setAttribute('pdx-scheme', s), scheme);
            const variants = ['primary', 'secondary', 'outline', 'ghost', 'danger', 'success', 'warning', 'info'];
            const selector = variants.map((v) => `.cmp-gallery pdx-button[variant="${v}"]:not([disabled]):not([loading])`).join(', ');
            // One per variant: the first of each.
            await page.evaluate((sel) => {
                const seen = new Set<string>();
                for (const b of document.querySelectorAll(sel)) {
                    const v = b.getAttribute('variant')!;
                    if (!seen.has(v)) { seen.add(v); b.setAttribute('data-loading-probe', ''); }
                }
            }, selector);
            check(await measure(page, '[data-loading-probe]', 'prop'));
        });
    }
});

test.describe('coloured outline buttons on hover', () => {
    // #1927: the hover of `.pdx-outline-{primary,danger,success,warning}` was a fixed ramp step
    // (`--pdx-primary-50`, near white), the same in both schemes: in dark the label, in its `-ink`
    // colour for the dark page, sat on that near-white, about 1.5:1. The label keeps 4.5:1 on the hover
    // fill in every theme and scheme.
    const THEMES = ['neutral', 'material', 'fluent', 'cupertino', 'metro', 'corporate', 'playful', 'editorial', 'cyberpunk', 'glass', 'neumorphic', 'pragmatic', 'pragmatic-gold'];
    for (const scheme of ['light', 'dark']) {
        test(`/design/buttons, ${scheme}: a coloured outline button's label keeps 4.5:1 on its hover fill`, async ({ page }) => {
            await page.goto('/design/buttons', { waitUntil: 'networkidle' });
            const buttons = page.locator('button.pdx-outline:is(.pdx-outline-primary, .pdx-outline-danger, .pdx-outline-success, .pdx-outline-warning)');
            await expect(buttons).toHaveCount(4);
            const failures: string[] = [];
            for (const theme of THEMES) {
                await page.evaluate(([t, s]) => {
                    document.documentElement.setAttribute('pdx-theme', t);
                    document.documentElement.setAttribute('pdx-scheme', s);
                }, [theme, scheme]);
                for (let i = 0; i < 4; i++) {
                    const btn = buttons.nth(i);
                    await btn.hover();
                    const seen = await btn.evaluate(async (el) => {
                        await Promise.all(el.getAnimations().map((a) => a.finished));
                        const canvas = document.createElement('canvas');
                        canvas.width = canvas.height = 1;
                        const g = canvas.getContext('2d', { willReadFrequently: true })!;
                        const over = (...layers: string[]) => {
                            g.clearRect(0, 0, 1, 1);
                            for (const c of layers) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
                            return [...g.getImageData(0, 0, 1, 1).data];
                        };
                        const lum = ([r, gr, b]: number[]) => {
                            const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
                            return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
                        };
                        // What is behind the button: the first ancestor with a background, else the page.
                        let behind = getComputedStyle(document.documentElement).backgroundColor;
                        for (let n = el.parentElement; n; n = n.parentElement) {
                            const bg = getComputedStyle(n).backgroundColor;
                            if (over(bg)[3] > 0) { behind = bg; break; }
                        }
                        const s = getComputedStyle(el);
                        const fill = over(behind, s.backgroundColor);
                        const text = over(`rgb(${fill.slice(0, 3).join(',')})`, s.color);
                        const [a, b] = [lum(fill), lum(text)];
                        return { label: el.className, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
                    });
                    if (seen.ratio < 4.5) failures.push(`${theme} ${seen.label}: ${seen.ratio.toFixed(2)}:1`);
                }
            }
            expect(failures, 'label on the hover fill below 4.5:1').toEqual([]);
        });
    }
});

test.describe('native selects in the CSS demos', () => {
    // #1935: three compositions wrote `<select class="pdx-select">`, the custom element's class, which
    // draws nothing on a native select: in dark it was the browser's light grey control in a dark
    // panel. A native select is `select.pdx-input`, drawn as the system's fields; in a toolbar it is no
    // taller than the toolbar's buttons.
    for (const path of ['/design/toolbar', '/design/tabs', '/design/drawer']) {
        test(`${path}, dark: every native select is drawn as the system's field`, async ({ page }) => {
            await page.goto(path, { waitUntil: 'networkidle' });
            await page.evaluate(() => document.documentElement.setAttribute('pdx-scheme', 'dark'));
            const selects = page.locator('main select');
            expect(await selects.count()).toBeGreaterThanOrEqual(1);
            const seen = await selects.evaluateAll((list) => list.map((sel) => {
                const probe = document.createElement('select');
                probe.className = 'pdx-input';
                sel.parentElement!.appendChild(probe);
                const look = (el: Element) => { const s = getComputedStyle(el); return `${s.backgroundColor} | ${s.borderTopColor}`; };
                const expected = look(probe);
                probe.remove();
                const bar = sel.closest('.pdx-toolbar');
                const buttons = bar ? [...bar.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height) : [];
                return {
                    name: sel.querySelector('option')?.textContent ?? '',
                    got: look(sel),
                    expected,
                    taller: buttons.length ? sel.getBoundingClientRect().height - Math.max(...buttons) : 0,
                };
            }));
            for (const s of seen) {
                expect(s.got, `select "${s.name}"`).toBe(s.expected);
                expect(s.taller, `select "${s.name}": taller than its toolbar's buttons by`).toBeLessThanOrEqual(0.5);
            }
        });
    }
});

test.describe('/design/kbd', () => {
    // #1932: `.pdx-kbd-seq` set a smaller font on the wrapper, so its keys shrank to about 9px, and the
    // demos wrote no "then" between them: `g i` read like a combination. A key in a sequence is the size
    // it is alone, and a separator stands between two keys of a sequence.
    test('a key in a sequence is the size it is alone, and a separator stands between the keys', async ({ page }) => {
        await page.goto('/design/kbd', { waitUntil: 'networkidle' });
        const seqs = page.locator('.pdx-kbd-seq');
        expect(await seqs.count()).toBeGreaterThanOrEqual(2);
        const found = await seqs.evaluateAll((list) => list.map((seq) => {
            const keys = [...seq.querySelectorAll<HTMLElement>('.pdx-kbd')];
            const sizes = keys.map((key) => {
                // The same key, alone beside the sequence.
                const alone = key.cloneNode(true) as HTMLElement;
                seq.parentElement!.appendChild(alone);
                const pair = [getComputedStyle(key).fontSize, getComputedStyle(alone).fontSize];
                alone.remove();
                return pair;
            });
            // What stands between two keys: some text drawn there.
            const between = keys.slice(1).map((key) => {
                let text = '';
                for (let n = key.previousSibling; n && n !== keys[keys.indexOf(key) - 1]; n = n.previousSibling) text = (n.textContent ?? '') + text;
                return text.trim();
            });
            return { text: seq.textContent!.replace(/\s+/g, ' ').trim(), sizes, between };
        }));
        for (const seq of found) {
            for (const [inSeq, alone] of seq.sizes) expect(inSeq, `${seq.text}: key font size in the sequence`).toBe(alone);
            for (const sep of seq.between) expect(sep, `${seq.text}: a separator between two keys`).not.toBe('');
        }
    });
});

test.describe('/design/nav breadcrumb', () => {
    // #1934: the CSS breadcrumb is documented with plain <a> crumbs, which no rule of the design system
    // drew, so they took the host page's link colour (the site's gold), and its separator was glued to
    // the crumb before it ("Home/ Projects/"). A crumb takes the breadcrumb's link colour, the one
    // .pdx-breadcrumb-link has, and the separator has the same room on both sides.
    test('a crumb takes the breadcrumb link colour, and the separator is spaced on both sides', async ({ page }) => {
        await page.goto('/design/nav', { waitUntil: 'networkidle' });
        const trail = page.locator('nav.pdx-breadcrumb').first();
        const seen = await trail.evaluate((nav) => {
            // The colour the design system gives a breadcrumb link, read from its own class.
            const probe = document.createElement('a');
            probe.className = 'pdx-breadcrumb-link';
            probe.href = '#';
            nav.parentElement!.appendChild(probe);
            const expected = getComputedStyle(probe).color;
            probe.remove();
            const crumbs = [...nav.querySelectorAll<HTMLAnchorElement>(':scope > a')];
            const seps = [...nav.children].slice(0, -1).map((c) => {
                const s = getComputedStyle(c, '::after');
                return { left: parseFloat(s.marginLeft), right: parseFloat(s.marginRight) };
            });
            return { expected, colours: crumbs.map((a) => `${a.textContent}: ${getComputedStyle(a).color}`), seps };
        });
        expect(seen.colours.length).toBeGreaterThanOrEqual(2);
        for (const c of seen.colours) expect(c).toBe(`${c.split(':')[0]}: ${seen.expected}`);
        for (const sep of seen.seps) {
            expect(sep.left, 'room before the separator').toBeGreaterThan(0);
            expect(sep.left, 'the same room on both sides').toBe(sep.right);
        }
    });
});

test.describe('/components/pdx-link', () => {
    // #1934: <pdx-link> puts its content in an <a> it creates and sets itself `display: contents`, so a
    // `.pdx-link` class on it drew nothing: the <a> took the page's link colour, which beats the colour
    // it would inherit. With the class, the <a> is drawn as the design system's text link.
    test('a pdx-link with the .pdx-link class is drawn as the text link', async ({ page }) => {
        await page.goto('/components/pdx-link', { waitUntil: 'networkidle' });
        const link = page.locator('[data-test="styled-link"] > a');
        await expect(link).toHaveCount(1);
        const seen = await link.evaluate((a) => {
            const probe = document.createElement('a');
            probe.className = 'pdx-link';
            probe.href = '#';
            a.closest('[data-test="styled-link-row"]')!.appendChild(probe);
            const p = getComputedStyle(probe);
            const expected = { color: p.color, line: p.textDecorationLine };
            probe.remove();
            const s = getComputedStyle(a);
            return { expected, got: { color: s.color, line: s.textDecorationLine } };
        });
        expect(seen.got).toEqual(seen.expected);
    });
});

test.describe('/design/menu', () => {
    // #1924: the checked items drew no mark and collapsed to 1rem, the label spilling out of them.
    // A checkable item shows one tick when checked and none when not, as wide as its menu, its label
    // inside it and in line with the other items' labels. What a person sees is counted: the text and
    // every ::before and ::after in the item, whichever element draws the tick.
    test('a checkable item shows its tick, is as wide as the menu, and its label lines up', async ({ page }) => {
        await page.goto('/design/menu', { waitUntil: 'networkidle' });
        const menus = page.locator('.pdx-menu').filter({ has: page.locator('[role="menuitemcheckbox"], [role="menuitemradio"]') });
        expect(await menus.count()).toBeGreaterThanOrEqual(2);
        const found = await menus.evaluateAll((list) => list.map((menu) => {
            const ticks = (el: Element) => {
                let seen = 0;
                for (const node of [el, ...el.querySelectorAll('*')]) {
                    for (const pseudo of ['::before', '::after']) {
                        const content = getComputedStyle(node, pseudo).content;
                        if (content !== 'none' && content.includes('✓')) seen++;
                    }
                }
                return seen + ((el.textContent ?? '').split('✓').length - 1);
            };
            const box = menu.getBoundingClientRect();
            const style = getComputedStyle(menu);
            const inner = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
                - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
            const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"], [role="menuitemradio"]')];
            return items.map((item) => {
                // Where the label's first letter is drawn: the item's last text node.
                const texts = [...item.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
                const range = document.createRange();
                range.selectNodeContents(texts[texts.length - 1] ?? item);
                return {
                    label: item.textContent!.trim(),
                    checked: item.getAttribute('aria-checked') === 'true',
                    ticks: ticks(item),
                    fullWidth: Math.abs(item.getBoundingClientRect().width - inner) <= 1,
                    overflow: item.scrollWidth - item.clientWidth,
                    labelX: Math.round(range.getBoundingClientRect().left),
                };
            });
        }));
        for (const items of found) {
            for (const item of items) {
                expect(item.ticks, `${item.label}: ticks drawn`).toBe(item.checked ? 1 : 0);
                expect(item.fullWidth, `${item.label}: as wide as its menu`).toBe(true);
                expect(item.overflow, `${item.label}: label overflow (px)`).toBeLessThanOrEqual(0);
            }
            expect(new Set(items.map((i) => i.labelX)).size, `labels in one column: ${items.map((i) => `${i.label} ${i.labelX}`).join(', ')}`).toBe(1);
        }
    });
});
