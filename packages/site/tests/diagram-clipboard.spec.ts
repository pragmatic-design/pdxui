import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page) {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-transfer');
    const source = demo.locator('svg[aria-label="Template"]');
    const target = demo.locator('svg[aria-label="Draft"]');
    await expect(source).toBeVisible();
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    return { demo, source, target, button };
}

test('copy and paste between two editors with the keyboard and undo independently', async ({ page }) => {
    const { source, target, button } = await open(page);
    const receive = source.locator('[data-node="receive"]');
    await receive.focus();
    await page.keyboard.press('Control+c');
    await target.focus();
    await page.keyboard.press('Control+v');
    await expect(target.locator('[data-node]')).toHaveCount(3);
    await expect(target.locator('[data-link]')).toHaveCount(1);
    await expect(target.locator('[aria-pressed="true"]')).toHaveCount(2);
    await expect(source.locator('[data-node]')).toHaveCount(2);
    const ids = await target.locator('[data-node]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-node')));
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe('receive');
    const before = await target.locator('path[data-link]').getAttribute('d');
    const card = target.locator('[aria-pressed="true"]').first();
    await target.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 18, { steps: 3 });
    const moved = await target.evaluate(svg => {
        const path = svg.querySelector<SVGPathElement>('[data-link]')!;
        const tip = path.getPointAtLength(path.getTotalLength());
        const review = svg.querySelectorAll<SVGGElement>('[aria-pressed="true"]')[1];
        const node = review.transform.baseVal.getItem(0).matrix;
        return { d: path.getAttribute('d'), tip: [tip.x, tip.y], port: [node.e, node.f + review.getBBox().height / 2] };
    });
    expect(moved.d).not.toBe(before);
    expect(moved.tip).toEqual(moved.port);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(() => target.locator('path[data-link]').getAttribute('d')).toBe(before);
    await target.locator('[aria-pressed="true"]').first().press('ArrowDown');
    await expect.poll(() => target.locator('path[data-link]').getAttribute('d')).not.toBe(before);
    await button('Undo draft').click();
    await expect.poll(() => target.locator('path[data-link]').getAttribute('d')).toBe(before);
    await button('Undo draft').click();
    await expect(target.locator('[data-node]')).toHaveCount(1);
    await expect(source.locator('path[data-link]')).toHaveCount(1);
    await button('Redo draft').click();
    expect(await target.locator('[data-node]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-node')))).toEqual(ids);
});

test('reject invalid clipboard data without intercepting text edits or changing the graph', async ({ page }) => {
    const { target, button, demo } = await open(page);
    const intercepted = await target.evaluate(svg => {
        const paste = (el: Element, text: string) => {
            const data = new DataTransfer();
            data.setData('text/plain', text);
            return !el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        };
        const input = document.createElement('input');
        svg.append(input);
        const editing = paste(input, '{"version":1,"nodes":[],"links":[]}');
        input.remove();
        return [editing, paste(svg, '{"version":1,"nodes":[],"links":[{}]}')];
    });
    expect(intercepted).toEqual([false, false]);
    await expect(demo.getByRole('status')).toContainText('Cannot paste');
    await expect(target.locator('[data-node]')).toHaveCount(1);
    await expect(button('Undo draft')).toBeDisabled();
});

test.describe('portable transfer on a phone', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    for (const dir of ['ltr', 'rtl']) {
        test('paste from the local buffer when browser clipboard access is unavailable in ' + dir, async ({ page }) => {
            await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
            const { source, target, button, demo } = await open(page);
            await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
            await expect(button('Paste here')).toBeDisabled();
            await button('Copy selection').tap();
            await expect(button('Paste here')).toBeEnabled();
            await button('Paste here').tap();
            await expect(target.locator('[data-node]')).toHaveCount(3);
            await expect(target.locator('[data-link]')).toHaveCount(1);
            await button('Paste here').tap();
            await expect(target.locator('[data-node]')).toHaveCount(5);
            await expect(target.locator('[data-link]')).toHaveCount(2);
            const positions = await target.locator('[data-node]').evaluateAll(nodes => nodes.map(n => n.getAttribute('transform')));
            expect(new Set(positions).size).toBe(5);
            expect(await target.evaluate(svg => {
                const b = svg.getBoundingClientRect();
                return [...svg.querySelectorAll('[data-node]')].every(node => {
                    const r = node.getBoundingClientRect();
                    return r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom;
                });
            })).toBe(true);
            await button('Undo draft').tap();
            await expect(target.locator('[data-node]')).toHaveCount(3);
            await expect(source.locator('[data-node]')).toHaveCount(2);
            expect(await demo.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        });
    }
});
