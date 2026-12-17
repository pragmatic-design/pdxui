// pdx-image-editor (#1713), measured in Chromium: happy-dom has no 2D context, so every pixel is read
// here. The source is a 100 × 50 PNG made in the page, four pure colours in its quadrants (red, green /
// blue, yellow), so an export can be checked pixel by pixel. The export is decoded back in the page.
import { test, expect, type Locator, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const ED = '#f pdx-image-editor';

/** Put `html` in a fresh <div id="f"> of `width` px and wait for its components to render. */
async function mount(page: Page, html: string, width = 760): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate(([markup, w]) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = `${w}px`;
        f.innerHTML = markup as string;
        document.body.appendChild(f);
    }, [html, width] as const);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Give the editor(s) matching `sel` the quadrant PNG, and resolve with what pdx-load said. */
function load(page: Page, sel = ED): Promise<{ width: number; height: number; type: string }> {
    return page.evaluate(async (s) => {
        const c = document.createElement('canvas');
        c.width = 100; c.height = 50;
        const g = c.getContext('2d')!;
        for (const [fill, x, y] of [['#ff0000', 0, 0], ['#00ff00', 50, 0], ['#0000ff', 0, 25], ['#ffff00', 50, 25]] as const) {
            g.fillStyle = fill; g.fillRect(x, y, 50, 25);
        }
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
        const editors = [...document.querySelectorAll(s)] as (HTMLElement & { src: Blob })[];
        const loads = editors.map((el) => new Promise<{ width: number; height: number; type: string }>((r) =>
            el.addEventListener('pdx-load', (e) => r((e as CustomEvent).detail), { once: true })));
        for (const el of editors) el.src = blob;
        const [first] = await Promise.all(loads);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return first;
    }, sel);
}

interface Exported { width: number; height: number; type: string; pixels: number[] }

/** The editor's export, decoded: its size, its type and its RGBA pixels. */
function exported(page: Page, sel = ED, options: Record<string, unknown> = {}): Promise<Exported> {
    return page.evaluate(async ([s, o]) => {
        const el = document.querySelector(s as string) as HTMLElement & { toBlob(o: unknown): Promise<Blob> };
        const blob = await el.toBlob(o);
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext('2d')!;
        g.drawImage(bmp, 0, 0);
        return { width: bmp.width, height: bmp.height, type: blob.type, pixels: [...g.getImageData(0, 0, bmp.width, bmp.height).data] };
    }, [sel, options] as const);
}

const pixel = (e: Exported, x: number, y: number) => e.pixels.slice((y * e.width + x) * 4, (y * e.width + x) * 4 + 3);
const size = (e: Exported) => `${e.width}×${e.height}`;

const setProp = (page: Page, name: string, value: unknown, sel = ED) =>
    page.locator(sel).evaluate((el, [n, v]) => { (el as unknown as Record<string, unknown>)[n as string] = v; }, [name, value] as const);
const edits = (page: Page, sel = ED) => page.locator(sel).evaluate((el) => (el as unknown as { edits: unknown }).edits);
const settle = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** The rect of `target` once two frames go by without moving it. */
async function steadyBox(page: Page, target: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
    let last = await target.boundingBox();
    await expect.poll(async () => {
        await settle(page);
        const now = await target.boundingBox();
        const same = JSON.stringify(now) === JSON.stringify(last);
        last = now;
        return same;
    }).toBe(true);
    return last!;
}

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

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=image-editor'); });

test('loads the source and reports it', async ({ page }) => {
    await mount(page, '<pdx-image-editor label="Photo"></pdx-image-editor>');
    expect(await load(page)).toEqual({ width: 100, height: 50, type: 'image/png' });
    await expect(page.getByRole('img', { name: 'Photo' })).toBeVisible();
});

test('a 1:1 crop exports 50×50', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'crop');
    await page.locator(`${ED} [data-part="aspectButton"]`, { hasText: '1:1' }).click();
    await page.locator(`${ED} [data-part="cropDone"]`).click();
    const out = await exported(page);
    expect(size(out)).toBe('50×50');
    // The centre square: its left half red over blue, its right half green over yellow.
    expect(pixel(out, 0, 0)).toEqual([255, 0, 0]);
    expect(pixel(out, 49, 49)).toEqual([255, 255, 0]);
});

