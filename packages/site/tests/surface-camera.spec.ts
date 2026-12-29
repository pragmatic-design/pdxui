import { test, expect, hydrated } from './fixture';

for (const name of ['whiteboard', 'diagram', 'workflow', 'workflow-editor', 'knowledge-graph', 'diagram-edit']) {
    test(name + ' zooms about the pointer only with Control or Command', async ({ page }) => {
        await page.goto('/components/pdx-' + (name === 'diagram-edit' ? 'diagram' : name), { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const section = name === 'diagram-edit' ? name : name + '-basic';
        const svg = page.locator('app-demo-comp-' + section).locator(
            name === 'whiteboard' ? '[data-part="canvas"] svg' : 'svg:has([data-node])').first();
        await expect(svg).toBeVisible();
        await svg.scrollIntoViewIfNeeded();
        const result = await svg.evaluate(el => {
            const surface = el as SVGSVGElement;
            const rect = surface.getBoundingClientRect();
            const p = new DOMPoint(Math.round(rect.left + rect.width * 0.63), Math.round(rect.top + rect.height * 0.4));
            const start = surface.getScreenCTM()!;
            const anchor = p.matrixTransform(start.inverse());
            function wheel(deltaY: number, keys: WheelEventInit = {}) {
                return !el.dispatchEvent(new WheelEvent('wheel', {
                    deltaY, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true, ...keys,
                }));
            }
            const plain = wheel(100);
            const ctrl = wheel(-100, { ctrlKey: true });
            const after = surface.getScreenCTM()!;
            const at = anchor.matrixTransform(after);
            const meta = wheel(100, { metaKey: true });
            return { plain, ctrl, meta, factor: after.a / start.a, drift: Math.hypot(at.x - p.x, at.y - p.y),
                restored: surface.getScreenCTM()!.a / start.a };
        });
        expect(result).toMatchObject({ plain: false, ctrl: true, meta: true });
        expect(result.factor).toBeGreaterThan(1);
        expect(result.drift).toBeLessThan(1);
        expect(result.restored).toBeCloseTo(1, 4);
    });
}

test('directory zooms into the pointed card and leaves plain scrolling alone', async ({ page }) => {
    await page.goto('/components/pdx-org-chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-org-chart-large');
    await demo.getByRole('button', { name: 'Load 10,000 people' }).click();
    const port = demo.getByRole('tree');
    await port.scrollIntoViewIfNeeded();
    const root = port.locator('[data-person="0"]');
    await expect(root).toBeInViewport();
    const anchor = () => root.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return { x: rect.x + rect.width * 0.82, width: rect.width, y: rect.y + rect.height / 2 };
    });
    const start = await anchor();
    const wheel = (ctrlKey: boolean) => root.evaluate((el, { x, y, ctrlKey }) =>
        !el.dispatchEvent(new WheelEvent('wheel', {
            deltaY: -100, clientX: x, clientY: y, ctrlKey, bubbles: true, cancelable: true,
        })), { ...start, ctrlKey });
    expect(await wheel(false)).toBe(false);
    expect(await wheel(true)).toBe(true);
    await expect.poll(async () => (await anchor()).width).toBeGreaterThan(start.width);
    await expect.poll(async () => Math.abs((await anchor()).x - start.x)).toBeLessThan(2);
    await expect(root).toHaveAttribute('aria-selected', 'true');
});

