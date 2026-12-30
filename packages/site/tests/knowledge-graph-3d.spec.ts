import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-knowledge-graph-3d-basic pdx-knowledge-graph-3d';
const source = 'app-demo-comp-knowledge-graph-3d-source pdx-knowledge-graph-3d';
const large = 'app-demo-comp-knowledge-graph-3d-large';
const pageURL = '/components/pdx-knowledge-graph-3d';

test('a caption is a drag surface for orbit and remains selectable by a single tap', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator(basic);
    await host.locator('[data-command=scene]').click();
    const label = host.locator('[data-note=pdf]');
    await label.scrollIntoViewIfNeeded();
    await label.evaluate(el => el.addEventListener('click', () => {
        el.setAttribute('data-taps', String(Number(el.getAttribute('data-taps')) + 1));
    }));
    const start = (await label.boundingBox())!;
    const anchor = host.locator('[data-note=answer]');
    const view = () => host.locator('canvas').evaluate(canvas => {
        const gl = (canvas as HTMLCanvasElement).getContext('webgl2')!;
        const program = gl.getParameter(gl.CURRENT_PROGRAM);
        const m = gl.getUniform(program, gl.getUniformLocation(program, 'matrix')!) as Float32Array;
        return [m[3], m[7]];
    });
    const before = await view();
    const x = start.x + start.width / 2, y = start.y + start.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 54, y + 34, { steps: 4 });
    await page.mouse.up();
    await expect.poll(view).not.toEqual(before);
    await expect(anchor).toHaveAttribute('aria-pressed', 'true');
    await label.click();
    await expect(label).toHaveAttribute('data-taps', '1');
    await expect(label).toHaveAttribute('aria-pressed', 'true');
    await expect(host.locator('[data-part=inspector]')).toContainText('Rail bulletin');
});

test('3D is opt-in and a lost graphics context keeps the trace accessible', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator(basic);
    const cmd = (name: string) => host.locator('[data-command="' + name + '"]');
    await expect(host.locator('[data-node=answer]')).toBeVisible();
    await expect(page.locator('pdx-knowledge-graph-3d canvas')).toHaveCount(0);
    await cmd('pin').click();
    await cmd('scene').click();
    await host.locator('[data-note=pdf]').click();
    const trail = host.locator('[data-part=route]');
    await expect(trail).toContainText('Relies on');
    await expect(trail).toContainText('Recorded in');
    await expect(host.locator('[data-part=inspector]')).toContainText('Rail bulletin');
    await host.locator('canvas').evaluate(canvas => {
        const ext = (canvas as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
        ext.loseContext();
    });
    await expect(host.locator('canvas')).toHaveCount(0);
    await expect(host.locator('[data-record=pdf]')).toHaveAttribute('aria-pressed', 'true');
    await expect(host).toContainText('3D view is unavailable');
    await expect(trail).toContainText('Recorded in');
    await cmd('scene').click();
    await expect(host.locator('[data-note=pdf]')).toHaveAttribute('aria-pressed', 'true');
    await expect(host).not.toContainText('3D view is unavailable');
    await cmd('map').click();
    await expect(host.locator('canvas')).toHaveCount(0);
    await expect(host.locator('[data-node=pdf]')).toHaveAttribute('aria-pressed', 'true');
});

test('labels keep room for the selection and other notes in both directions', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    for (const [selector, size] of [[basic, 6], [source, 7]] as const) {
        const host = page.locator(selector);
        await host.locator('[data-command=scene]').click();
        // Off-screen scenes suspend GPU work, including label placement.
        await host.locator('canvas').scrollIntoViewIfNeeded();
        await expect(host.locator('[data-note]:visible')).toHaveCount(size);
        for (const width of [1440, 375, 350]) {
            await page.setViewportSize({ width, height: 900 });
            await host.evaluate((el, dir) => el.setAttribute('dir', dir), width === 375 ? 'rtl' : 'ltr');
            await host.locator('canvas').scrollIntoViewIfNeeded();
            await expect.poll(() => host.evaluate(el => {
                const canvas = el.querySelector('canvas')!.getBoundingClientRect();
                const labels = Array.from(el.querySelectorAll('[data-note]'), item => item.getBoundingClientRect());
                const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
                return labels.filter((a, i) => a.width < 1 || a.left < canvas.left || a.right > canvas.right ||
                    a.top < canvas.top || a.bottom > canvas.bottom ||
                    (a.left < x + 14 && a.right > x - 14 && a.top < y + 14 && a.bottom > y - 14) ||
                    labels.slice(i + 1).some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
                ).length;
            })).toBe(0);
        }
    }
});