test('rotating by 90° exports 50×100, and undo exports 100×50 again', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'rotate');
    await page.locator(`${ED} [data-part="rotateRightButton"]`).click();
    const turned = await exported(page);
    expect(size(turned)).toBe('50×100');
    // Turned clockwise, the bottom-left quadrant (blue) comes to the top left.
    expect(pixel(turned, 0, 0)).toEqual([0, 0, 255]);
    await page.locator(`${ED} [data-part="canvas"]`).focus();
    await page.keyboard.press('Control+z');
    expect(size(await exported(page))).toBe('100×50');
});

test('a rotated image saved through the memory provider is read back rotated', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    // The quadrant PNG, put in a memory provider at /images/photo.png and opened from there.
    const loaded = await page.locator(ED).evaluate(async (el) => {
        const c = document.createElement('canvas');
        c.width = 100; c.height = 50;
        const g = c.getContext('2d')!;
        for (const [fill, x, y] of [['#ff0000', 0, 0], ['#00ff00', 50, 0], ['#0000ff', 0, 25], ['#ffff00', 50, 25]] as const) {
            g.fillStyle = fill; g.fillRect(x, y, 50, 25);
        }
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
        const make = (window as unknown as { __gotcha: { memoryFileProvider(e: unknown[]): Promise<unknown> } }).__gotcha.memoryFileProvider;
        const provider = await make([{ path: '/images/photo.png', content: blob, mime: 'image/png' }]);
        (window as unknown as { __files: unknown }).__files = provider;
        const load = new Promise<{ width: number; height: number }>((r) => el.addEventListener('pdx-load', (e) => r((e as CustomEvent).detail), { once: true }));
        Object.assign(el, { provider, path: '/images/photo.png' });
        return load;
    });
    expect(loaded).toMatchObject({ width: 100, height: 50 });
    await setProp(page, 'tool', 'rotate');
    await page.locator(`${ED} [data-part="rotateRightButton"]`).click();
    const back = await page.locator(ED).evaluate(async (el) => {
        const saved = new Promise<{ entry: { path: string } }>((r) => el.addEventListener('pdx-save', (e) => r((e as CustomEvent).detail), { once: true }));
        await (el as unknown as { save(): Promise<void> }).save();
        const { entry } = await saved;
        const files = (window as unknown as { __files: { download(p: string): Promise<Blob> } }).__files;
        const bmp = await createImageBitmap(await files.download('/images/photo.png'));
        return { path: entry.path, width: bmp.width, height: bmp.height };
    });
    expect(back).toEqual({ path: '/images/photo.png', width: 50, height: 100 });
    // The file written holds the turn: it is the source now, and the edits start again empty, so the
    // turn is not applied a second time.
    expect(await edits(page)).toMatchObject({ rotation: 0 });
    // The written file is decoded again first: the export answers once it is.
    await expect.poll(async () => size(await exported(page))).toBe('50×100');
});

test('a horizontal flip swaps the columns', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'flip');
    await page.locator(`${ED} [data-part="flipHorizontalButton"]`).click();
    const out = await exported(page);
    // The export's (0, 0) is the source's (99, 0): green.
    expect(pixel(out, 0, 0)).toEqual([0, 255, 0]);
    expect(pixel(out, 99, 49)).toEqual([0, 0, 255]);
});

test('max-width 40 exports 40×20, and type image/jpeg exports image/jpeg', async ({ page }) => {
    await mount(page, '<pdx-image-editor max-width="40" type="image/jpeg"></pdx-image-editor>');
    await load(page);
    const out = await exported(page);
    expect(size(out)).toBe('40×20');
    expect(out.type).toBe('image/jpeg');
});

