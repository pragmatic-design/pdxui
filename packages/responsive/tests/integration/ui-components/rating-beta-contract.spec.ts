// pdx-rating on the beta contract (#286): `disabled`, `readonly` and `focused` are custom states on
// the host, its frame and its stars are parts, a form submits and resets it, and the A-rules hold in a
// browser. Its frame is a `slider`, which may not carry aria-required (axe's aria-allowed-attr): the
// label's marker says the field is required; it takes aria-invalid and the error as its description.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

/** Put `html` in a fresh <div id="f"> and wait for its components to render. */
async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** axe's violations inside #f, with the axe runner's tags. */
async function axe(page: Page): Promise<string[]> {
    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .include('#f')
        .disableRules(['color-contrast'])
        .analyze();
    return results.violations.map((v) => `${v.id} (${v.nodes.length})`);
}

const statesOf = (page: Page, sel: string, names: string[]) =>
    page.locator(`#f ${sel}`).first().evaluate((h, ns) => ns.filter((n) => h.matches(`:state(${n})`)), names);

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=rating-beta-contract'); });

test('disabled and readonly are custom states on the host, and the frame carries no state class', async ({ page }) => {
    await mount(page, '<pdx-rating data-k="dis" label="Score" disabled></pdx-rating><pdx-rating data-k="ro" label="Score" readonly></pdx-rating><pdx-rating data-k="off" label="Score"></pdx-rating>');
    expect(await statesOf(page, '[data-k="dis"]', ['disabled', 'readonly'])).toEqual(['disabled']);
    expect(await statesOf(page, '[data-k="ro"]', ['disabled', 'readonly'])).toEqual(['readonly']);
    expect(await statesOf(page, '[data-k="off"]', ['disabled', 'readonly'])).toEqual([]);
    const classes = await page.locator('#f [data-part="root"]').evaluateAll((els) => els.flatMap((e) => [...e.classList]));
    expect(classes.filter((c) => /disabled|readonly|focused/.test(c))).toEqual([]);
});

test('focused is a custom state while the slider has focus', async ({ page }) => {
    await mount(page, '<pdx-rating label="Score"></pdx-rating>');
    await page.getByRole('slider', { name: 'Score' }).focus();
    await expect.poll(() => statesOf(page, 'pdx-rating', ['focused'])).toEqual(['focused']);
    await page.getByRole('slider', { name: 'Score' }).blur();
    await expect.poll(() => statesOf(page, 'pdx-rating', ['focused'])).toEqual([]);
});

test('its frame is the root part and each star a star part', async ({ page }) => {
    await mount(page, '<pdx-rating label="Score" count="4" value="2"></pdx-rating>');
    await expect(page.locator('#f [data-part="root"]')).toHaveAttribute('role', 'slider');
    expect(await page.locator('#f [data-part="star"]').count()).toBe(4);
});

