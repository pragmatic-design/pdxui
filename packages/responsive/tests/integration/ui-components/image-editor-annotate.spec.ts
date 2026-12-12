// pdx-image-editor's annotations (#1858), measured in Chromium: happy-dom has no 2D context. The source
// is the 100 × 50 PNG of image-editor.spec.ts, four pure colours in its quadrants (red, green / blue,
// yellow). Each colour an annotation is drawn in differs from the quadrant it lies on, so a pixel that
// takes the annotation's colour can only come from it.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';
import type { ImageAnnotation, ImageEdits, ImageLineAnnotation, ImageShapeAnnotation, ImageTextAnnotation } from '../../../../ui/src/image-editor/image-editor-edits';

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

const pixel = (e: Exported, x: number, y: number) => e.pixels.slice((y * e.width + x) * 4, (y * e.width + x) * 4 + 3);
const sourcePixel = (source: number[], x: number, y: number) => source.slice((y * 100 + x) * 4, (y * 100 + x) * 4 + 3);
/** Every channel within 8 of `rgb`. */
const near = (got: number[], rgb: number[]) => got.every((v, i) => Math.abs(v - rgb[i]) <= 8);


const setEdits = (page: Page, patch: Record<string, unknown>) => page.locator(ED).evaluate((el, p) => {
    const host = el as unknown as { edits: Record<string, unknown> };
    host.edits = { ...host.edits, ...p };
}, patch);
const edits = (page: Page) => page.locator(ED).evaluate((el) => (el as unknown as { edits: ImageEdits }).edits);
const setTool = (page: Page, tool: string) => page.locator(ED).evaluate((el, t) => { (el as unknown as { tool: string }).tool = t; }, tool);
const item = (page: Page, id: string) => page.locator(`${ED} [data-part="annotation"][data-id="${id}"]`);

const RED = [255, 0, 0];
const CYAN = [0, 255, 255];
const MAGENTA = [255, 0, 255];
const GREEN = [0, 255, 0];

const rect = (id: string, x: number, y: number, width: number, height: number, more: Partial<ImageShapeAnnotation> = {}): ImageAnnotation =>
    ({ id, kind: 'rect', x, y, width, height, rotation: 0, stroke: '#ff0000', strokeWidth: 2, fill: null, ...more });

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=image-editor'); });

test('a red rectangle exports red on its stroke and the source elsewhere', async ({ page }) => {
    await mount(page);
    const source = await load(page);
    // In the green quadrant, so its red stroke is the rectangle's own.
    await setEdits(page, { annotations: [rect('r', 60, 5, 20, 15)] });
    const out = await exported(page);
    expect(near(pixel(out, 60, 10), RED)).toBe(true);
    expect(pixel(out, 70, 10)).toEqual(sourcePixel(source, 70, 10));
    expect(pixel(out, 20, 40)).toEqual(sourcePixel(source, 20, 40));
});

test('an arrow turned by 90 degrees with the keyboard is vertical', async ({ page }) => {
    await mount(page);
    await load(page);
    await setEdits(page, { annotations: [{ id: 'a', kind: 'arrow', x1: 10, y1: 25, x2: 90, y2: 25, stroke: '#ff0000', strokeWidth: 2 }] });
    await setTool(page, 'annotate');
    await item(page, 'a').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+BracketRight');
    await settle(page);
    const [arrow] = (await edits(page)).annotations as ImageLineAnnotation[];
    expect(Math.abs(arrow.x1 - arrow.x2)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(arrow.y2 - arrow.y1)).toBeCloseTo(80, 0);
});

test('an annotation moved with the arrows and undone returns to its rect', async ({ page }) => {
    await mount(page);
    await load(page);
    const original = rect('r', 60, 5, 20, 15);
    await setEdits(page, { annotations: [original] });
    await setTool(page, 'annotate');
    await item(page, 'r').focus();
    await page.keyboard.press('ArrowRight');
    await settle(page);
    const moved = (await edits(page)).annotations[0] as ImageShapeAnnotation;
    expect(moved.x).toBeGreaterThan(60);
    await page.keyboard.press('Control+z');
    await settle(page);
    expect((await edits(page)).annotations[0]).toEqual(original);
});

test('Add pressed as the tool opens, before its chunk has loaded, still makes the annotation (#1859)', async ({ page }) => {
    await mount(page);
    await load(page);
    // In one task: the tool opened, its panel drawn, a kind and Add pressed, with no wait for the
    // tool's chunk. An action asked before it loads waits for it instead of being lost.
    await page.locator(ED).evaluate(async (el) => {
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        (el as unknown as { tool: string }).tool = 'annotate';
        await frame();
        (el.querySelector('[data-part="annotateKind"][data-kind="rect"]') as HTMLButtonElement).click();
        await frame();
        (el.querySelector('[data-part="annotateAdd"]') as HTMLButtonElement).click();
    });
    await expect.poll(async () => (await edits(page)).annotations.map((a) => a.kind)).toEqual(['rect']);
});