test('the crop box cannot leave the displayed image', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'crop');
    const crop = page.locator(`${ED} [data-part="crop"]`);
    await expect(crop).toBeVisible();
    // With no crop the box is the whole image: its rect is the displayed image's, once the stage has
    // its size. The tool's panel takes its place under the stage as the tool opens, and the stage is
    // measured by a ResizeObserver, which answers in a frame of its own: a box read before it was
    // 17.5 px lower than the image the editor then drew, and the drag was held to the image (#1967).
    const image = await steadyBox(page, crop);
    const handle = (await page.locator(`${ED} .pdx-transform-handle[data-handle="se"]`).boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + 600, handle.y + 600, { steps: 8 });
    // While the pointer is still down, the box is held by the bounds, not put back at the end.
    const during = (await crop.boundingBox())!;
    expect(during.x + during.width).toBeLessThanOrEqual(image.x + image.width + 1);
    expect(during.y + during.height).toBeLessThanOrEqual(image.y + image.height + 1);
    await page.mouse.up();
    const after = (await crop.boundingBox())!;
    expect(after.x + after.width).toBeLessThanOrEqual(image.x + image.width + 1);
    expect(after.y + after.height).toBeLessThanOrEqual(image.y + image.height + 1);
    // Dragged in, then far out again: the box stops at the image's edge, not past it.
    const nw = (await page.locator(`${ED} .pdx-transform-handle[data-handle="nw"]`).boundingBox())!;
    await page.mouse.move(nw.x + nw.width / 2, nw.y + nw.height / 2);
    await page.mouse.down();
    await page.mouse.move(nw.x + 60, nw.y + 30, { steps: 4 });
    await page.mouse.move(nw.x - 600, nw.y - 600, { steps: 8 });
    await page.mouse.up();
    const out = (await crop.boundingBox())!;
    expect(out.x).toBeGreaterThanOrEqual(image.x - 1);
    expect(out.y).toBeGreaterThanOrEqual(image.y - 1);
});

test('a crop drag fires edits-change once', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'crop');
    await expect(page.locator(`${ED} [data-part="crop"]`)).toBeVisible();
    const changes = await count(page, 'edits-change');
    const nw = (await page.locator(`${ED} .pdx-transform-handle[data-handle="nw"]`).boundingBox())!;
    await page.mouse.move(nw.x + nw.width / 2, nw.y + nw.height / 2);
    await page.mouse.down();
    await page.mouse.move(nw.x + 80, nw.y + 40, { steps: 12 });
    await page.mouse.up();
    await settle(page);
    expect(await changes()).toBe(1);
    const crop = (await edits(page) as { crop: { x: number; width: number } | null }).crop;
    expect(crop?.x).toBeGreaterThan(0);
    expect(crop!.x + crop!.width).toBe(100);
});

test('edits reopen an edit', async ({ page }) => {
    await mount(page, '<pdx-image-editor id="a"></pdx-image-editor><pdx-image-editor id="b"></pdx-image-editor>');
    await load(page, '#f pdx-image-editor');
    const a = '#f #a';
    await setProp(page, 'tool', 'crop', a);
    await page.locator(`${a} [data-part="aspectButton"]`, { hasText: '4:3' }).click();
    await setProp(page, 'tool', 'rotate', a);
    await page.locator(`${a} [data-part="rotateLeftButton"]`).click();
    await setProp(page, 'tool', 'flip', a);
    await page.locator(`${a} [data-part="flipVerticalButton"]`).click();
    const saved = await page.locator(a).evaluate((el) => JSON.stringify((el as unknown as { edits: unknown }).edits));
    await page.locator('#f #b').evaluate((el, json) => { (el as unknown as { edits: unknown }).edits = JSON.parse(json); }, saved);
    await settle(page);
    const fromA = await exported(page, a);
    const fromB = await exported(page, '#f #b');
    expect(size(fromB)).toBe(size(fromA));
    expect(fromB.pixels).toEqual(fromA.pixels);
});

test('an edits with version 2 is refused with pdx-error, and the edits stay', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    await load(page);
    await setProp(page, 'tool', 'flip');
    await page.locator(`${ED} [data-part="flipHorizontalButton"]`).click();
    const before = await edits(page);
    const errors = await page.locator(ED).evaluate((el) => new Promise<string>((r) => {
        el.addEventListener('pdx-error', (e) => r(((e as CustomEvent).detail.error as Error).name), { once: true });
        (el as unknown as { edits: unknown }).edits = { ...(el as unknown as { edits: object }).edits, version: 2 };
    }));
    expect(errors).toBe('RangeError');
    await settle(page);
    expect(await edits(page)).toEqual(before);
});