// #1552: `icon` names a pdx-icon glyph drawn in place of the star. The set's glyphs are outlines, so the
// stylesheet fills them: a full icon is solid in the value's colour, an empty one in the empty colour.
test('a custom icon: 2.5 at precision 0.5 fills the first two hearts and half of the third', async ({ page }) => {
    await mount(page, '<pdx-rating label="Love" icon="heart" precision="0.5" value="2.5"></pdx-rating>');
    const stars = page.locator('#f [data-part="star"]');
    await expect(stars.nth(2).locator('.pdx-rating-fill svg')).toBeAttached();
    const third = await stars.nth(2).evaluate((s) => {
        const bg = s.querySelector('.pdx-rating-bg svg')!.getBoundingClientRect();
        const fill = s.querySelector('.pdx-rating-fill') as HTMLElement;
        const box = fill.getBoundingClientRect();
        // Match: inset(0px 50% 0px 0px). Groups: [1]=the right inset, in percent
        const right = Number(/inset\(\S+ ([\d.]+)%/.exec(getComputedStyle(fill).clipPath)?.[1]);
        return { glyph: bg.width, fillLeft: box.left, glyphLeft: bg.left, shown: box.width * (1 - right / 100) };
    });
    expect(third.glyph).toBeGreaterThan(10);
    expect(Math.abs(third.fillLeft - third.glyphLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(third.shown - third.glyph / 2)).toBeLessThanOrEqual(1);
    // Painted, not outlined: a full heart's glyph is filled in its colour, an empty one in the empty colour.
    const paint = (i: number) => stars.nth(i).locator('svg').first().evaluate((svg) => {
        const s = getComputedStyle(svg);
        return { fill: s.fill, color: s.color };
    });
    const full = await paint(0), empty = await paint(4);
    expect(full.fill).toBe(full.color);
    expect(empty.fill).toBe(empty.color);
    expect(full.fill).not.toBe(empty.fill);
});

test('the design CSS draws the states: disabled dimmed, readonly with no pointer cursor', async ({ page }) => {
    await mount(page, '<pdx-rating data-k="dis" label="A" disabled></pdx-rating><pdx-rating data-k="ro" label="B" readonly></pdx-rating><pdx-rating data-k="on" label="C"></pdx-rating>');
    const style = (k: string) => page.locator(`#f [data-k="${k}"] [data-part="root"]`).evaluate((e) => {
        const s = getComputedStyle(e);
        return { opacity: Number(s.opacity), cursor: s.cursor };
    });
    expect((await style('dis')).opacity).toBeLessThan(1);
    expect((await style('ro')).cursor).toBe('default');
    expect((await style('on')).opacity).toBe(1);
});

// #1508: `colors` follows the value, as Element Plus's does: the colour of the current value fills every
// selected star. It followed each star's position: with "2:red,3:orange,5:green" the stars were red,
// red, orange, green, green whatever the value, the empty ones included.
test('threshold colours follow the value: every full star takes the value\'s colour, an empty one none', async ({ page }) => {
    const RED = 'rgb(255, 0, 0)', ORANGE = 'rgb(255, 165, 0)', GREEN = 'rgb(0, 128, 0)';
    await mount(page, [2, 3, 5].map((v) =>
        `<pdx-rating data-k="v${v}" label="Score" colors="2:red,3:orange,5:green" value="${v}"></pdx-rating>`).join(''));
    const stars = (k: string) => page.locator(`#f [data-k="${k}"] [data-part="star"]`).evaluateAll((els) =>
        els.map((e) => ({ full: e.classList.contains('pdx-rating-star-full'), color: getComputedStyle(e).color })));
    const v2 = await stars('v2');
    expect(v2.filter((s) => s.full).map((s) => s.color)).toEqual([RED, RED]);
    expect(v2.filter((s) => !s.full).map((s) => s.color).filter((c) => c === RED || c === GREEN || c === ORANGE)).toEqual([]);
    expect((await stars('v3')).filter((s) => s.full).map((s) => s.color)).toEqual([ORANGE, ORANGE, ORANGE]);
    expect((await stars('v5')).map((s) => s.color)).toEqual([GREEN, GREEN, GREEN, GREEN, GREEN]);
});

// #1508: an empty star tells how many there are and how far the value is from the top, a graphical
// object WCAG 1.4.11 holds to 3:1. It measured 1.27:1 in neutral (the decorative border colour).
// Each theme is loaded by its own navigation (`&theme=` loads every theme on the gotchas page), and the
// primary colours are counted, so the loop cannot measure one theme thirteen times.
test('an empty star stands 3:1 against the page in every theme and scheme', async ({ page }) => {
    const THEMES = ['neutral', 'material', 'fluent', 'cupertino', 'metro', 'corporate', 'playful', 'editorial',
        'cyberpunk', 'glass', 'neumorphic', 'pragmatic', 'pragmatic-gold'];
    const weak: string[] = [];
    const primaries = new Set<string>();
    for (const theme of THEMES) {
        await openPage(page, `/gotchas.html?case=rating-beta-contract&theme=${theme}`);
        await mount(page, '<pdx-rating label="Score" value="0"></pdx-rating>');
        primaries.add(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pdx-color-primary').trim()));
        for (const scheme of ['light', 'dark']) {
            const ratio = await page.evaluate((s) => {
                document.documentElement.setAttribute('pdx-scheme', s);
                const star = document.querySelector('#f [data-part="star"]')!;
                const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
                const lum = (...layers: string[]) => {
                    g.clearRect(0, 0, 1, 1);
                    for (const c of layers) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }
                    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
                    const lin = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
                    return 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
                };
                const ground = [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor];
                const a = lum(...ground, getComputedStyle(star).color), b = lum(...ground);
                return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            }, scheme);
            if (ratio < 3) weak.push(`${theme}/${scheme}: ${ratio.toFixed(2)}`);
        }
    }
    expect(primaries.size, `the themes gave one primary: ${[...primaries].join(' | ')}`).toBeGreaterThan(8);
    expect(weak).toEqual([]);
});

test('a form submits its value under its name, and resets it', async ({ page }) => {
    await mount(page, '<form><pdx-rating name="score" label="Score" value="3"></pdx-rating></form>');
    const entries = () => page.evaluate(() => [...new FormData(document.querySelector('#f form') as HTMLFormElement).entries()].map(([k, v]) => `${k}=${v}`));
    await expect.poll(entries).toEqual(['score=3']);
    await page.getByRole('slider', { name: 'Score' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(entries).toEqual(['score=4']);
    await page.evaluate(() => (document.querySelector('#f form') as HTMLFormElement).reset());
    await expect.poll(entries).toEqual(['score=3']);
});

test('A1 — in a required pdx-form-field the slider is named by the label, and axe allows it', async ({ page }) => {
    await mount(page, '<pdx-form-field label="Score" required><pdx-rating></pdx-rating></pdx-form-field>');
    const slider = page.locator('#f pdx-rating [data-part="root"]');
    await expect(slider).toHaveAccessibleName(/^Score/);
    await expect(slider).not.toHaveAttribute('aria-required', /.*/);
    expect(await axe(page)).toEqual([]);
});

test('A2 — in a pdx-form-field in error the slider is aria-invalid and described by the message', async ({ page }) => {
    await mount(page, '<pdx-form-field label="Score" error="Rate it" show-error><pdx-rating></pdx-rating></pdx-form-field>');
    const slider = page.locator('#f pdx-rating [data-part="root"]');
    await expect(slider).toHaveAttribute('aria-invalid', 'true');
    await expect(slider).toHaveAccessibleDescription('Rate it');
    expect(await axe(page)).toEqual([]);
});
