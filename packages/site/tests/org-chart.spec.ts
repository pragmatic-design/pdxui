import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-org-chart', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('fold, find and change views with the same selection', async ({ page }) => {
    const chart = page.locator('app-demo-comp-org-chart-basic pdx-org-chart');
    const lead = chart.locator('[data-person="lead"]');
    const jo = chart.locator('[data-person="jo"]');
    await expect(chart.getByRole('treeitem')).toHaveCount(6);
    await expect(chart.locator('[data-part="links"] path').first()).toHaveAttribute('d', /^M/);
    await expect(chart.locator('[data-part="links"] path').first()).not.toHaveCSS('stroke', 'none');
    const fold = lead.locator('.pdx-org-fold');
    const role = lead.locator('small');
    expect((await fold.boundingBox())!.y).toBeGreaterThanOrEqual((await role.boundingBox())!.y + (await role.boundingBox())!.height);
    await expect(lead).toHaveAccessibleName(/Uma Patel.*Director/);
    await lead.press('ArrowLeft');
    await expect(jo).toHaveCount(0);
    await chart.getByRole('searchbox').fill('park');
    await chart.getByRole('button', { name: 'Jo Park', exact: true }).click();
    await expect(jo).toBeFocused();
    await expect(jo).toHaveAttribute('aria-level', '3');
    await chart.getByRole('button', { name: 'Horizontal' }).click();
    await expect.poll(async () => (await jo.boundingBox())!.x - (await lead.boundingBox())!.x).toBeGreaterThan(150);
    await chart.getByRole('button', { name: 'Outline' }).click();
    await expect(jo).toHaveAttribute('data-outline', '');
    await expect(jo).toHaveAttribute('aria-selected', 'true');
    await jo.press('ArrowUp');
    await expect(chart.locator('[data-person="ux"]')).toBeFocused();
});

test('drag, undo and reject moving a manager below their own report', async ({ page }) => {
    const demo = page.locator('app-demo-comp-org-chart-basic');
    const chart = demo.locator('pdx-org-chart');
    const jo = chart.locator('[data-person="jo"]');
    await jo.locator('button').dragTo(chart.locator('[data-person="ops"]'));
    await expect(demo).toContainText('Jo reports to Mira Shah');
    await chart.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(demo).toContainText('Jo reports to Ada Sun');
    await chart.locator('[data-person="ux"]').click();
    await chart.getByRole('button', { name: 'Move', exact: true }).click();
    await expect(chart.getByRole('button', { name: 'Move to root' })).toBeVisible();
    await chart.locator('[data-person="ux"]').press('ArrowDown');
    await expect(jo).toBeFocused();
    await jo.press('Enter');
    await expect(chart.getByRole('alert')).toBeVisible();
    await expect(demo).toContainText('Jo reports to Ada Sun');
    await jo.press('Escape');
    await chart.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(demo).toContainText('Jo reports to Mira Shah');
});

test('add a report via the context menu and export a collapsed team', async ({ page }) => {
    const chart = page.locator('app-demo-comp-org-chart-basic pdx-org-chart');
    await page.evaluate(() => { Object.defineProperty(crypto, 'randomUUID', { value: undefined }); });
    await chart.locator('[data-person="ops"]').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Add report' }).click();
    const name = chart.getByRole('textbox', { name: 'Name' });
    await expect(name).toBeFocused();
    await name.fill('Ola Ray');
    await name.press('Enter');
    await expect(chart.locator('[aria-selected="true"]')).toContainText('Ola Ray');
    await chart.getByRole('button', { name: 'Collapse Mira Shah' }).click();
    await expect(chart.getByRole('treeitem')).toHaveCount(5);
    const csv = await chart.evaluate(el => (el as HTMLElement & { exportCsv(): string }).exportCsv());
    expect(csv).toMatch(/Ola Ray.*ops/);
});

test('append a second batch to the directory without losing the first', async ({ page }) => {
    const demo = page.locator('app-demo-comp-org-chart-source');
    const chart = demo.locator('pdx-org-chart');
    await expect(chart.getByRole('treeitem')).toHaveCount(3);
    await chart.getByRole('button', { name: 'Load more' }).click();
    await expect(demo).toContainText('6 of 6 people loaded');
    await expect(chart.locator('[data-person="editor"]')).toContainText('Lina Moretti');
    await expect(chart.locator('[data-person="asia"]')).toContainText('Ian Lim');
    await expect(chart.getByRole('button', { name: 'Load more' })).toHaveCount(0);
});

