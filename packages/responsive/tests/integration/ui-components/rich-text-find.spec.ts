// pdx-rich-text's find and replace (#1864), measured in Chromium: the shortcuts reach the page and are
// taken from the browser only inside the editor, the matches are drawn as CSS highlights, the current
// one is scrolled into the visible part of a scrolled editor below the panel, and the highlights read
// in every theme and scheme. happy-dom has no highlights, no layout and no focus model; the search,
// the replace and the history are rich-text-find-replace.test.ts.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';
import { THEMES } from '../../manifests/_themes';

const RT = '#f pdx-rich-text';
const CONTENT = `${RT} [data-part="input"]`;
const FIELD = `${RT} .pdx-rt-find [name="find"]`;
const COUNT = `${RT} .pdx-rt-find [role="status"]`;

async function mount(page: Page, attrs: string, html: string): Promise<void> {
    const markup = `<pdx-rich-text ${attrs} output="html" aria-label="Body"></pdx-rich-text>`;
    await loadMarkup(page, markup);
    await page.evaluate(([m, value]) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '560px';
        f.innerHTML = m;
        f.firstElementChild!.setAttribute('value', value);
        document.body.appendChild(f);
    }, [markup, html]);
    await expect(page.locator(`${CONTENT} p`).first()).toBeVisible();
}