test('an annotation\'s item follows the view when it zooms', async ({ page }) => {
    await mount(page);
    await load(page);
    await setEdits(page, { annotations: [rect('r', 20, 10, 30, 20)] });
    await setTool(page, 'annotate');
    await expect(item(page, 'r')).toBeVisible();
    await settle(page);
    const before = (await item(page, 'r').boundingBox())!;
    await page.locator(`${ED} [data-part="zoomInButton"]`).click();
    await expect.poll(async () => Math.round((await item(page, 'r').boundingBox())!.width)).toBeGreaterThan(Math.round(before.width));
});

test('text typed from the keyboard is stored and drawn', async ({ page }) => {
    await mount(page);
    const source = await load(page);
    await setTool(page, 'annotate');
    await page.locator(`${ED} [data-part="annotateKind"][data-kind="text"]`).click();
    await page.locator(`${ED} [data-part="annotateAdd"]`).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(`${ED} [data-part="annotationText"]`)).toBeFocused();
    await page.keyboard.type('Hi');
    await page.keyboard.press('Escape');
    await settle(page);
    const [text] = (await edits(page)).annotations as ImageTextAnnotation[];
    expect(text.kind).toBe('text');
    expect(text.text).toBe('Hi');
    const out = await exported(page);
    let differs = false;
    for (let y = Math.max(0, Math.floor(text.y)); y < Math.min(50, Math.ceil(text.y + text.height)); y++) {
        for (let x = Math.max(0, Math.floor(text.x)); x < Math.min(100, Math.ceil(text.x + text.width)); x++) {
            if (!near(pixel(out, x, y), sourcePixel(source, x, y))) differs = true;
        }
    }
    expect(differs).toBe(true);
});

test('Delete removes the focused annotation and undo brings it back', async ({ page }) => {
    await mount(page);
    await load(page);
    await setEdits(page, { annotations: [rect('r', 60, 5, 20, 15)] });
    await setTool(page, 'annotate');
    await item(page, 'r').focus();
    await page.keyboard.press('Delete');
    await settle(page);
    expect((await edits(page)).annotations).toHaveLength(0);
    await page.locator(`${ED} [data-part="undoButton"]`).click();
    await settle(page);
    expect((await edits(page)).annotations.map((a) => a.id)).toEqual(['r']);
});

test('bring forward changes the drawing order', async ({ page }) => {
    await mount(page);
    await load(page);
    // Two filled rectangles on the red quadrant, overlapping over (15..25, 10..15); b is drawn last.
    await setEdits(page, { annotations: [
        rect('a', 5, 5, 20, 10, { stroke: '#00ffff', fill: '#00ffff' }),
        rect('b', 15, 10, 20, 10, { stroke: '#ff00ff', fill: '#ff00ff' }),
    ] });
    expect(near(pixel(await exported(page), 20, 12), MAGENTA)).toBe(true);
    await setTool(page, 'annotate');
    // A press on a's corner, outside b, selects a.
    await item(page, 'a').click({ position: { x: 4, y: 4 } });
    await page.locator(`${ED} [data-part="annotateForward"]`).click();
    await settle(page);
    expect((await edits(page)).annotations.map((a) => a.id)).toEqual(['b', 'a']);
    expect(near(pixel(await exported(page), 20, 12), CYAN)).toBe(true);
});

test('an image annotation exports its pixels at its rect', async ({ page }) => {
    await mount(page);
    await load(page);
    const green = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 10; c.height = 10;
        const g = c.getContext('2d')!;
        g.fillStyle = '#00ff00'; g.fillRect(0, 0, 10, 10);
        return c.toDataURL('image/png');
    });
    // On the blue quadrant.
    await setEdits(page, { annotations: [{ id: 'i', kind: 'image', x: 40, y: 20, width: 10, height: 10, rotation: 0, src: green, opacity: 1 }] });
    const out = await exported(page);
    expect(near(pixel(out, 45, 27), GREEN)).toBe(true);
    expect(near(pixel(out, 35, 27), [0, 0, 255])).toBe(true);
});

test('an annotation turns with the image', async ({ page }) => {
    await mount(page);
    await load(page);
    // In the top-left (red) quadrant, a cyan top edge along y = 5 from x 10 to 30.
    await setEdits(page, { annotations: [rect('r', 10, 5, 20, 10, { stroke: '#00ffff' })] });
    await setEdits(page, { rotation: 90 });
    const out = await exported(page);
    expect(`${out.width}×${out.height}`).toBe('50×100');
    // Turned clockwise, (x, y) of the frame is (50 - y, x) of the output: the edge is the column x = 45.
    expect(near(pixel(out, 45, 20), CYAN)).toBe(true);
    expect(near(pixel(out, 20, 5), CYAN)).toBe(false);
});
