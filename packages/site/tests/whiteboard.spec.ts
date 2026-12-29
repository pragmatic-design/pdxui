import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page) {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-whiteboard');
    await page.locator('[data-board-placeholder], app-demo-infra-drag-whiteboard').first().scrollIntoViewIfNeeded();
    const svg = demo.locator('svg[aria-label="Planning board"]');
    await expect(svg).toBeVisible();
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const text = demo.getByRole('textbox', { name: 'Item text' });
    const centre = async () => svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await centre();
    return { demo, svg, button, text, centre };
}

test('image size is checked before decoding and leaves the board intact', async ({ page }) => {
    const { demo, button } = await open(page);
    const file = page.waitForEvent('filechooser');
    await button('Image').click();
    await (await file).setFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
    await expect(demo.locator('output')).toContainText('up to 2 MiB');
    await expect(button('Undo')).toBeDisabled();
});

test('whiteboard edits a local note, keeps separate histories and restores the downloaded copy', async ({ page }) => {
    const { svg, button, text } = await open(page);
    await button('+ Note').click();
    await expect(text).toBeFocused();
    await text.fill('Check keyboard checkout');
    await text.press('Enter');
    const note = button('Check keyboard checkout');
    await expect(note).toBeFocused();
    await note.press('F2');
    await text.fill('Dismiss this');
    await text.press('Escape');
    await expect(note).toBeFocused();
    const saved = page.waitForEvent('download');
    await button('Download').click();
    const download = await saved;
    await button('Design workshop').click();
    await expect(svg.locator('[data-link]')).toHaveCount(3);
    await expect(button('Undo')).toBeDisabled();
    await button('Retrospective').click();
    await expect(note).toBeVisible();
    await button('Undo').click();
    await expect(note).toHaveCount(0);
    const file = page.waitForEvent('filechooser');
    await button('Open copy').click();
    await (await file).setFiles(await download.path());
    await expect(note).toBeVisible();
    await expect(button('Undo')).toBeDisabled();
});

test('draw a single stroke, cancel a second one and navigate the overview', async ({ page }) => {
    const { demo, svg, button, centre } = await open(page);
    const marks = svg.locator('polyline');
    await demo.locator('pdx-switch').first().click();
    await centre();
    const b = (await svg.boundingBox())!;
    for (const cancel of [false, true]) {
        await page.mouse.move(b.x + 54, b.y + 110);
        await page.mouse.down();
        await page.mouse.move(b.x + 205, b.y + 135, { steps: 10 });
        await expect(marks).toHaveCount(cancel ? 2 : 1);
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(marks).toHaveCount(1);
    }
    await button('Undo').click();
    await expect(marks).toHaveCount(0);
    await expect(button('Undo')).toBeDisabled();
    const overview = demo.locator('svg[aria-label="Board overview"]');
    const start = await svg.getAttribute('viewBox');
    await overview.press('ArrowRight');
    await expect.poll(() => svg.getAttribute('viewBox')).not.toBe(start);
    await overview.press('Home');
    await expect.poll(() => svg.getAttribute('viewBox')).toBe(start);
});

test('compact board opens a readable section and keeps the map inside its frame', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { svg, demo, button } = await open(page);
    const scale = () => svg.evaluate(el => (el as SVGSVGElement).getScreenCTM()!.a);
    expect(await scale() * 16).toBeGreaterThanOrEqual(14);
    const map = (await demo.locator('svg[aria-label="Board overview"]').boundingBox())!;
    const b = (await svg.boundingBox())!;
    expect(map.y).toBeGreaterThanOrEqual(b.y + b.height);
    expect(map.y + map.height).toBeLessThanOrEqual((await button('Zoom in').boundingBox())!.y);
    const visible = async (label: string) => {
        const node = (await button(label).boundingBox())!;
        expect(node.x).toBeGreaterThanOrEqual(b.x);
        expect(node.x + node.width).toBeLessThanOrEqual(b.x + b.width);
    };
    await visible('Keep doing');
    await button('Next section').click();
    await visible('Try next');
    await visible('Test checkout on a small phone');
    await button('Fit').click();
    expect(await scale()).toBeLessThan(0.65);
    await button('Next section').click();
    await visible('Keep doing');
});

test('widening restores the overview only if the compact framing is still automatic', async ({ page }) => {
    const phone = { width: 390, height: 844 };
    const wide = { width: 1366, height: 1050 };
    await page.setViewportSize(phone);
    const { svg, button } = await open(page);
    const frame = () => svg.getAttribute('viewBox');
    const onFirst = async () => {
        const area = (await svg.boundingBox())!;
        return (await button('Try next').boundingBox())!.x > area.x + area.width;
    };
    await expect.poll(onFirst).toBe(true);
    await page.setViewportSize(wide);
    await expect.poll(async () => {
        const area = (await svg.boundingBox())!;
        const next = (await button('Try next').boundingBox())!;
        return next.x + next.width <= area.x + area.width;
    }).toBe(true);
    await page.setViewportSize(phone);
    await expect.poll(onFirst).toBe(true);
    await button('Zoom in').click();
    const zoomed = await frame();
    await page.setViewportSize(wide);
    await svg.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await frame()).toBe(zoomed);
});

for (const dir of ['ltr', 'rtl']) {
    test('workshop connectors follow a section at zoom before release in ' + dir, async ({ page }) => {
        const { demo, svg, button, centre } = await open(page);
        await demo.evaluate((el, d) => el.setAttribute('dir', d), dir);
        await button('Design workshop').click();
        await button('Zoom out').click();
        await centre();
        const section = button('Order routing');
        const title = (await section.locator('text').boundingBox())!;
        const x = title.x + title.width / 2, y = title.y + title.height / 2;
        const paths = () => svg.locator('[data-link]').evaluateAll(lines => lines.map(l => l.getAttribute('d')));
        const initial = await paths();
        const initialTop = (await section.boundingBox())!.y;
        for (const cancel of [true, false]) {
            await page.mouse.move(x, y);
            await page.mouse.down();
            for (const dy of [32, -24, 20]) {
                await page.mouse.move(x + dy, y + dy, { steps: 4 });
                await expect.poll(async () => Math.sign((await section.boundingBox())!.y - initialTop)).toBe(Math.sign(dy));
                const errors = await svg.evaluate(root => {
                    const nodes = ['cart', 'stock', 'ship', 'wait'];
                    const paths = root.querySelectorAll<SVGPathElement>('[data-link]');
                    return [[0, 1], [1, 2], [1, 3]].flatMap((pair, i) => pair.map((index, end) => {
                        const path = paths[i];
                        const p = path.getPointAtLength(end ? path.getTotalLength() : 0).matrixTransform(path.getScreenCTM()!);
                        const selector = '[data-ports="' + nodes[index] + '"] [data-port="' + (end ? 'in' : 'out') + '"]';
                        const port = root.querySelector(selector)!.getBoundingClientRect();
                        return Math.hypot(p.x - port.left - port.width / 2, p.y - port.top - port.height / 2);
                    }));
                });
                expect(Math.max(...errors)).toBeLessThan(0.1);
                await expect.poll(async () => (await paths()).every((p, i) => p !== initial[i])).toBe(true);
            }
            if (cancel) await page.keyboard.press('Escape');
            await page.mouse.up();
            if (!cancel) await button('Undo').click();
            await expect.poll(paths).toEqual(initial);
            await expect(button('Undo')).toBeDisabled();
        }
    });
}
