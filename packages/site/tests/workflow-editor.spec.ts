import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-workflow-editor-basic pdx-workflow-editor';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-workflow-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator(basic + ' [data-node="review"]')).toBeVisible();
});

test('a practice run can fail, retry and take a different branch without changing the draft', async ({ page }) => {
    const host = page.locator(basic);
    const cmd = (name: string) => host.locator('[data-command="' + name + '"]');
    const svg = host.locator('[data-part="canvas"] svg');
    await host.getByRole('button', { name: 'Zoom in' }).click();
    const camera = await svg.getAttribute('viewBox');
    await svg.evaluate(el => el.setAttribute('data-instance', 'initial'));
    await cmd('simulate').click();
    await expect(cmd('edit')).toBeFocused();
    const current = host.locator('pdx-workflow [aria-current="step"]');
    await expect(current).toHaveText('Draft');
    await cmd('take').click();
    await expect(current).toHaveText('Review');
    await cmd('fail').click();
    const status = host.locator('[data-part=simulation] strong[role=status]');
    await expect(status).toHaveText('Step failed');
    await cmd('retry').click();
    await expect(status).toHaveText('Choose an outcome');
    await expect(current).toHaveText('Review');
    await cmd('take').filter({ hasText: 'Approved' }).click();
    await expect(current).toHaveText('Publish');
    await cmd('back').click();
    await cmd('take').filter({ hasText: 'Declined' }).click();
    await expect(current).toHaveText('Archive');
    await cmd('reset').click();
    await expect(current).toHaveText('Draft');
    await host.getByRole('button', { name: 'Cancel run' }).click();
    await expect(host.getByText('Run cancelled', { exact: true }).last()).toBeVisible();
    await cmd('edit').click();
    await expect(cmd('simulate')).toBeFocused();
    await expect(svg).toHaveAttribute('viewBox', camera!);
    await expect(svg).toHaveAttribute('data-instance', 'initial');
    await expect(cmd('undo')).toBeDisabled();
});

test('a diagnostic focuses the right outcome, the published revision survives draft restore', async ({ page }) => {
    const demo = page.locator('app-demo-comp-workflow-editor-draft');
    const host = demo.locator('pdx-workflow-editor');
    const cmd = (name: string) => host.locator('[data-command="' + name + '"]');
    await expect(cmd('simulate')).toBeDisabled();
    await expect(cmd('publish')).toBeDisabled();
    await cmd('save').click();
    await host.locator('select').selectOption({ label: 'Refund' });
    await cmd('issue').click();
    const field = host.locator('[data-choice]').last();
    await expect(field).toBeFocused();
    await field.fill('Temporary');
    await field.press('Escape');
    await expect(field).toHaveValue('Eligible');
    await field.fill('Escalate');
    await field.press('Enter');
    await cmd('publish').click();
    const snapshot = demo.locator('pdx-workflow [data-link-label]').last();
    await expect(snapshot).toHaveText('Escalate');
    await demo.getByRole('button', { name: 'Restore draft' }).click();
    await expect(cmd('publish')).toBeDisabled();
    await expect(cmd('undo')).toBeDisabled();
    await expect(snapshot).toHaveText('Escalate');
});

test('moving a decision updates both arrows before drop and restores them on undo', async ({ page }) => {
    const host = page.locator(basic);
    const node = host.locator('[data-node="review"]');
    await node.scrollIntoViewIfNeeded();
    const box = (await node.boundingBox())!;
    const path = (key: string) => host.locator('[data-link="' + key + '"]');
    const start = await path('submit').getAttribute('d');
    const end = await path('approve').getAttribute('d');
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 24, y + 22, { steps: 3 });
    await expect(path('approve')).not.toHaveAttribute('d', end!);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(path('approve')).toHaveAttribute('d', end!);
    await expect(host.locator('[data-command="undo"]')).toBeDisabled();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 28, { steps: 4 });
    await expect(path('submit')).not.toHaveAttribute('d', start!);
    await expect(path('approve')).not.toHaveAttribute('d', end!);
    const mid = await path('approve').getAttribute('d');
    await page.mouse.move(x + 24, y + 22, { steps: 3 });
    await expect(path('approve')).not.toHaveAttribute('d', mid!);
    await page.mouse.up();
    await host.locator('[data-command="undo"]').click();
    await expect(path('submit')).toHaveAttribute('d', start!);
    await expect(path('approve')).toHaveAttribute('d', end!);
});

