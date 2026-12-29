import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-knowledge-graph-basic pdx-knowledge-graph';
const source = 'app-demo-comp-knowledge-graph-source pdx-knowledge-graph';
const large = 'app-demo-comp-knowledge-graph-large';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-knowledge-graph', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator(basic + ' [data-node="answer"]')).toBeVisible();
});

test('labels stay above the camera controls and remain legible on a phone in either direction', async ({ page }) => {
    for (const width of [1500, 390, 350, 800]) {
        await page.setViewportSize({ width, height: 900 });
        for (const selector of [source, basic]) {
            const host = page.locator(selector);
            await host.evaluate((el, direction) => el.setAttribute('dir', direction), width === 390 ? 'rtl' : 'ltr');
            await expect.poll(() => host.evaluate(el => {
                const controls = el.querySelector('.pdx-kg-camera')!.getBoundingClientRect();
                const stage = el.querySelector('.pdx-kg-stage')!.getBoundingClientRect();
                const labels = Array.from(el.querySelectorAll<SVGTextElement>('svg text'));
                const boxes = labels.map(label => label.getBoundingClientRect());
                return labels.filter((label, index) => {
                    const box = label.getBoundingClientRect();
                    const size = parseFloat(getComputedStyle(label).fontSize) * label.getScreenCTM()!.a;
                    const overlaps = boxes.slice(index + 1).some(other => box.left < other.right &&
                        box.right > other.left && box.top < other.bottom && box.bottom > other.top);
                    return overlaps || size < 11.4 || box.bottom > controls.top || box.left < stage.left - 1 || box.right > stage.right + 1;
                }).map(label => label.textContent);
            })).toEqual([]);
            expect(await host.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        }
    }
});

test('the dense graph keeps the current label legible without painting 160 tiny captions', async ({ page }) => {
    const demo = page.locator(large);
    await demo.getByRole('button', { name: 'Load 10,000 notes' }).click();
    await expect(demo.locator('[data-node]')).toHaveCount(160);
    await expect(demo.locator('[data-link]')).toHaveCount(322);
    await expect(demo.locator('[aria-pressed=true][data-node="0"] text')).toBeVisible();
    await expect(demo.locator('svg text:visible')).toHaveCount(1);
    await demo.locator('input').fill('Memory 5432');
    await demo.locator('[data-result="5432"]').click();
    await expect(demo.locator('[aria-pressed=true][data-node="5432"] text')).toBeVisible();
    await expect(demo.locator('[data-part=inspector]')).toContainText('Memory 5432');
});

test('the two ends follow a note during drag and cancel restores the trace', async ({ page }) => {
    const host = page.locator(basic);
    const node = host.locator('[data-node="window"]');
    await node.scrollIntoViewIfNeeded();
    const box = (await node.locator('[data-dot]').boundingBox())!;
    const paths = () => host.evaluate(el => ['schedule', 'cites', 'verifies'].map(id =>
        el.querySelector('[data-link="' + id + '"]')!.getAttribute('d')));
    const original = await paths();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    let previous = original;
    for (const distance of [25, 55]) {
        await page.mouse.move(x + distance, y + 20);
        await expect.poll(paths).not.toEqual(previous);
        const current = await paths();
        expect(current[0]).not.toBe(previous[0]);
        expect(current[1]).not.toBe(previous[1]);
        expect(current[2]).toBe(original[2]);
        previous = current;
    }
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(paths).toEqual(original);
    await node.press('Shift+ArrowLeft');
    await expect.poll(paths).not.toEqual(original);
    await node.press('Home');
    await expect(host.locator('[data-node="answer"]')).toBeFocused();
    await host.locator('[data-command=pin]').click();
    await host.locator('[data-node="minutes"] [data-dot]').click();
    const route = host.locator('[data-part=route]');
    await expect(route).toContainText('Uses release date');
    await expect(route).toContainText('Approved in');
    await expect(host.locator('[data-part=inspector]')).toContainText('Board minutes');
    await host.locator('select').first().selectOption('provenance');
    await expect(host.locator('[data-link]')).toHaveCount(4);
    await expect(host.locator('[data-link][data-route]')).toHaveCount(2);
    await host.locator('[data-command=list]').click();
    await host.locator('[data-record="old"]').click();
    await expect(route).toContainText('No path');
});

test('the notebook keeps manual zoom on a live update and honours date filters in both views', async ({ page }) => {
    const demo = page.locator('app-demo-comp-knowledge-graph-source');
    const host = page.locator(source);
    const svg = host.locator('svg');
    await host.getByRole('button', { name: 'Zoom in' }).click();
    const box = await svg.getAttribute('viewBox');
    await demo.getByRole('button', { name: 'Add research backlink' }).click();
    await expect(host.locator('[data-link]')).toHaveCount(7);
    await expect(svg).toHaveAttribute('viewBox', box!);
    await host.locator('[data-command=list]').click();
    await host.locator('[data-record="soil"]').click();
    await host.locator('[data-command=focus]').click();
    await demo.getByRole('button', { name: 'April only' }).click();
    await expect(host.locator('[data-record]')).toHaveCount(5);
    await expect(host.locator('[data-part=inspector]')).not.toContainText('Soil tests');
    await host.locator('[data-command=map]').click();
    await expect(host.locator('[data-node]')).toHaveCount(5);
    await expect(host.locator('[data-link]')).toHaveCount(5);
});

test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('tap selects a note, two fingers zoom and pan, cancellation restores the camera', async ({ page }) => {
        const host = page.locator(basic);
        const svg = host.locator('[data-part=canvas] svg');
        await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await host.locator('[data-node="window"] [data-dot]').tap();
        await expect(host.locator('[data-part=inspector] [role=status]')).toContainText('Release window');
        const box = (await svg.boundingBox())!;
        const read = () => svg.evaluate(el => el.getAttribute('viewBox')!.split(' ').map(Number));
        const start = await read();
        const cdp = await page.context().newCDPSession(page);
        const fingers = (span: number, dy: number) => [-1, 1].map((sign, id) => ({
            x: box.x + box.width / 2 + sign * span, y: box.y + 52 + dy, id,
        }));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(45, 0) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(90, 0) });
        await expect.poll(async () => (await read())[2]).toBeCloseTo(start[2] / 2);
        const zoomed = await read();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(90, 32) });
        await expect.poll(async () => (await read())[1]).toBeLessThan(zoomed[1]);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(read).toEqual(start);
        await cdp.detach();
    });
});
