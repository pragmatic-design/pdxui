import { test, expect, hydrated, type Page } from './fixture';

const panelSelector = '.pdx-context-menu-panel[role=menu]:visible';
async function open(page: Page) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-context-menu', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    return page.locator('app-comp-context-menu').first();
}

for (const dir of ['ltr', 'rtl']) {
    test(`radial actions keep the pointer clear and mirror their order in ${dir}`, async ({ page }) => {
        const { menu, panel, trigger } = await card(page);
        for (const count of [3, 4, 5, 6]) {
            await menu.evaluate((el, args) => {
                el.setAttribute('dir', args.dir);
                Object.assign(el, { items: Array.from({ length: args.count }, (_, i) =>
                    ({ key: String(i), label: 'Task ' + i, disabled: i === 1 })) });
            }, { dir, count });
            const box = (await trigger.boundingBox())!;
            const x = Math.floor(box.x + box.width / 2);
            const y = Math.floor(box.y + box.height / 2);
            await page.mouse.click(x, y, { button: 'right' });
            await expect(panel).toHaveAttribute('data-layout', 'radial');
            const actions = panel.getByRole('menuitem');
            await expect(actions.first()).toBeFocused();
            await expect(actions.nth(1)).toBeDisabled();
            const boxes = await actions.evaluateAll(nodes => nodes.map(node => {
                const r = node.getBoundingClientRect();
                return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
            }));
            expect(boxes).toHaveLength(count);
            expect(boxes[0].x).toBeCloseTo(x, 0);
            expect(boxes[0].y).toBeLessThan(y);
            expect((boxes[1].x - x) * (dir === 'rtl' ? -1 : 1)).toBeGreaterThan(0);
            for (const [i, a] of boxes.entries()) {
                expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(44);
                expect(Math.hypot(a.x - x, a.y - y)).toBeCloseTo(y - boxes[0].y, 0);
                for (const b of boxes.slice(i + 1)) {
                    expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
                }
            }
            await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
            await expect(actions.nth(2)).toBeFocused();
            await page.keyboard.press('Escape');
            await expect(panel).toHaveCount(0);
        }
    });
}

async function card(page: Page) {
    const host = await open(page);
    const demo = host.locator('app-demo-comp-context-menu-review');
    const trigger = demo.getByRole('button', { name: 'Review cover' });
    await trigger.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    return { demo, trigger, menu: demo.locator('pdx-context-menu'), panel: page.locator(panelSelector) };
}

test('the card and list share current actions, selection and keyboard focus', async ({ page }) => {
    const { trigger, panel, demo } = await card(page);
    await trigger.press('Shift+F10');
    await expect(panel).toHaveAttribute('data-layout', 'radial');
    const first = panel.getByRole('menuitem', { name: 'Approve' });
    await expect(first).toBeFocused();
    await page.keyboard.press('End');
    await expect(panel.getByRole('menuitem', { name: 'Hold' })).toBeFocused();
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(demo.locator('output')).toHaveText('Approved');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(first).toBeDisabled();
    await expect(panel.getByRole('menuitem', { name: 'Flag' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await demo.getByRole('switch').click();
    await trigger.click({ button: 'right' });
    await expect(panel).toBeVisible();
    await expect(panel).not.toHaveAttribute('data-layout', 'radial');
    await expect(first).toBeDisabled();
    await panel.getByRole('menuitem', { name: 'Reset' }).click();
    await expect(demo.locator('output')).toHaveText('Awaiting review');
});

test('Tab leaves the open menu and continues after the invoking control', async ({ page }) => {
    const { trigger, panel, demo } = await card(page);
    await trigger.press('Shift+F10');
    await expect(panel.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(panel).toHaveCount(0);
    await expect(demo.getByRole('switch')).toBeFocused();
});

test('the ring falls back as a whole on edges, complex commands, zoom or long labels', async ({ page }) => {
    const { menu, panel, trigger } = await card(page);
    await trigger.click({ button: 'right' });
    await expect(panel).toHaveAttribute('data-layout', 'radial');
    for (const reason of ['edge', 'shortcut', 'separator', 'disabled', 'count', 'long', 'zoom']) {
        await menu.evaluate((el, why) => {
            const items: { key: string; label: string; type?: string; shortcut?: string; disabled?: boolean }[] =
                Array.from({ length: why === 'count' ? 7 : 4 }, (_, i) =>
                    ({ key: String(i), label: 'Task ' + i, disabled: why === 'disabled' }));
            if (why === 'long') items[0].label = 'Show original document';
            if (why === 'shortcut') items[1].shortcut = 'Ctrl+Z';
            if (why === 'separator') items[1].type = 'separator';
            if (why === 'zoom') document.documentElement.style.fontSize = '36px';
            Object.assign(el, { items });
            el.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true, cancelable: true, clientX: why === 'edge' ? 9 : 330, clientY: 302,
            }));
        }, reason);
        await expect(panel).toBeVisible();
        await expect(panel, reason).not.toHaveAttribute('data-layout', 'radial');
        await expect(panel.getByRole('menuitem')).toHaveCount(reason === 'count' ? 7 : reason === 'separator' ? 3 : 4);
        expect(await panel.evaluate(el => Array.from(el.children).every(child =>
            !(child as HTMLElement).style.left && !(child as HTMLElement).style.top))).toBe(true);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(panel).toHaveCount(0);
    await menu.evaluate(el => el.remove());
    await expect(panel).toHaveCount(0);
});

test.describe('touch', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 800 } });
    test('lifting a held finger does not choose an action and the next tap works', async ({ page }) => {
        const { trigger, panel, demo } = await card(page);
        const box = (await trigger.boundingBox())!;
        const session = await page.context().newCDPSession(page);
        const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        try {
            await expect(panel).toHaveAttribute('data-layout', 'radial');
        } finally {
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await session.detach();
        }
        await expect(demo.locator('output')).toHaveText('Awaiting review');
        await panel.getByRole('menuitem', { name: 'Flag' }).tap();
        await expect(demo.locator('output')).toHaveText('Needs changes');
        await expect(panel).toHaveCount(0);
    });
});