test('points and five-point stars each have their own silhouette at the same radius', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator(basic);
    await host.locator('[data-command=scene]').click();
    await host.locator('canvas').scrollIntoViewIfNeeded();
    await expect(host.locator('[data-note=past]')).toBeVisible();
    const [sphere, point, star] = await host.evaluate(async el => {
        const viewer = el as HTMLElement & { nodes: { id: string; appearance3d?: { shape: string; radius: number } }[] };
        const gl = el.querySelector('canvas')!.getContext('webgl2')!;
        const draw = gl.drawArraysInstanced;
        const area = (shape: string) => new Promise<number>(resolve => {
            gl.drawArraysInstanced = function (...args) {
                draw.apply(this, args);
                if (args[3] !== viewer.nodes.length) return;
                gl.drawArraysInstanced = draw;
                const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
                gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
                let count = 0;
                for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 120) count++;
                resolve(count);
            };
            viewer.nodes = viewer.nodes.map(node => ({ ...node, appearance3d: { shape, radius: 15 } }));
        });
        return [await area('sphere'), await area('point'), await area('star')];
    });
    expect(point).toBeGreaterThan(0);
    // At radius 15 the disc spans about 707 px². Require a silhouette
    // change of at least 100 pixels so edge antialiasing alone cannot pass.
    expect(star).toBeGreaterThan(point + 100);
    expect(sphere).toBeGreaterThan(star + 100);
});

test('similarity keeps its dashes and can have a direction in space', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator(basic);
    await host.locator('[data-command=scene]').click();
    const canvas = host.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    await expect(host.locator('[data-note=past]')).toBeVisible();
    const change = await host.evaluate(async el => {
        const viewer = el as HTMLElement & { links: { kind?: string; directed?: boolean }[] };
        const gl = el.querySelector('canvas')!.getContext('webgl2')!;
        // Read only the link layer at draw time. WebGL discards the frame after presentation.
        const draw = gl.drawArraysInstanced;
        const pixels = (directed: boolean) => new Promise<Uint8Array>(resolve => {
            gl.drawArraysInstanced = function (...args) {
                draw.apply(gl, args);
                if (args[3] !== viewer.links.length) return;
                gl.drawArraysInstanced = draw;
                const bytes = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
                gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
                resolve(bytes);
            };
            viewer.links = viewer.links.map(link => link.kind === 'similarity' ? { ...link, directed } : link);
        });
        const plain = await pixels(false);
        const arrow = await pixels(true);
        let added = 0;
        for (let i = 3; i < arrow.length; i += 4) if (arrow[i] > plain[i] + 100) added++;
        return added;
    });
    expect(change).toBeGreaterThan(5);
});

test('without WebGL the viewer can still search and inspect backlinks', async ({ page }) => {
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
            value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
                return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args]);
            },
        });
    });
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator(source);
    await host.locator('[data-command=scene]').click();
    await expect(host.locator('[data-record]')).toHaveCount(7);
    await host.locator('input').fill('glass');
    await host.locator('[data-result=glass]').click();
    await expect(host.locator('[data-part=inspector]')).toContainText('Daylight study');
    await expect(host.locator('canvas')).toHaveCount(0);
});

test('a search can move between bounded neighbourhoods of 10,000 notes', async ({ page }) => {
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(large);
    await demo.getByRole('button', { name: 'Load 10,000 notes in 3D' }).click();
    const status = demo.locator('[data-part=status]');
    await expect(demo.locator('[data-note]')).toHaveCount(1);
    await expect(status).toContainText('160');
    await expect(status).toContainText('322');
    await demo.locator('input').fill('Memory 5432');
    await demo.locator('[data-result="5432"]').click();
    await expect(demo.locator('[data-note]')).toHaveText('Memory 5432');
    await demo.locator('[data-command=list]').click();
    await expect(demo.locator('canvas')).toHaveCount(0);
    await expect(demo.locator('[data-record]')).toHaveCount(160);
    await expect(demo.locator('[data-record="5432"]')).toHaveAttribute('aria-pressed', 'true');
});

