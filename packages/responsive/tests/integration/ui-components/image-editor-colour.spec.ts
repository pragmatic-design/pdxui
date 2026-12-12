// pdx-image-editor's colour tools (#1857), measured in Chromium: happy-dom has no 2D context. The
// source is the 100 × 50 PNG of image-editor.spec.ts, four pure colours in its quadrants. What an
// export should be is computed here with the pure functions of #1852, on the source's own pixels read
// from the page, so the renderer is checked against the arithmetic that unit tests already hold.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';
import { adjustMatrix, applyColour, gammaTable, multiplyMatrix } from '../../../../ui/src/image-editor/image-editor-pixels';
import { imageFilterPresets } from '../../../../ui/src/image-editor/image-editor-filters';

const ED = '#f pdx-image-editor';

async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '760px';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await settle(page);
}

const settle = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Give the editor the quadrant PNG, wait until it is read, and return the source's RGBA pixels. */
function load(page: Page): Promise<number[]> {
    return page.evaluate(async (s) => {
        const c = document.createElement('canvas');
        c.width = 100; c.height = 50;
        const g = c.getContext('2d')!;
        for (const [fill, x, y] of [['#ff0000', 0, 0], ['#00ff00', 50, 0], ['#0000ff', 0, 25], ['#ffff00', 50, 25]] as const) {
            g.fillStyle = fill; g.fillRect(x, y, 50, 25);
        }
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
        const el = document.querySelector(s) as HTMLElement & { src: Blob };
        const loaded = new Promise((r) => el.addEventListener('pdx-load', r, { once: true }));
        el.src = blob;
        await loaded;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return [...g.getImageData(0, 0, 100, 50).data];
    }, ED);
}

/** The editor's export, decoded back to RGBA pixels. */
function exported(page: Page): Promise<number[]> {
    return page.locator(ED).evaluate(async (el) => {
        const blob = await (el as unknown as { toBlob(): Promise<Blob> }).toBlob();
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext('2d')!;
        g.drawImage(bmp, 0, 0);
        return [...g.getImageData(0, 0, bmp.width, bmp.height).data];
    });
}

const setEdits = (page: Page, patch: Record<string, unknown>) => page.locator(ED).evaluate((el, p) => {
    const host = el as unknown as { edits: Record<string, unknown> };
    host.edits = { ...host.edits, ...p };
}, patch);
const edits = (page: Page) => page.locator(ED).evaluate((el) => (el as unknown as { edits: { adjust: Record<string, number>; filter: string | null } }).edits);

/** Count the events of `name` on the editor from now on. */
async function count(page: Page, name: string): Promise<() => Promise<number>> {
    const key = `__count_${name.replace(/-/g, '_')}`;
    await page.locator(ED).evaluate((el, [n, k]) => {
        const w = window as unknown as Record<string, number>;
        w[k] = 0;
        el.addEventListener(n, () => { w[k]++; });
    }, [name, key] as const);
    return () => page.evaluate((k) => (window as unknown as Record<string, number>)[k], key);
}

/** Every channel of `a` within `tolerance` of `b`'s, alpha included. */
function close(a: number[], b: number[], tolerance = 1): boolean {
    return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
}

/** `source` through `matrix` and the gamma table, as the renderer's colour pass should give it. */
function coloured(source: number[], matrix: readonly number[], gamma = 0): number[] {
    const data = new Uint8ClampedArray(source);
    applyColour(data, matrix, gammaTable(gamma));
    return [...data];
}

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=image-editor'); });

test('saturation -100 exports a grey image', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setEdits(page, { adjust: { saturation: -100 } });
    const out = await exported(page);
    for (let i = 0; i < out.length; i += 4) {
        expect(Math.abs(out[i] - out[i + 1])).toBeLessThanOrEqual(1);
        expect(Math.abs(out[i + 1] - out[i + 2])).toBeLessThanOrEqual(1);
    }
});

test('a preset applied then undone exports the original pixels', async ({ page }) => {
    await mount(page, '<pdx-image-editor tool="filter"></pdx-image-editor>');
    const source = await load(page);
    await page.locator(`${ED} [data-part="filterOption"][data-filter="sepia"]`).click();
    expect((await edits(page)).filter).toBe('sepia');
    expect(close(await exported(page), source)).toBe(false);
    await page.locator(`${ED} [data-part="undoButton"]`).click();
    expect((await edits(page)).filter).toBe(null);
    expect(await exported(page)).toEqual(source);
});

test('the mono preset with brightness +50 exports what the composed matrix computes', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    const source = await load(page);
    await setEdits(page, { filter: 'mono', adjust: { brightness: 50 } });
    const mono = imageFilterPresets.find((p) => p.id === 'mono')!.matrix;
    const expected = coloured(source, multiplyMatrix(adjustMatrix({ brightness: 50 }), mono));
    expect(close(await exported(page), expected)).toBe(true);
});

test('dragging a slider fires one edits-change and records one entry', async ({ page }) => {
    await mount(page, '<pdx-image-editor tool="adjust"></pdx-image-editor>');
    await load(page);
    const changes = await count(page, 'edits-change');
    const track = (await page.locator(`${ED} [data-part="adjustSlider"][data-adjust="brightness"] [data-part="track"]`).boundingBox())!;
    const y = track.y + track.height / 2;
    await page.mouse.move(track.x + track.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(track.x + track.width * 0.7, y, { steps: 6 });
    await page.mouse.move(track.x + track.width * 0.9, y, { steps: 6 });
    await page.mouse.up();
    await settle(page);
    expect(await changes()).toBe(1);
    expect((await edits(page)).adjust.brightness).toBeGreaterThan(50);
    await page.locator(ED).evaluate((el) => (el as unknown as { undo(): void }).undo());
    expect((await edits(page)).adjust.brightness ?? 0).toBe(0);
});

test('an arrow key on a slider is one entry', async ({ page }) => {
    await mount(page, '<pdx-image-editor tool="adjust"></pdx-image-editor>');
    await load(page);
    const changes = await count(page, 'edits-change');
    await page.locator(`${ED} [data-part="adjustSlider"][data-adjust="contrast"] [data-part="thumb"]`).focus();
    await page.keyboard.press('ArrowRight');
    await settle(page);
    expect(await changes()).toBe(1);
    expect((await edits(page)).adjust.contrast).toBe(1);
});

test('sharpen 0 and blur 0 run no convolution', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    const source = await load(page);
    await setEdits(page, { adjust: { saturation: -50, sharpen: 0, blur: 0 } });
    const withZeros = await exported(page);
    expect(close(withZeros, coloured(source, adjustMatrix({ saturation: -50 })))).toBe(true);
    // The control: a blur that is not 0 does change the pixels, so the equality above can fail.
    await setEdits(page, { adjust: { saturation: -50, blur: 50 } });
    expect(close(await exported(page), withZeros)).toBe(false);
});