test('3D supports wheel zoom even over a caption and orbit with the hand engaged', async ({ page }) => {
    await page.goto('/components/pdx-knowledge-graph-3d', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator('app-demo-comp-knowledge-graph-3d-basic');
    await host.locator('[data-command=scene]').click();
    const plane = host.locator('canvas');
    await plane.scrollIntoViewIfNeeded();
    const label = host.locator('[data-note=answer]');
    await expect(label).toBeVisible();
    const matrix = () => plane.evaluate(el => {
        const gl = (el as HTMLCanvasElement).getContext('webgl2')!;
        const program = gl.getParameter(gl.CURRENT_PROGRAM);
        const m = gl.getUniform(program, gl.getUniformLocation(program, 'matrix')!) as Float32Array;
        return Array.from(m);
    });
    const initial = await matrix();
    const wheel = (metaKey: boolean) => label.evaluate((el, metaKey) => {
        const box = el.getBoundingClientRect();
        return !el.dispatchEvent(new WheelEvent('wheel', { clientX: box.x, clientY: box.y,
            deltaY: -100, metaKey, bubbles: true, cancelable: true }));
    }, metaKey);
    expect(await wheel(false)).toBe(false);
    expect(await wheel(true)).toBe(true);
    await expect.poll(matrix).not.toEqual(initial);
    const zoomed = await matrix();
    await host.locator('[data-command=pan]').click();
    const box = (await plane.boundingBox())!;
    await page.mouse.move(box.x + 32, box.y + 32);
    await page.keyboard.down('Alt');
    await page.mouse.down();
    await page.mouse.move(box.x + 111, box.y + 92, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up('Alt');
    // The depth row is invariant under pan and zoom. Both yaw and pitch must change.
    for (const index of [3, 7]) {
        await expect.poll(async () => (await matrix())[index]).not.toBeCloseTo(zoomed[index], 3);
    }
    await expect(host.locator('[data-command=pan]')).toHaveAttribute('aria-pressed', 'true');
    const rotated = await matrix();
    const toggle = host.getByRole('switch', { name: 'Distinguish sources in 3D' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(label).toHaveAttribute('aria-pressed', 'true');
    expect(await matrix()).toEqual(rotated);
});

test('3D draws per-note colours, sizes and shapes in the same scene', async ({ page }) => {
    await page.goto('/components/pdx-knowledge-graph-3d', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator('app-demo-comp-knowledge-graph-3d-basic pdx-knowledge-graph-3d');
    await host.locator('[data-command=scene]').click();
    await host.locator('canvas').scrollIntoViewIfNeeded();
    await expect(host.locator('[data-note=answer]')).toBeVisible();
    const counts = await host.evaluate(async el => {
        const viewer = el as HTMLElement & { nodes: { id: string; appearance3d?: object }[] };
        const gl = el.querySelector('canvas')!.getContext('webgl2')!;
        const draw = gl.drawArraysInstanced;
        const measure = (shape: string, radius: number) => new Promise<number>(resolve => {
            gl.drawArraysInstanced = function (...args) {
                draw.apply(gl, args);
                if (!gl.isEnabled(gl.DEPTH_TEST)) return;
                gl.drawArraysInstanced = draw;
                const bytes = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
                gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
                let red = 0;
                for (let i = 0; i < bytes.length; i += 4) {
                    if (bytes[i] > 100 && bytes[i + 1] < 30 && bytes[i + 2] < 30) red++;
                }
                resolve(red);
            };
            viewer.nodes = viewer.nodes.map(n => n.id === 'answer'
                ? { ...n, appearance3d: { color: '#ff0000', shape, radius } } : n);
        });
        return [await measure('diamond', 9), await measure('diamond', 15), await measure('square', 15),
            await measure('point', 15), await measure('glow', 15)];
    });
    // Exclude a stray line (30 px across the largest node). Filled area should
    // grow by (15/9)² then double for the square. Allow for edge blends.
    expect(counts[0]).toBeGreaterThan(35);
    expect(counts[1]).toBeGreaterThan(counts[0] * 2);
    expect(counts[2]).toBeGreaterThan(counts[1] * 1.4);
    expect(counts[4]).toBeGreaterThan(counts[3]);
    const glow = page.getByRole('switch', { name: 'Glowing memory points' });
    await glow.click();
    await expect(glow).toBeChecked();
    await expect.poll(() => host.evaluate(el =>
        (el as HTMLElement & { nodes: { appearance3d?: { shape?: string } }[] }).nodes
            .every(n => n.appearance3d?.shape === 'glow'))).toBe(true);
    await expect(host.locator('[data-note=answer]')).toHaveAttribute('aria-pressed', 'true');
});