test('narrow RTL editing adds a connected step, renames and replays its history', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const host = page.locator(basic);
    await host.evaluate(el => el.setAttribute('dir', 'rtl'));
    await host.locator('select').selectOption('publish');
    await host.locator('[data-command="step"]').click();
    const name = host.locator('[data-field="step"]');
    await expect(name).toBeFocused();
    await name.fill('Announce');
    await name.press('Enter');
    await expect(host.locator('[data-node]')).toHaveCount(5);
    await expect(host.locator('[data-link]')).toHaveCount(4);
    await expect(host.locator('[data-node]').last()).toHaveText('Announce');
    await expect(host.locator('[data-command="publish"]')).toBeEnabled();
    await host.locator('[data-command="undo"]').click();
    await host.locator('[data-command="undo"]').click();
    await expect(host.locator('[data-link]')).toHaveCount(3);
    await host.locator('[data-command="redo"]').click();
    await expect(host.locator('[data-link]')).toHaveCount(4);
    expect(await host.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('two keyboard port activations connect existing steps and undo removes just this edge', async ({ page }) => {
    const host = page.locator(basic);
    await host.locator('[data-ports="archive"] [data-port="out"]').press('Enter');
    await host.locator('[data-ports="publish"] [data-port="in"]').press('Enter');
    await expect(host.locator('[data-link]')).toHaveCount(4);
    await host.locator('[data-command="undo"]').click();
    await expect(host.locator('[data-link]')).toHaveCount(3);
    await expect(host.locator('[data-node]')).toHaveCount(4);
});

test.describe('snapped touch drag', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } });

    for (const dir of ['ltr', 'rtl']) {
        test('the arrow tip follows the port at zoom and rolls back on cancellation in ' + dir, async ({ page }) => {
            expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
            const host = page.locator(basic);
            await host.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
            await host.getByRole('button', { name: 'Zoom in' }).tap();
            const svg = host.locator('[data-part="canvas"] svg');
            await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            const shape = svg.locator('[data-node="publish"] rect').first();
            const path = svg.locator('[data-link="approve"]');
            const other = svg.locator('[data-link="decline"]');
            const before = await path.getAttribute('d');
            const fixed = await other.getAttribute('d');
            const undo = host.locator('[data-command="undo"]');
            const b = (await shape.boundingBox())!;
            const x = b.x + b.width / 2, y = b.y + b.height / 2;
            const session = await page.context().newCDPSession(page);
            const gap = () => path.evaluate(el => {
                const line = el as SVGPathElement;
                const end = line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM()!);
                const port = line.ownerSVGElement!.querySelector('[data-ports="publish"] [data-port="in"]')!;
                const rect = port.getBoundingClientRect();
                return Math.hypot(end.x - rect.x - rect.width / 2, end.y - rect.y - rect.height / 2);
            });
            try {
                for (const action of ['touchCancel', 'touchEnd'] as const) {
                    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
                    let previous = before!;
                    for (const dy of [36, -14]) {
                        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 24, y: y + dy }] });
                        await expect(path).not.toHaveAttribute('d', previous);
                        await expect.poll(gap).toBeLessThan(1);
                        previous = (await path.getAttribute('d'))!;
                        await expect(other).toHaveAttribute('d', fixed!);
                    }
                    await session.send('Input.dispatchTouchEvent', { type: action, touchPoints: [] });
                    if (action === 'touchEnd') {
                        await expect(path).toHaveAttribute('d', previous);
                        await undo.tap();
                    }
                    await expect(path).toHaveAttribute('d', before!);
                    await expect(undo).toBeDisabled();
                }
            } finally { await session.detach(); }
        });
    }
});