test('large directory stays windowed and returns focus across distant branches', async ({ page }) => {
    const demo = page.locator('app-demo-comp-org-chart-large');
    await demo.getByRole('button', { name: 'Load 10,000 people' }).click();
    const chart = demo.locator('pdx-org-chart');
    const root = chart.locator('[data-person="0"]');
    await root.press('End');
    const selected = chart.locator('[aria-selected="true"]');
    await expect(selected).toBeFocused();
    await expect(selected).not.toHaveAttribute('data-person', '0');
    expect(await chart.getByRole('treeitem').count()).toBeLessThan(80);
    await chart.getByRole('button', { name: 'Outline' }).click();
    await selected.press('Home');
    await expect(root).toBeFocused();
    expect(await chart.getByRole('treeitem').count()).toBeLessThan(20);
});

test('live drag keeps both connectors attached, then Escape restores the branch', async ({ page }) => {
    const demo = page.locator('app-demo-comp-org-chart-basic');
    const chart = demo.locator('pdx-org-chart');
    const card = chart.locator('[data-person="ux"]');
    const grip = card.locator('.pdx-org-grip');
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    const start = (await grip.boundingBox())!;
    const paths = () => chart.locator('[data-part="links"] path').evaluateAll(nodes => nodes.map(n => n.getAttribute('d')));
    const original = await paths();
    const x = start.x + start.width / 2;
    const y = start.y + start.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const [dx, dy] of [[24, 6], [54, 12], [-18, -8]]) {
        await page.mouse.move(x + dx, y + dy, { steps: 4 });
        await expect.poll(async () => (await card.boundingBox())!.x - box.x).toBeCloseTo(dx, 0);
        if (dx === 54) await grip.dispatchEvent('pointercancel', { pointerId: 99, pointerType: 'touch' });
        const current = await paths();
        expect(current.filter((d, i) => original[i] !== d)).toHaveLength(2);
        const anchors = await chart.locator('[data-part="links"] path').evaluateAll(nodes => nodes.map(n => {
            const path = n as SVGPathElement;
            const matrix = path.getScreenCTM()!;
            const at = (s: number) => path.getPointAtLength(s).matrixTransform(matrix);
            const a = at(0), b = at(path.getTotalLength());
            return [a.x, a.y, b.x, b.y];
        }));
        const moved = (await card.boundingBox())!;
        expect(moved.y - box.y).toBeCloseTo(dy, 0);
        const center = moved.x + moved.width / 2;
        expect(anchors.some(([, , a, b]) => Math.hypot(a - center, b - moved.y) < 1)).toBe(true);
        expect(anchors.some(([a, b]) => Math.hypot(a - center, b - moved.y - moved.height) < 1)).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect.poll(paths).toEqual(original);
    await page.mouse.up();
    await expect.poll(async () => (await card.boundingBox())!.x).toBeCloseTo(box.x, 0);
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('a queued scroll from before the context click keeps a stationary target open', async ({ page }) => {
    const chart = page.locator('app-demo-comp-org-chart-basic pdx-org-chart');
    const card = chart.locator('[data-person="ops"]');
    await card.scrollIntoViewIfNeeded();
    await card.evaluate(el => {
        const { x, y } = el.getBoundingClientRect();
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x + 5, clientY: y + 5 }));
        document.dispatchEvent(new Event('scroll'));
    });
    const add = page.getByRole('menuitem', { name: 'Add report' });
    await expect(add).toBeVisible();
    const distance = await card.evaluate(el => {
        for (let p = el.parentElement; p; p = p.parentElement) {
            if (p.scrollHeight <= p.clientHeight) continue;
            const before = p.scrollTop;
            p.scrollBy({ top: before > 50 ? -50 : 50, behavior: 'instant' });
            if (p.scrollTop !== before) return Math.abs(before - p.scrollTop);
        }
        return 0;
    });
    expect(distance).toBeGreaterThan(0);
    await expect(add).toBeHidden();
});

