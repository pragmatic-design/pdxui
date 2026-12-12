// pdx-image-editor's redactions (#1859), measured in Chromium: happy-dom has no 2D context. The source
// is the 100 × 50 PNG of image-editor.spec.ts, four pure colours in its quadrants (red, green / blue,
// yellow). A redaction must destroy what it covers: every check reads the exported pixels.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';
import type { ImageEdits, ImageRedaction } from '../../../../ui/src/image-editor/image-editor-edits';

const ED = '#f pdx-image-editor';

async function mount(page: Page, html = '<pdx-image-editor></pdx-image-editor>'): Promise<void> {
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

interface Exported { width: number; height: number; pixels: number[] }

function exported(page: Page): Promise<Exported> {
    return page.locator(ED).evaluate(async (el) => {
        const blob = await (el as unknown as { toBlob(): Promise<Blob> }).toBlob();
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext('2d')!;
        g.drawImage(bmp, 0, 0);
        return { width: bmp.width, height: bmp.height, pixels: [...g.getImageData(0, 0, bmp.width, bmp.height).data] };
    });
}

const rgba = (e: Exported, x: number, y: number) => e.pixels.slice((y * e.width + x) * 4, (y * e.width + x) * 4 + 4);
const sourcePixel = (source: number[], x: number, y: number) => source.slice((y * 100 + x) * 4, (y * 100 + x) * 4 + 4);
/** Every pixel of the rect [x0, x1) × [y0, y1) of `e`. */
function pixelsIn(e: Exported, x0: number, y0: number, x1: number, y1: number): number[][] {
    const out: number[][] = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out.push(rgba(e, x, y));
    return out;
}

const setEdits = (page: Page, patch: Record<string, unknown>) => page.locator(ED).evaluate((el, p) => {
    const host = el as unknown as { edits: Record<string, unknown> };
    host.edits = { ...host.edits, ...p };
}, patch);
const edits = (page: Page) => page.locator(ED).evaluate((el) => (el as unknown as { edits: ImageEdits }).edits);
const setTool = (page: Page, tool: string) => page.locator(ED).evaluate((el, t) => { (el as unknown as { tool: string }).tool = t; }, tool);

const region = (id: string, x: number, y: number, width: number, height: number, mode: ImageRedaction['mode'] = 'fill'): ImageRedaction =>
    ({ id, x, y, width, height, mode });

const BLACK = [0, 0, 0, 255];

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=image-editor'); });

test('every pixel of a fill region is the fill colour in the export', async ({ page }) => {
    await mount(page, '<pdx-image-editor redact-fill="#000"></pdx-image-editor>');
    const source = await load(page);
    await setEdits(page, { redactions: [region('r', 20, 10, 30, 20)] });
    const out = await exported(page);
    expect(pixelsIn(out, 20, 10, 50, 30).filter((p) => p.join() !== BLACK.join()).length).toBe(0);
    expect(rgba(out, 19, 15)).toEqual(sourcePixel(source, 19, 15));
    expect(rgba(out, 55, 15)).toEqual(sourcePixel(source, 55, 15));
});

test('a pixelated region has at most ceil(w / block) × ceil(h / block) colours, and the pixels around it are the source\'s', async ({ page }) => {
    await mount(page);
    const source = await load(page);
    // 40 × 30 across all four quadrants: block max(8, ceil(40 / 12)) = 8, at most 5 × 4 colours.
    await setEdits(page, { redactions: [region('p', 30, 10, 40, 30, 'pixelate')] });
    const out = await exported(page);
    const inside = pixelsIn(out, 30, 10, 70, 40);
    expect(new Set(inside.map((p) => p.join())).size).toBeLessThanOrEqual(5 * 4);
    // A block across the quadrants' border holds their average: the region is not left as it was.
    expect(inside.some((p, i) => p.join() !== sourcePixel(source, 30 + (i % 40), 10 + Math.floor(i / 40)).join())).toBe(true);
    for (const [x, y] of [[29, 20], [70, 20], [50, 9], [50, 40]]) expect(rgba(out, x, y)).toEqual(sourcePixel(source, x, y));
});

test('a region stays on its content when the image is rotated', async ({ page }) => {
    await mount(page, '<pdx-image-editor redact-fill="#ff00ff"></pdx-image-editor>');
    await load(page);
    await setEdits(page, { redactions: [region('r', 20, 10, 30, 20)], rotation: 90 });
    const out = await exported(page);
    expect(`${out.width}×${out.height}`).toBe('50×100');
    // Turned clockwise, (x, y) of the frame is (50 - y, x) of the output: x' 20..40, y' 20..50.
    const magenta = [255, 0, 255, 255].join();
    expect(pixelsIn(out, 20, 20, 40, 50).filter((p) => p.join() !== magenta).length).toBe(0);
});

test('a region survives a later crop that cuts through it', async ({ page }) => {
    await mount(page);
    await load(page);
    await setEdits(page, { redactions: [region('r', 20, 10, 30, 20)] });
    await setEdits(page, { crop: { x: 0, y: 0, width: 35, height: 50 } });
    const out = await exported(page);
    expect(`${out.width}×${out.height}`).toBe('35×50');
    expect(pixelsIn(out, 20, 10, 35, 30).filter((p) => p.join() !== BLACK.join()).length).toBe(0);
});

test('a region drawn under an annotation still hides it', async ({ page }) => {
    await mount(page);
    await load(page);
    // A cyan filled rectangle from x 10 to 60 across the region (20..50, 10..30).
    await setEdits(page, {
        annotations: [{ id: 'a', kind: 'rect', x: 10, y: 15, width: 50, height: 10, rotation: 0, stroke: '#00ffff', strokeWidth: 2, fill: '#00ffff' }],
        redactions: [region('r', 20, 10, 30, 20)],
    });
    const out = await exported(page);
    expect(pixelsIn(out, 20, 10, 50, 30).filter((p) => p.join() !== BLACK.join()).length).toBe(0);
    // The annotation is drawn where the region is not.
    expect(rgba(out, 15, 20)).toEqual([0, 255, 255, 255]);
});

test('a region\'s item follows the view when it zooms', async ({ page }) => {
    await mount(page);
    await load(page);
    await setEdits(page, { redactions: [region('r', 20, 10, 30, 20)] });
    await setTool(page, 'redact');
    const item = page.locator(`${ED} [data-part="redaction"][data-id="r"]`);
    await expect(item).toBeVisible();
    await settle(page);
    const before = (await item.boundingBox())!;
    await page.locator(`${ED} [data-part="zoomInButton"]`).click();
    await expect.poll(async () => Math.round((await item.boundingBox())!.width)).toBeGreaterThan(Math.round(before.width));
});

test('a region added from the keyboard, moved with the arrows, and undone', async ({ page }) => {
    await mount(page);
    await load(page);
    await setTool(page, 'redact');
    await page.locator(`${ED} [data-part="redactAdd"]`).focus();
    await page.keyboard.press('Enter');
    // The Add waits for the tool's chunk, which may still be loading.
    await expect.poll(async () => (await edits(page)).redactions.length).toBe(1);
    const [added] = (await edits(page)).redactions;
    expect(added.mode).toBe('fill');
    const item = page.locator(`${ED} [data-part="redaction"][data-id="${added.id}"]`);
    await expect(item).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await settle(page);
    expect((await edits(page)).redactions[0].x).toBeGreaterThan(added.x);
    await page.keyboard.press('Control+z');
    await settle(page);
    expect((await edits(page)).redactions[0]).toEqual(added);
    await page.keyboard.press('Delete');
    await settle(page);
    expect((await edits(page)).redactions).toHaveLength(0);
});