test.describe('with a touch screen', () => {
    test.use({ hasTouch: true });

    test('a pinch zooms and leaves the crop box where it was', async ({ page }) => {
        await mount(page, '<pdx-image-editor></pdx-image-editor>');
        await load(page);
        await setProp(page, 'tool', 'crop');
        await expect(page.locator(`${ED} [data-part="crop"]`)).toBeVisible();
        const changes = await count(page, 'edits-change');
        const before = await edits(page);
        const percent = async () => parseInt((await page.locator(`${ED} [data-part="zoomValue"]`).textContent())!, 10);
        const fitted = await percent();
        const box = (await page.locator(`${ED} [data-part="stage"]`).boundingBox())!;
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        const cdp = await page.context().newCDPSession(page);
        // Two fingers on the crop box, drawn apart: the box's own drag is cancelled by the second one.
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 20, y: cy, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 20, y: cy, id: 1 }, { x: cx + 20, y: cy, id: 2 }] });
        for (let i = 1; i <= 8; i++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 20 - i * 10, y: cy, id: 1 }, { x: cx + 20 + i * 10, y: cy, id: 2 }] });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await settle(page);
        // The fingers ended 4× as far apart as they began.
        expect(await percent()).toBeGreaterThan(fitted * 2);
        expect(await changes()).toBe(0);
        expect(await edits(page)).toEqual(before);
    });
});

test('at 390 px the toolbar is below the image and the panel is docked at the bottom, and at 1024 px it is not', async ({ page }) => {
    const rects = async () => page.locator(ED).evaluate((el) => {
        const r = (sel: string) => (el.querySelector(sel) as HTMLElement).getBoundingClientRect();
        const host = el.getBoundingClientRect();
        return { host: host.bottom, stage: r('[data-part="stage"]'), toolbar: r('[data-part="toolbar"]'), panel: r('[data-part="panel"]') };
    });
    await page.setViewportSize({ width: 390, height: 800 });
    await mount(page, '<pdx-image-editor tool="rotate" style="block-size: 560px"></pdx-image-editor>', 390);
    await load(page);
    let m = await rects();
    expect(m.toolbar.top).toBeGreaterThanOrEqual(m.stage.bottom);
    expect(m.panel.top).toBeGreaterThanOrEqual(m.toolbar.bottom);
    expect(Math.abs(m.panel.bottom - m.host)).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 1100, height: 800 });
    await mount(page, '<pdx-image-editor tool="rotate" style="block-size: 560px"></pdx-image-editor>', 1024);
    await load(page);
    m = await rects();
    expect(m.toolbar.bottom).toBeLessThanOrEqual(m.stage.top);
});

test('a JPEG with EXIF orientation 6 loads upright', async ({ page }) => {
    await mount(page, '<pdx-image-editor></pdx-image-editor>');
    // A 2 × 1 JPEG, written by the canvas, with an EXIF block saying "turn it 90° clockwise to show it"
    // (orientation 6) put after its start marker: a phone photo taken in portrait.
    const loaded = await page.locator(ED).evaluate(async (el) => {
        const c = document.createElement('canvas');
        c.width = 2; c.height = 1;
        const jpeg = new Uint8Array(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg'))).arrayBuffer());
        const exif = [
            0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
            0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
            0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00,
            0x00, 0x00, 0x00, 0x00,
        ];
        const read = (bytes: Uint8Array<ArrayBuffer>) => {
            const done = new Promise<{ width: number; height: number }>((r) => el.addEventListener('pdx-load', (e) => r((e as CustomEvent).detail), { once: true }));
            (el as unknown as { src: Blob }).src = new Blob([bytes], { type: 'image/jpeg' });
            return done;
        };
        // The same JPEG without the block first: what the EXIF changes is then the block's doing.
        const plain = await read(jpeg);
        const turned = await read(new Uint8Array([...jpeg.slice(0, 2), ...exif, ...jpeg.slice(2)]));
        return { plain, turned };
    });
    expect(loaded.plain).toMatchObject({ width: 2, height: 1 });
    expect(loaded.turned).toMatchObject({ width: 1, height: 2 });
});