/** Put the caret at the start of the text, with the focus in it. */
async function caretAtStart(page: Page): Promise<void> {
    await page.locator(CONTENT).evaluate((content) => {
        (content as HTMLElement).focus();
        const range = document.createRange();
        range.setStart(content.querySelector('p')!.firstChild!, 0);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(range);
    });
    // The model takes the selection on selectionchange, which the browser queues.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** The two highlights: how many ranges each holds, and the text of the current one. */
const highlights = (page: Page) => page.evaluate(() => {
    const all = CSS.highlights.get('pdx-rt-find');
    const current = CSS.highlights.get('pdx-rt-find-current');
    return {
        all: all?.size ?? 0,
        current: current ? [...current].map((r) => r.toString()).join('|') : '',
    };
});

/** Whether the next keydown reaching the document was cancelled by the page. */
const watchKey = (page: Page) => page.evaluate(() => {
    const w = window as unknown as { __cancelled?: boolean[] };
    w.__cancelled = [];
    // The letter's keydown only: the modifier's own keydown comes first and nobody cancels it.
    document.addEventListener('keydown', (e) => { if (e.key.length === 1) w.__cancelled!.push(e.defaultPrevented); });
});
const cancelled = (page: Page) => page.evaluate(() => (window as unknown as { __cancelled: boolean[] }).__cancelled);

// A theme named: the page then loads every theme, which the contrast test switches between.
test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=rich-text-find&theme=neutral'); });

test('Ctrl+F opens the panel in the frame; Enter and Shift+Enter move; Escape gives the text its focus back', async ({ page }) => {
    await mount(page, 'toolbar="bold find"', '<p>alpha beta alpha</p><p>gamma <strong>al</strong>pha</p>');
    await caretAtStart(page);
    await watchKey(page);
    await page.keyboard.press('Control+f');
    await expect(page.locator(FIELD)).toBeFocused();
    expect(await cancelled(page), 'the page takes Ctrl+F from the browser').toEqual([true]);
    // Inside the editor's frame, at its top.
    const inFrame = await page.locator(RT).evaluate((el) => {
        const frame = el.querySelector('[data-part="field"]')!;
        return frame.firstElementChild === el.querySelector('.pdx-rt-find');
    });
    expect(inFrame).toBe(true);

    await page.keyboard.type('alpha');
    await expect(page.locator(COUNT)).toHaveText('1 of 3');
    expect(await highlights(page)).toEqual({ all: 3, current: 'alpha' });
    await page.keyboard.press('Enter');
    await expect(page.locator(COUNT)).toHaveText('2 of 3');
    await page.keyboard.press('Enter');
    await expect(page.locator(COUNT), 'a match across a bold and a plain run').toHaveText('3 of 3');
    // One range over the bold «al» and the plain «pha».
    expect(await highlights(page)).toEqual({ all: 3, current: 'alpha' });
    await page.keyboard.press('Shift+Enter');
    await expect(page.locator(COUNT)).toHaveText('2 of 3');

    await page.keyboard.press('Escape');
    await expect(page.locator(CONTENT)).toBeFocused();
    await expect(page.locator(`${RT} .pdx-rt-find`)).toHaveCount(0);
    expect(await highlights(page)).toEqual({ all: 0, current: '' });
});

test('Ctrl+F outside the editor stays the browser\'s', async ({ page }) => {
    await mount(page, 'toolbar="bold find"', '<p>alpha</p>');
    await page.evaluate(() => {
        const input = document.createElement('input');
        input.id = 'outside';
        document.body.appendChild(input);
        input.focus();
    });
    await watchKey(page);
    await page.keyboard.press('Control+f');
    expect(await cancelled(page)).toEqual([false]);
    await expect(page.locator(`${RT} .pdx-rt-find`)).toHaveCount(0);
});

test('Ctrl+H opens replace and the page takes it; Ctrl+Shift+H is still the highlight', async ({ page }) => {
    await mount(page, 'toolbar="bold find"', '<p>alpha beta alpha</p>');
    await caretAtStart(page);
    await watchKey(page);
    await page.keyboard.press('Control+h');
    await expect(page.locator(FIELD)).toBeFocused();
    expect(await cancelled(page)).toEqual([true]);
    await expect(page.locator(`${RT} .pdx-rt-find [name="replace"]`)).toBeVisible();
    await page.keyboard.type('alpha');
    await page.locator(`${RT} .pdx-rt-find [name="replace"]`).fill('omega');
    await page.locator(`${RT} .pdx-rt-find [data-action="replaceAll"]`).click();
    await expect(page.locator(`${CONTENT} p`)).toHaveText('omega beta omega');
    await expect(page.locator(COUNT)).toHaveText('No results');
    // Replace all is disabled now, with nothing left: the focus stays in the panel, in its row.
    await expect(page.locator(`${RT} .pdx-rt-find [name="replace"]`)).toBeFocused();

    // Close, select «beta», and Ctrl+Shift+H highlights it.
    await page.keyboard.press('Escape');
    await page.locator(CONTENT).evaluate((content) => {
        const text = content.querySelector('p')!.firstChild!;
        const range = document.createRange();
        range.setStart(text, 6);
        range.setEnd(text, 10);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(range);
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.keyboard.press('Control+Shift+h');
    await expect(page.locator(`${CONTENT} mark`)).toHaveText('beta');
    await expect(page.locator(`${RT} .pdx-rt-find`)).toHaveCount(0);
});

test('the current match is scrolled into the visible part of a scrolled editor, below the panel', async ({ page }) => {
    const paragraphs = Array.from({ length: 30 }, (_, i) => `<p>Line ${i + 1} of the text.</p>`).join('');
    await mount(page, 'toolbar="find" max-height="180px"', `${paragraphs}<p>The needle is here.</p>`);
    await caretAtStart(page);
    await page.keyboard.press('Control+f');
    await expect(page.locator(FIELD)).toBeFocused();
    await page.keyboard.type('needle');
    await expect(page.locator(COUNT)).toHaveText('1 of 1');
    const where = await page.locator(RT).evaluate((el) => {
        const frame = el.querySelector('[data-part="field"]')!.getBoundingClientRect();
        const panel = el.querySelector('.pdx-rt-find')!.getBoundingClientRect();
        const match = [...CSS.highlights.get('pdx-rt-find-current')!][0] as Range;
        const r = match.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, panelBottom: panel.bottom, panelTop: panel.top, frameTop: frame.top, frameBottom: frame.bottom };
    });
    expect(where.panelTop, 'the panel stays at the top of the scrolled frame').toBeCloseTo(where.frameTop, 0);
    expect(where.top).toBeGreaterThanOrEqual(where.panelBottom);
    expect(where.bottom).toBeLessThanOrEqual(where.frameBottom);
});

test('the highlighted text reads on both highlights in every theme and scheme', async ({ page }) => {
    await mount(page, 'toolbar="find"', '<p>alpha beta alpha</p>');
    await caretAtStart(page);
    await page.keyboard.press('Control+f');
    await expect(page.locator(FIELD)).toBeFocused();
    await page.keyboard.type('alpha');
    await expect(page.locator(COUNT)).toHaveText('1 of 2');
    const failures: string[] = [];
    for (const theme of THEMES) {
        for (const scheme of ['light', 'dark']) {
            const ratios = await page.locator(`${CONTENT} p`).evaluate((p, [t, s]) => {
                document.documentElement.setAttribute('pdx-theme', t);
                document.documentElement.setAttribute('pdx-scheme', s);
                const cv = document.createElement('canvas');
                cv.width = cv.height = 1;
                const ctx = cv.getContext('2d', { willReadFrequently: true })!;
                const rgba = (css: string) => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = '#000';
                    ctx.fillStyle = css;
                    ctx.fillRect(0, 0, 1, 1);
                    const d = ctx.getImageData(0, 0, 1, 1).data;
                    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
                };
                const over = (top: number[], bottom: number[]) => [0, 1, 2].map((i) => top[3] * top[i] + (1 - top[3]) * bottom[i]).concat(1);
                // The ground under the highlight: the backgrounds from the paragraph up to the first opaque one.
                let ground = [1, 1, 1, 1];
                const layers: number[][] = [];
                for (let n: Element | null = p; n; n = n.parentElement) {
                    const c = rgba(getComputedStyle(n).backgroundColor);
                    if (c[3] > 0) layers.push(c);
                    if (c[3] >= 1) break;
                }
                if (s === 'dark' && !layers.some((l) => l[3] >= 1)) ground = [18 / 255, 18 / 255, 18 / 255, 1];
                for (const l of layers.reverse()) ground = over(l, ground);
                const lum = (c: number[]) => {
                    const lin = c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
                    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
                };
                const ratio = (name: string) => {
                    const cs = getComputedStyle(p, `::highlight(${name})`);
                    const bg = over(rgba(cs.backgroundColor), ground);
                    const fg = over(rgba(cs.color), bg);
                    const [a, b] = [lum(fg), lum(bg)];
                    return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), bg: cs.backgroundColor, fg: cs.color };
                };
                // The current match stands out whatever the two tints are: it is underlined.
                const underlined = getComputedStyle(p, '::highlight(pdx-rt-find-current)').textDecorationLine === 'underline';
                return { ratios: [ratio('pdx-rt-find'), ratio('pdx-rt-find-current')], underlined };
            }, [theme, scheme]);
            if (!ratios.underlined) failures.push(`${theme} ${scheme}: the current match is not underlined`);
            for (const r of ratios.ratios) {
                // The highlight's own colour was read, not the paragraph's transparent background.
                if (/rgba\(0, 0, 0, 0\)|transparent/.test(r.bg)) failures.push(`${theme} ${scheme}: no highlight colour read`);
                if (!(r.ratio >= 4.5)) failures.push(`${theme} ${scheme}: ${r.ratio.toFixed(2)} (${r.fg} on ${r.bg})`);
            }
        }
    }
    expect(failures).toEqual([]);
});