async function directory(page: import('@playwright/test').Page) {
    const demo = page.locator('app-demo-comp-org-chart-large');
    await demo.getByRole('button', { name: 'Load 10,000 people' }).click();
    const chart = demo.locator('pdx-org-chart');
    const port = chart.getByRole('tree');
    await port.scrollIntoViewIfNeeded();
    await expect(port.locator('[data-person="0"]')).toBeInViewport();
    const offset = () => port.evaluate(el => el.scrollLeft);
    const root = port.locator('[data-person="0"]');
    async function drag() {
        const box = (await root.boundingBox())!;
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        const start = await offset();
        await page.mouse.down();
        await page.mouse.move(x - 100, y - 25, { steps: 4 });
        await page.mouse.up();
        await expect.poll(offset).toBeCloseTo(start + 100, 0);
        await expect(root).toHaveAttribute('aria-selected', 'true');
    }
    return { chart, port, offset, root, drag };
}

test('directory hand pans the virtual window without selecting, also in RTL', async ({ page }) => {
    const { chart, port, drag } = await directory(page);
    const hand = chart.getByRole('button', { name: 'Pan', exact: true });
    await hand.click();
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    await expect(port).toHaveCSS('cursor', 'grab');
    await port.hover();
    await page.evaluate(() => {
        const input = document.body.appendChild(document.createElement('input'));
        input.id = 'outside-chart';
        input.focus({ preventScroll: true });
    });
    const outside = page.locator('#outside-chart');
    await expect(outside).toBeFocused();
    expect(await port.evaluate(el => el.matches(':hover'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    await drag();
    await chart.evaluate(el => el.setAttribute('dir', 'rtl'));
    await expect(chart.locator('[data-person="0"]')).toHaveAttribute('dir', 'rtl');
    await drag();
    await hand.click();
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
    await chart.getByRole('button', { name: 'Outline' }).click();
    await expect(hand).toHaveCount(0);
});

test('directory Space drag is temporary and leaves ordinary Space activation available', async ({ page }) => {
    const { root, port, drag, offset, chart } = await directory(page);
    await root.focus();
    await page.keyboard.down('Space');
    await expect(port).toHaveCSS('cursor', 'grab');
    await drag();
    const after = await offset();
    await page.keyboard.up('Space');
    await expect(port).not.toHaveCSS('cursor', 'grab');
    expect(await offset()).toBe(after);
    await root.press('Space');
    await expect.poll(offset).toBeLessThan(after - 90);
    const field = chart.getByRole('searchbox');
    await field.fill('Person');
    await field.press('Space');
    await expect(field).toHaveValue('Person ');
});

test('directory zoom explores below auto fit and keeps the explored region centred', async ({ page }) => {
    const { chart, port, offset, root } = await directory(page);
    const initial = await offset();
    const less = chart.getByRole('button', { name: 'Zoom out' });
    await expect(less).toBeEnabled();
    await port.evaluate(el => { el.scrollLeft += 2400; });
    const center = async () => port.evaluate(el => (el.scrollLeft + el.clientWidth / 2 - 16) / (el.scrollWidth - 32));
    const start = await center();
    for (let i = 0; i < 3; i++) await less.click();
    await expect(less).toBeDisabled();
    await expect(chart.getByRole('button', { name: /20%/ })).toBeVisible();
    await expect.poll(center).toBeCloseTo(start, 5);
    expect(await chart.getByRole('treeitem').count()).toBeLessThan(250);
    await chart.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(center).toBeCloseTo(start, 5);
    await chart.getByRole('button', { name: /Fit to view/ }).click();
    await expect(chart.getByRole('button', { name: /65%/ })).toBeVisible();
    await expect.poll(offset).toBe(initial);
    const area = (await port.boundingBox())!;
    const card = (await root.boundingBox())!;
    expect(Math.abs(card.x + card.width / 2 - area.x - area.width / 2)).toBeLessThan(1);
});

test('directory restores the selection after a pan at automatic zoom and Escape leaves the hand', async ({ page }) => {
    const { chart, drag, offset, root } = await directory(page);
    const hand = chart.getByRole('button', { name: 'Pan', exact: true });
    const start = await offset();
    await hand.click();
    await drag();
    await page.keyboard.press('Escape');
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
    await chart.getByRole('button', { name: /Fit to view/ }).click();
    await expect.poll(offset).toBe(start);
    await expect(root).toBeInViewport();
});