test('camera moves never upload the graph again and incoming links preserve the camera', async ({ page }) => {
    await page.addInitScript(() => {
        const proto = WebGL2RenderingContext.prototype;
        const draw = proto.drawArraysInstanced, upload = proto.bufferSubData;
        const counters = { draws: 0, uploads: 0 };
        Object.assign(window, { spaceCounts: counters });
        proto.drawArraysInstanced = function (...args) { counters.draws++; return draw.apply(this, args); };
        Object.defineProperty(proto, 'bufferSubData', { value(this: WebGL2RenderingContext, ...args: unknown[]) {
            counters.uploads++;
            return Reflect.apply(upload, this, args);
        } });
    });
    await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-knowledge-graph-3d-source');
    const host = page.locator(source);
    await host.locator('[data-command=scene]').click();
    const canvas = host.locator('canvas');
    const counts = () => page.evaluate(() => (window as Window & typeof globalThis & {
        spaceCounts: { draws: number; uploads: number };
    }).spaceCounts);
    const position = () => host.locator('[data-note=books]').evaluate(el => (el as HTMLElement).style.transform);
    await canvas.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(host.locator('[data-note=books]')).toBeVisible();
    const initial = await position();
    const baseline = await counts();
    expect(baseline.draws).toBeGreaterThanOrEqual(2);
    expect(baseline.uploads).toBeGreaterThanOrEqual(2);
    await canvas.press('ArrowRight');
    await expect.poll(position).not.toEqual(initial);
    await canvas.press('Home');
    await expect.poll(position).toEqual(initial);
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + 25, box.y + 55);
    await page.mouse.down();
    await page.mouse.move(box.x + 105, box.y + 80, { steps: 4 });
    await expect.poll(position).not.toEqual(initial);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(position).toEqual(initial);
    await host.locator('[data-command=pan]').click();
    // Revealing the toolbar can scroll the document. Pan on the canvas at its new position.
    await canvas.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const panBox = (await canvas.boundingBox())!;
    await page.mouse.move(panBox.x + 25, panBox.y + 55);
    await page.mouse.down();
    await page.mouse.move(panBox.x + 55, panBox.y + 95, { steps: 3 });
    await page.mouse.up();
    await expect.poll(position).not.toEqual(initial);
    const moved = await position();
    expect((await counts()).uploads).toBe(baseline.uploads);
    await demo.getByRole('button', { name: 'Add reference' }).click();
    await expect(host.locator('[data-part=inspector]')).toContainText('References');
    await canvas.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await counts()).uploads).toBeGreaterThan(baseline.uploads);
    expect(await position()).toEqual(moved);
    const settled = await counts();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    expect(await counts()).toEqual(settled);
    await demo.getByRole('button', { name: 'Studio only' }).click();
    await canvas.scrollIntoViewIfNeeded();
    await expect(host.locator('[data-note]')).toHaveCount(4);
    await demo.getByRole('button', { name: 'All groups' }).click();
    await demo.getByRole('button', { name: 'This week' }).click();
    await canvas.scrollIntoViewIfNeeded();
    await expect(host.locator('[data-note]')).toHaveCount(5);
});

test.describe('mobile scene', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 900 }, contextOptions: { reducedMotion: 'reduce' } });

    test('a two-finger gesture moves the projection, cancels and leaves the selection intact in RTL', async ({ page }) => {
        await page.goto(pageURL, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const host = page.locator(basic);
        await host.evaluate(el => el.setAttribute('dir', 'rtl'));
        await host.locator('[data-command=scene]').tap();
        const canvas = host.locator('canvas');
        await canvas.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const point = host.locator('[data-note=pdf]');
        await expect(point).toBeVisible();
        const read = () => point.evaluate(el => (el as HTMLElement).style.transform);
        const first = await read();
        const rect = (await canvas.boundingBox())!;
        const contact = (span: number, dy: number) => [-1, 1].map((sign, id) => ({
            x: rect.x + rect.width / 2 + sign * span, y: rect.y + 65 + dy, id,
        }));
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contact(48, 0) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contact(60, 10) });
        await expect.poll(read).not.toBe(first);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(read).toBe(first);
        await expect(host.locator('[data-note=answer]')).toHaveAttribute('aria-pressed', 'true');
        const label = (await point.boundingBox())!;
        const finger = (dx: number) => [{ x: label.x + label.width / 2 + dx, y: label.y + label.height / 2, id: 0 }];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(0) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(36) });
        await expect.poll(read).not.toBe(first);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(read).toBe(first);
        await cdp.detach();
        await point.tap();
        await expect(host.locator('[data-note=pdf]')).toHaveAttribute('aria-pressed', 'true');
    });
});
