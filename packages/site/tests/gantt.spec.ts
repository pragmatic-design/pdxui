import { test, expect, hydrated } from './fixture';

async function localDate(host: import('@playwright/test').Locator, iso: string) {
    return host.evaluate((el, date) => new Intl.DateTimeFormat(
        el.closest('[lang]')?.getAttribute('lang') || navigator.language,
        { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date)), iso);
}

/** A name pattern written with ISO days, each replaced by the day as the Gantt formats it for `host`. */
async function localPattern(host: import('@playwright/test').Locator, source: string) {
    let pattern = source;
    for (const iso of source.match(/\d{4}-\d{2}-\d{2}/g) ?? []) {
        const local = (await localDate(host, iso)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        pattern = pattern.replace(iso, local);
    }
    return new RegExp(pattern);
}

async function expectDates(target: import('@playwright/test').Locator, source: string) {
    await expect(target).toHaveAccessibleName(await localPattern(target, source));
}

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-gantt', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('project folds, moves and rejects a cycle while keeping the previous history', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const row = (id: string) => gantt.locator(`[data-task="${id}"]`);
    const bar = (id: string) => row(id).locator('[data-part="bar"]');
    const toggle = row('brief').locator('[aria-expanded]');
    await expectDates(bar('design'), '2026-06-03');
    await toggle.press('Enter');
    await expect(row('design')).toHaveCount(0);
    await expect(toggle).toBeFocused();
    await toggle.press('Space');
    const edge = gantt.locator('path[data-target="design"]');
    await expect(edge).toHaveAttribute('d', /^M/);
    await bar('brief').press('Alt+ArrowRight');
    await expectDates(bar('design'), '2026-06-04');
    await bar('brief').press('Enter');
    const editor = gantt.locator('[data-part="inspector"]');
    await editor.getByRole('searchbox').fill('Design');
    await editor.getByRole('button', { name: 'Add dependency' }).click();
    await expect(gantt.getByRole('alert')).toBeVisible();
    await gantt.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(gantt.getByRole('alert')).toHaveCount(0);
    await expectDates(bar('design'), '2026-06-03');
    await bar('design').click();
    await editor.getByRole('button', { name: 'Remove Brief' }).click();
    await expect(edge).toHaveCount(0);
    await expectDates(bar('design'), '2026-06-01');
    await editor.getByRole('searchbox').fill('Brief');
    await editor.getByLabel('Link type').selectOption('SS');
    await editor.getByLabel('Lag in workdays').fill('1');
    await editor.getByRole('button', { name: 'Add dependency' }).click();
    await expectDates(bar('design'), '2026-06-02');
    await expect(edge).toHaveCount(1);
});

test('a pointer move follows the working-day scale and undo restores the baseline', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = gantt.locator('[data-task="brief"] [data-part="bar"]');
    const baseline = gantt.locator('[data-task="brief"] .pdx-gantt-baseline');
    await bar.scrollIntoViewIfNeeded();
    const before = (await bar.boundingBox())!;
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const arrow = gantt.locator('path[data-target="design"]');
    const startX = () => arrow.evaluate(node => (node as SVGPathElement).getPointAtLength(0).x);
    const start = await startX();
    await page.mouse.move(before.x + 15, before.y + 14);
    await page.mouse.down();
    await page.mouse.move(before.x + 15 + day, before.y + 14, { steps: 6 });
    await expect.poll(async () => (await startX()) - start).toBeCloseTo(day, 0);
    await expectDates(bar, '2026-06-01');
    await page.mouse.up();
    await expectDates(bar, '2026-06-02');
    expect((await bar.boundingBox())!.x - (await baseline.boundingBox())!.x).toBeCloseTo(day, 0);
    await gantt.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(async () => (await bar.boundingBox())!.x).toBeCloseTo((await baseline.boundingBox())!.x, 0);
});

test('a shared project exposes pending changes and keeps the editor after a refused write', async ({ page }) => {
    const demo = page.locator('app-demo-comp-gantt-source');
    const gantt = demo.locator('pdx-gantt');
    const bar = gantt.locator('[data-task="copy"] [data-part="bar"]');
    await bar.click();
    await gantt.getByLabel('Progress', { exact: true }).fill('80');
    await gantt.getByLabel('Progress', { exact: true }).press('Tab');
    await expect(demo.getByRole('status')).toContainText('80%');
    await gantt.getByRole('button', { name: 'Save changes' }).click();
    await expect(gantt.getByRole('alert')).toBeVisible();
    await gantt.getByRole('button', { name: 'Retry' }).click();
    await expect(gantt.getByRole('alert')).toHaveCount(0);
    await expect(demo.getByRole('status')).toContainText('Saved');
});

test('the 10,000th task is reachable with bounded DOM and a pinned name after horizontal scroll', async ({ page }) => {
    const demo = page.locator('app-demo-comp-gantt-large');
    await demo.getByRole('button', { name: 'Open 10,000 tasks' }).click();
    const port = demo.locator('[data-part="viewport"]');
    const last = demo.locator('[data-task="9999"]');
    await expect(port.getByRole('table')).toHaveAttribute('aria-rowcount', '10001');
    await port.evaluate(el => { el.scrollTop = el.scrollHeight; el.scrollLeft = el.scrollWidth; });
    await expect(last).toBeVisible();
    // Let a virtualizer add its overscan rows before counting what it mounted.
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    expect(await port.getByRole('row').count()).toBeLessThan(25);
    expect(await port.locator('.pdx-gantt-days span').count()).toBeLessThan(50);
    const name = await last.getByRole('rowheader').boundingBox();
    expect(Math.abs(name!.x - (await port.boundingBox())!.x)).toBeLessThan(3);
    const bar = (await last.locator('[data-part="bar"]').boundingBox())!;
    expect(Math.abs(name!.y + name!.height / 2 - bar.y - bar.height / 2)).toBeLessThan(2);
});

test('calendar headings use the local day order and name the full local date', async ({ page }) => {
    const grid = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await grid.evaluate(el => Object.assign(el, { dayWidth: 80 }));
    const first = grid.locator('.pdx-gantt-days span').first();
    // The heading carries no ISO attribute: the demo's calendar starts on 2026-06-01.
    const iso = '2026-06-01';
    await expect(first).toHaveAttribute('title', await localDate(grid, iso));
    const expected = await grid.evaluate((el, date) => new Intl.DateTimeFormat(
        el.closest('[lang]')?.getAttribute('lang') || navigator.language,
        { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(date)), iso);
    await expect(first).toHaveText(expected);
});

test('create with the toolbar or keyboard menu, undo, redo and cancel without mutating other rows', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await page.evaluate(() => { Object.defineProperty(crypto, 'randomUUID', { value: undefined }); });
    const before = gantt.locator('[data-task="brief"] [data-part="bar"]');
    await before.press('Shift+F10');
    await page.getByRole('menuitem', { name: 'Add subtask' }).click();
    const title = gantt.getByLabel('Task name');
    await expect(title).toBeFocused();
    await title.fill('Legal review');
    await title.press('Enter');
    const legal = gantt.locator('[data-part="bar"]').filter({ hasText: 'Legal review' });
    await expect(legal).toHaveCount(1);
    await gantt.locator('[data-task="brief"] [aria-expanded]').click();
    await expect(legal).toHaveCount(0);
    await gantt.locator('[data-task="brief"] [aria-expanded]').click();
    await expect(legal).toHaveCount(1);
    await gantt.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(legal).toHaveCount(0);
    await gantt.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(legal).toHaveCount(1);
    await gantt.getByRole('button', { name: 'New task' }).click();
    await title.fill('Discard');
    await title.press('Escape');
    await expect(title).toHaveCount(0);
    await expect(gantt.getByText('Discard')).toHaveCount(0);
    await before.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Move later' }).click();
    await expectDates(before, '2026-06-02');
});

test('draw a task across three working days and reject an overlong duration before insertion', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const track = gantt.locator('[data-task="brief"] .pdx-gantt-track');
    await track.scrollIntoViewIfNeeded();
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const rect = (await track.boundingBox())!;
    await page.mouse.move(rect.x + day * 3.5, rect.y + 20);
    await page.mouse.down();
    await page.mouse.move(rect.x + day * 5.5, rect.y + 20, { steps: 6 });
    await page.mouse.up();
    await expect(gantt.getByLabel('Workdays', { exact: true })).toHaveValue('3');
    await gantt.getByLabel('Task name').fill('Review dates');
    await gantt.getByLabel('Workdays', { exact: true }).fill('99');
    await gantt.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(gantt.getByRole('alert')).toBeVisible();
    await expect(gantt.locator('[data-task]')).toHaveCount(5);
    await gantt.getByLabel('Workdays', { exact: true }).fill('3');
    await gantt.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(gantt.getByRole('button', { name: await localPattern(gantt, 'Review dates.*2026-06-04.*2026-06-08') })).toHaveCount(1);
});

test('keyboard commands reveal a focused task below the viewport before positioning its menu', async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 360 });
    const first = page.locator('app-demo-comp-gantt-basic [data-task="brief"] [data-part="bar"]');
    await first.evaluate(el => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        (el as HTMLElement).focus({ preventScroll: true });
    });
    await expect(first).toBeFocused();
    await expect(first).not.toBeInViewport();
    await page.keyboard.press('Shift+F10');
    await expect(page.getByRole('menuitem', { name: 'Add subtask' })).toBeVisible();
    await expect(first).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
});

test.describe('mobile project commands', () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 844 } });

    test('a long press in RTL keeps the subtask command available after release', async ({ page }) => {
        const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await gantt.evaluate(el => el.setAttribute('dir', 'rtl'));
        const bar = gantt.locator('[data-task="brief"] [data-part="bar"]');
        await bar.scrollIntoViewIfNeeded();
        const point = await bar.evaluate(el => {
            const rect = el.getBoundingClientRect();
            return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        });
        const session = await page.context().newCDPSession(page);
        const add = page.getByRole('menuitem', { name: 'Add subtask' });
        try {
            await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
            await expect(add).toBeVisible();
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } finally {
            await session.detach();
        }
        await add.tap();
        await gantt.getByLabel('Task name').fill('Review RTL');
        await gantt.getByRole('button', { name: 'Create', exact: true }).tap();
        await expect(gantt.locator('[data-part="bar"]').filter({ hasText: 'Review RTL' })).toHaveCount(1);
        await gantt.getByRole('button', { name: 'Undo', exact: true }).tap();
        await expect(gantt.locator('[data-part="bar"]')).toHaveCount(5);
        expect(await gantt.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    });
});

test('rename and reassign a predecessor, reject blank names and undo independently', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = (id: string) => gantt.locator(`[data-task="${id}"] [data-part="bar"]`);
    await bar('brief').click();
    const inspector = gantt.locator('[data-part="inspector"]');
    const title = inspector.getByRole('textbox', { name: 'Rename task' });
    await expect(title).toHaveValue('Brief');
    await title.fill('  New brief  ');
    await title.press('Tab');
    const resource = inspector.getByRole('textbox', { name: 'Resource' });
    await resource.fill('Legal');
    await resource.press('Tab');
    await expectDates(bar('brief'), 'New brief.*2026-06-01.*Legal');
    await title.fill('  ');
    await title.press('Tab');
    await expect(title).toHaveValue('New brief');
    await expect(gantt.getByRole('alert')).toBeVisible();
    await bar('design').click();
    await expect(inspector.getByRole('button', { name: 'Remove New brief' })).toBeVisible();
    const undo = gantt.getByRole('button', { name: 'Undo', exact: true });
    await undo.click();
    await expect(bar('brief')).toHaveAccessibleName(/New brief.*Product/);
    await undo.click();
    await expect(inspector.getByRole('button', { name: 'Remove Brief' })).toBeVisible();
    await expectDates(bar('design'), '2026-06-03');
});

for (const dir of ['ltr', 'rtl']) test('dragging a middle task previews both ends without committing on Escape in ' + dir, async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = gantt.locator('[data-task="design"] [data-part="bar"]');
    await gantt.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
    const incoming = gantt.locator('path[data-target="design"]');
    const outgoing = gantt.locator('path[data-target="review"]').first();
    const anchors = async () => {
        const end = await incoming.evaluate(node => {
            const path = node as SVGPathElement;
            return path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM()!).x;
        });
        const start = await outgoing.evaluate(node => {
            const path = node as SVGPathElement;
            return path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!).x;
        });
        return [end, start];
    };
    await bar.scrollIntoViewIfNeeded();
    const before = (await bar.boundingBox())!;
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const original = await anchors();
    // Keep this trajectory clear of the auto-scroll zones on both sides.
    const x = before.x + before.width / 2;
    const port = gantt.locator('[data-part="viewport"]');
    await page.mouse.move(x, before.y + 14);
    await page.mouse.down();
    // Check both screen-space endpoints on each step, including the reversal before release.
    for (const days of [1, 2, 1, -1]) {
        const dx = day * days * (dir === 'rtl' ? -1 : 1);
        await page.mouse.move(x + dx, before.y + 14, { steps: 4 });
        await expect.poll(async () => (await bar.boundingBox())!.x - before.x).toBeCloseTo(dx, 0);
        // An auto-scroll would start a frame after the move: give it two before reading.
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        expect(await port.evaluate(el => el.scrollLeft)).toBe(0);
        // A second finger can lose implicit capture while the first is still moving.
        if (days === 2) await bar.dispatchEvent('lostpointercapture', { pointerId: 99, pointerType: 'touch' });
        const points = await anchors();
        for (const [i, x] of points.entries()) expect(x - original[i]).toBeCloseTo(dx, 0);
    }
    await page.keyboard.press('Escape');
    await expect.poll(anchors).toEqual(original);
    await page.mouse.up();
    await expect.poll(async () => (await bar.boundingBox())!.x).toBeCloseTo(before.x, 0);
    await expect(gantt.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

for (const dir of ['ltr', 'rtl']) test('milestone links touch the diamond throughout a drag at both zoom limits in ' + dir, async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await gantt.evaluate((el, direction) => {
        el.setAttribute('dir', direction);
        Object.assign(el, { tasks: [
            { id: 'a', title: 'Prep', duration: 1 },
            { id: 'b', title: 'Launch', duration: 0, milestone: true, after: ['a'] },
            { id: 'c', title: 'Support', duration: 1, after: ['b'] },
        ] });
    }, dir);
    const bar = gantt.locator('[data-task="b"] [data-milestone]');
    const offsets = () => bar.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const shape = getComputedStyle(el, '::before');
        // Project the corners of the visible square, not the transparent pointer target.
        const m = new DOMMatrix(shape.transform);
        const radius = (Math.abs(m.a) * parseFloat(shape.width) + Math.abs(m.c) * parseFloat(shape.height)) / 2;
        const x = rect.x + rect.width / 2;
        const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
        const point = (id: string, end: boolean) => {
            const path = el.closest('pdx-gantt')!.querySelector<SVGPathElement>('path[data-target="' + id + '"]')!;
            return path.getPointAtLength(end ? path.getTotalLength() : 0).matrixTransform(path.getScreenCTM()!);
        };
        const left = point('b', true), right = point('c', false);
        const y = rect.y + rect.height / 2;
        return [left.x - x + sign * radius, right.x - x - sign * radius, left.y - y, right.y - y];
    });
    for (const width of [36, 144]) {
        await gantt.evaluate((el, dayWidth) => { Object.assign(el, { dayWidth }); }, width);
        await expect.poll(async () => (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width).toBe(width);
        await bar.scrollIntoViewIfNeeded();
        const box = (await bar.boundingBox())!;
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (const step of [0, 1, 0]) {
            const dx = (dir === 'rtl' ? -1 : 1) * width * step;
            await page.mouse.move(x + dx, y, { steps: 3 });
            await expect.poll(async () => (await bar.boundingBox())!.x - box.x).toBeCloseTo(dx, 0);
            for (const gap of await offsets()) expect(Math.abs(gap)).toBeLessThan(1);
        }
        await page.mouse.up();
    }
});

for (const dir of ['ltr', 'rtl']) test('Gantt commits the release coordinate even when the last move was coalesced in ' + dir, async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await gantt.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
    const bar = gantt.locator('[data-task="brief"] [data-part="bar"]');
    await bar.scrollIntoViewIfNeeded();
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const rect = (await bar.boundingBox())!;
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const dx = dir === 'rtl' ? -day : day;
    await bar.evaluate(el => {
        el.addEventListener('pointerdown', e => el.setAttribute('data-pointer', String((e as PointerEvent).pointerId)), { once: true });
    });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y);
    await expect.poll(async () => (await bar.boundingBox())!.x - rect.x).toBeCloseTo(dx, 0);
    // Keep the real pointer capture but deliver a final sample without an intermediate pointermove.
    await bar.dispatchEvent('pointerup', {
        pointerId: Number(await bar.getAttribute('data-pointer')), clientX: x + 2 * dx, clientY: y, isPrimary: true,
    });
    await page.mouse.up();
    await expectDates(bar, '2026-06-03.*2026-06-04');
    await gantt.getByRole('button', { name: 'Undo', exact: true }).click();
    await expectDates(bar, '2026-06-01.*2026-06-02');
    await expect(gantt.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('draw a task through the release coordinate without a final move', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const track = gantt.locator('[data-task="brief"] .pdx-gantt-track');
    await track.scrollIntoViewIfNeeded();
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const rect = (await track.boundingBox())!;
    await track.evaluate(el => {
        el.addEventListener('pointerdown', e => el.setAttribute('data-pointer', String((e as PointerEvent).pointerId)), { once: true });
    });
    const y = rect.y + 20;
    await page.mouse.move(rect.x + day * 3.5, y);
    await page.mouse.down();
    await track.dispatchEvent('pointerup', {
        pointerId: Number(await track.getAttribute('data-pointer')), clientX: rect.x + day * 5.5, clientY: y, isPrimary: true,
    });
    await page.mouse.up();
    await expect(gantt.getByLabel('Workdays', { exact: true })).toHaveValue('3');
});

test('Escape cancels drawing on the empty track as well as a bar move', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const track = gantt.locator('[data-task="brief"] .pdx-gantt-track');
    await track.scrollIntoViewIfNeeded();
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const rect = (await track.boundingBox())!;
    await page.mouse.move(rect.x + day * 3.5, rect.y + 20);
    await page.mouse.down();
    await page.mouse.move(rect.x + day * 5.5, rect.y + 20);
    await expect(gantt.locator('.pdx-gantt-ghost')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(gantt.locator('.pdx-gantt-ghost')).toHaveCount(0);
    await expect(gantt.getByLabel('Workdays', { exact: true })).toHaveCount(0);
});

test('hide original dates without hiding progress or changing the plan', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const toggle = gantt.getByRole('button', { name: 'Baseline', exact: true });
    const dates = gantt.locator('.pdx-gantt-baseline');
    const bar = gantt.locator('[data-task="brief"] [data-part="bar"]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(dates).toHaveCount(2);
    await toggle.press('Enter');
    await expect(dates).toHaveCount(0);
    await expectDates(bar, '85%.*2026-06-01');
    await expect(gantt.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await toggle.press('Space');
    const from = await localDate(gantt, '2026-06-01');
    const to = await localDate(gantt, '2026-06-02');
    await expect(dates.first()).toHaveAttribute('title', 'Baseline ' + from + ' – ' + to);
});

test('preview working dates and dependency bounds before committing a drag', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = gantt.locator('[data-task="design"] [data-part="bar"]');
    const preview = gantt.locator('[data-part="preview"]');
    await bar.scrollIntoViewIfNeeded();
    const day = (await gantt.locator('.pdx-gantt-days span').first().boundingBox())!.width;
    const before = (await bar.boundingBox())!;
    const x = before.x + 23, y = before.y + before.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + day, y, { steps: 4 });
    const date = (day: string) => localDate(gantt, '2026-06-' + day);
    await expect(preview).toContainText(await date('04') + ' – ' + await date('08'));
    await expect(preview).toContainText(await date('03') + ' – ' + await date('05'));
    await expect(preview).not.toHaveAttribute('data-blocked', '');
    await expectDates(bar, '2026-06-03');
    await page.mouse.move(x - day, y, { steps: 6 });
    await expect(preview).toHaveAttribute('data-blocked', '');
    await expect(preview).toContainText(/predecessor/i);
    await page.mouse.up();
    await expect(preview).toHaveCount(0);
    await expect(gantt.getByRole('alert')).toContainText(/predecessor/i);
    await expectDates(bar, '2026-06-03');
    await expect(gantt.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

for (const dir of ['ltr', 'rtl']) test('Gantt follows the pointer at the scroll edge and stops on Escape in ' + dir, async ({ page }) => {
    await page.setViewportSize({ width: 430, height: 860 });
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await gantt.evaluate((el, direction) => {
        el.setAttribute('dir', direction);
        Object.assign(el, { dayWidth: 72, tasks: [{ id: 'm', title: 'Release', duration: 0, milestone: true }] });
    }, dir);
    const port = gantt.locator('[data-part="viewport"]');
    const bar = gantt.locator('[data-task="m"] [data-part="bar"]');
    await bar.scrollIntoViewIfNeeded();
    const before = (await bar.boundingBox())!;
    const b = (await port.boundingBox())!;
    const extent = await port.evaluate(el => el.scrollWidth);
    const x = dir === 'ltr' ? b.x + b.width - 6 : b.x + 6;
    const y = before.y + before.height / 2;
    const scroll = () => port.evaluate(el => Math.abs(el.scrollLeft));
    await page.mouse.move(before.x + before.width / 2, y);
    await page.mouse.down();
    const initial = await scroll();
    await page.mouse.move(x + (dir === 'ltr' ? -21 : 21), y, { steps: 4 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await scroll()).toBe(initial);
    await page.mouse.move(x, y, { steps: 4 });
    // Move past a full default workday (72px) to distinguish sustained
    // edge scrolling from a single initial adjustment.
    await expect.poll(scroll).toBeGreaterThan(120);
    // One day of snapping allows at most half a cell between the grab point and the cursor.
    await expect.poll(async () => {
        const rect = (await bar.boundingBox())!;
        return Math.abs(rect.x + rect.width / 2 - x);
    }).toBeLessThanOrEqual(36);
    const preview = gantt.locator('[data-part="preview"]');
    await expect(preview).toContainText('Release');
    await expect(preview).toContainText(await localDate(gantt, '2026-06-16'));
    expect(await port.evaluate(el => el.scrollWidth)).toBe(extent);
    await page.keyboard.press('Escape');
    await expect(preview).toHaveCount(0);
    const after = await scroll();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await scroll()).toBe(after);
    await page.mouse.up();
    await expectDates(bar, '2026-06-01');
    await expect(gantt.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('a late drop explains the deadline, keeps focus and cannot extend the calendar', async ({ page }) => {
    const gantt = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await gantt.evaluate(el => Object.assign(el, {
        dayWidth: 36, tasks: [{ id: 'a', title: 'Review', duration: 1, latestFinish: '2026-06-03' }],
    }));
    const bar = gantt.locator('[data-task="a"] [data-part="bar"]');
    await bar.press('Alt+ArrowRight');
    await bar.press('Alt+ArrowRight');
    await bar.press('Alt+ArrowRight');
    await expect(gantt.getByRole('alert')).toContainText(/deadline/i);
    await expectDates(bar, '2026-06-03');
    await expect(bar).toBeFocused();
    const port = gantt.locator('[data-part="viewport"]');
    const width = await port.evaluate(el => el.scrollWidth);
    // The rejection inserts an alert above the track. Aim at the visible bar after layout.
    await bar.scrollIntoViewIfNeeded();
    await expect(bar).toBeInViewport();
    const b = (await bar.boundingBox())!;
    await page.mouse.move(b.x + 12, b.y + 14);
    await page.mouse.down();
    await page.mouse.move(b.x + 850, b.y + 14);
    await expect(gantt.locator('[data-part="preview"]')).toContainText(/calendar/i);
    expect(await port.evaluate(el => el.scrollWidth)).toBe(width);
    await page.mouse.up();
    await expectDates(bar, '2026-06-03');
});

for (const dir of ['ltr', 'rtl']) test('draw a dependency between two task ends in ' + dir, async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate((el, direction) => {
        el.setAttribute('dir', direction);
        Object.assign(el, { dayWidth: 48, tasks: [
            { id: 'a', title: 'Plan', duration: 2 },
            { id: 'b', title: 'Ship', duration: 1 },
        ] });
    }, dir);
    const bar = chart.locator('[data-task="a"] [data-part="bar"]');
    const target = chart.locator('[data-task="b"] [data-part="bar"]');
    const from = chart.getByRole('button', { name: 'Plan · Finish', exact: true });
    const to = chart.getByRole('button', { name: 'Ship · Start', exact: true });
    const draft = chart.locator('path[data-proposal]');
    const link = chart.locator('path[data-target="b"]');
    const undo = chart.getByRole('button', { name: 'Undo', exact: true });
    await bar.click();
    await expect(from).toBeVisible();
    await bar.scrollIntoViewIfNeeded();
    const a = (await from.boundingBox())!;
    const x = a.x + a.width / 2, y = a.y + a.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(to).toBeVisible();
    const b = (await to.boundingBox())!;
    const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
    await page.mouse.move(x, y + 24, { steps: 3 });
    await expect(draft).toHaveAttribute('d', /^M/);
    const first = await draft.getAttribute('d');
    await page.mouse.move(tx, ty, { steps: 5 });
    await expect(draft).not.toHaveAttribute('d', first!);
    await expect(draft).toHaveCount(1);
    await expect(undo).toBeDisabled();
    await expect(link).toHaveCount(0);
    await page.mouse.up();
    await expect(draft).toHaveCount(0);
    await expect(link).toHaveCount(1);
    await expectDates(target, '2026-06-03');
    await expect(chart.locator('[data-part="inspector"]')).toContainText('Finish to start');
    await undo.click();
    await expect(link).toHaveCount(0);
    await expectDates(target, '2026-06-01');
    await expect(undo).toBeDisabled();
    await chart.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(link).toHaveCount(1);
});

test('keyboard dependencies cancel, reject duplicate pairs and cycles and preserve the source', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-source pdx-gantt');
    const bar = chart.locator('[data-task="copy"] [data-part="bar"]');
    const finish = chart.getByRole('button', { name: 'Copy · Finish', exact: true });
    const to = chart.getByRole('button', { name: 'Proofread · Start', exact: true });
    const undo = chart.getByRole('button', { name: 'Undo', exact: true });
    const save = chart.getByRole('button', { name: 'Save changes', exact: true });
    await bar.press('Enter');
    await expect(finish).toBeVisible();
    await finish.press('Enter');
    await expect(finish).toHaveAttribute('aria-pressed', 'true');
    await to.press('Escape');
    await expect(to).toHaveCount(0);
    await expect(finish).toBeFocused();
    await finish.press('Space');
    await to.press('Enter');
    await expect(chart.getByRole('alert')).toContainText(/already/i);
    await expect(undo).toBeDisabled();
    await expect(save).toBeDisabled();
    await chart.locator('[data-task="proof"] [data-part="bar"]').press('Enter');
    await chart.getByRole('button', { name: 'Proofread · Finish', exact: true }).press('Enter');
    await chart.getByRole('button', { name: 'Copy · Start', exact: true }).press('Space');
    await expect(chart.getByRole('alert')).toBeVisible();
    await expect(undo).toBeDisabled();
    await expect(save).toBeDisabled();
    await expect(chart.locator('path[data-target]')).toHaveCount(1);
});

test.describe('connect tasks on a phone', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test('two taps on compact bars and a milestone choose the boundaries', async ({ page }) => {
        const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
        await chart.evaluate(el => Object.assign(el, { dayWidth: 36, tasks: [
            { id: 'a', title: 'Plan', duration: 1 },
            { id: 'b', title: 'Ship', duration: 0, milestone: true },
        ] }));
        await chart.locator('[data-task="a"] [data-part="bar"]').tap();
        const from = chart.getByRole('button', { name: 'Plan · Start', exact: true });
        await expect(from).toBeVisible();
        await from.tap();
        const start = chart.getByRole('button', { name: 'Ship · Start', exact: true });
        const finish = chart.getByRole('button', { name: 'Ship · Finish', exact: true });
        const s = (await start.boundingBox())!, f = (await finish.boundingBox())!;
        expect(Math.min(s.width, s.height, f.width, f.height)).toBeGreaterThanOrEqual(24);
        expect(s.x + s.width <= f.x || s.y + s.height <= f.y).toBe(true);
        await finish.tap();
        await expect(chart.locator('path[data-target="b"]')).toHaveCount(1);
        await expect(chart.locator('[data-part="inspector"]')).toContainText('Start to finish');
    });
});

test('adjust the type and lag of a new source dependency as a single undoable edit', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-source pdx-gantt');
    const copy = chart.locator('[data-task="copy"] [data-part="bar"]');
    const proof = chart.locator('[data-task="proof"] [data-part="bar"]');
    const inspector = chart.locator('[data-part="inspector"]');
    await proof.click();
    await chart.getByRole('button', { name: 'Remove Copy' }).click();
    await copy.press('Enter');
    await chart.getByRole('button', { name: 'Copy · Finish', exact: true }).press('Enter');
    await chart.getByRole('button', { name: 'Proofread · Finish', exact: true }).press('Enter');
    await expectDates(proof, '2026-06-02');
    await expect(proof).toBeFocused();
    await expect(inspector).toContainText('Finish to finish');
    const edit = inspector.getByRole('button', { name: 'Edit dependency Copy' });
    await expect(edit).toBeVisible();
    await edit.click();
    const fields = inspector.getByRole('group', { name: 'Edit dependency Copy' });
    await fields.getByLabel('Link type').selectOption('SS');
    await fields.getByLabel('Lag in workdays').fill('3');
    await fields.getByRole('button', { name: 'Apply' }).click();
    await expectDates(proof, '2026-06-04');
    await expect(edit).toBeFocused();
    const undo = chart.getByRole('button', { name: 'Undo', exact: true });
    await undo.click();
    await expectDates(proof, '2026-06-02');
    await expect(inspector).toContainText('Finish to finish');
    await chart.getByRole('button', { name: 'Redo', exact: true }).click();
    await expectDates(proof, '2026-06-04');
    await chart.getByRole('button', { name: 'Save changes' }).click();
    await expect(chart.getByRole('alert')).toBeVisible();
    await chart.getByRole('button', { name: 'Retry' }).click();
    await expect(chart.getByRole('alert')).toHaveCount(0);
    await expectDates(proof, '2026-06-04');
    await expect(chart.getByRole('button', { name: 'Save changes' })).toBeDisabled();
});

test('direct links stop on cancellation, loss of edit rights and project replacement', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = chart.locator('[data-task="brief"] [data-part="bar"]');
    const from = chart.getByRole('button', { name: 'Brief · Finish', exact: true });
    await bar.click();
    await from.scrollIntoViewIfNeeded();
    const box = (await from.boundingBox())!;
    for (const action of ['cancel', 'escape', 'readonly', 'replace']) {
        await page.mouse.move(box.x + 13, box.y + 13);
        await page.mouse.down();
        await page.mouse.move(box.x + 50, box.y + 60, { steps: 4 });
        await expect(chart.locator('[data-proposal]')).toHaveCount(1);
        if (action === 'cancel') await chart.locator('[data-part="viewport"]').dispatchEvent('pointercancel', { pointerId: 1 });
        if (action === 'escape') await page.keyboard.press('Escape');
        if (action === 'readonly') await chart.evaluate(el => Object.assign(el, { editable: false }));
        if (action === 'replace') await chart.evaluate(el => Object.assign(el, { tasks: [{ id: 'a', title: 'New plan', duration: 1 }] }));
        await expect(chart.locator('[data-proposal]')).toHaveCount(0);
        await page.mouse.up();
        if (action === 'readonly') {
            await expect(chart.locator('[data-end]')).toHaveCount(0);
            await chart.evaluate(el => Object.assign(el, { editable: true }));
        }
        await expect(chart.locator('[data-end][aria-pressed=true]')).toHaveCount(0);
        await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    }
    await expect(chart.locator('[data-part="bar"]')).toHaveAccessibleName(/New plan/);
});

test('the first endpoint leaves the label readable even on the first day of the calendar', async ({ page }) => {
    const row = page.locator('app-demo-comp-gantt-basic [data-task="brief"]');
    const label = row.locator('[data-part="bar"] span').first();
    await label.click();
    const handle = row.locator('[data-end="S"]');
    await expect(handle).toBeVisible();
    const h = (await handle.boundingBox())!;
    const l = (await label.boundingBox())!;
    expect(l.x - h.x - h.width / 2).toBeGreaterThanOrEqual(9);
});

test('selecting a one-day bar keeps its width, the visible progress and the scroll extent', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => Object.assign(el, {
        dayWidth: 36, tasks: [
            { id: 'a', title: 'Review', duration: 1, earliest: '2026-06-16' },
            { id: 'b', title: 'Develop', duration: 5, progress: 50 },
        ],
    }));
    const port = chart.locator('[data-part="viewport"]');
    const bar = chart.locator('[data-task="a"] [data-part="bar"]');
    const wide = chart.locator('[data-task="b"] [data-part="bar"]');
    const width = (await bar.boundingBox())!.width;
    const extent = await port.evaluate(el => el.scrollWidth);
    await bar.click();
    await expect(chart.locator('[data-end]')).toHaveCount(2);
    expect((await bar.boundingBox())!.width).toBe(width);
    expect(await port.evaluate(el => el.scrollWidth)).toBe(extent);
    await wide.press('Enter');
    await expect(wide.getByText('50%')).toBeVisible();
});

test('start to start survives a virtual window change with fewer than 50 mounted handles', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => Object.assign(el, {
        tasks: Array.from({ length: 10000 }, (_, i) => ({
            id: String(i), title: 'Task ' + i, duration: 1, earliest: i === 0 ? '2026-06-02' : '2026-06-01',
        })),
    }));
    const port = chart.locator('[data-part="viewport"]');
    await chart.locator('[data-task="0"] [data-part="bar"]').press('Enter');
    await chart.getByRole('button', { name: 'Task 0 · Start', exact: true }).press('Enter');
    await port.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const target = chart.getByRole('button', { name: 'Task 9999 · Start', exact: true });
    await expect(target).toBeVisible();
    await expect(chart.locator('[data-task="0"]')).toHaveCount(0);
    // Let a virtualizer add its overscan rows before counting what it mounted.
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    expect(await chart.locator('[data-end]').count()).toBeLessThan(50);
    await target.press('Enter');
    await expectDates(chart.locator('[data-task="9999"] [data-part="bar"]'), '2026-06-02');
    await expect(chart.locator('[data-part="inspector"]')).toContainText('Start to start');
});

test('arming one chart never steals Escape or focus from a different project', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const remote = page.locator('app-demo-comp-gantt-source pdx-gantt');
    await chart.locator('[data-task="brief"] [data-part="bar"]').press('Enter');
    const from = chart.getByRole('button', { name: 'Brief · Finish', exact: true });
    await from.press('Enter');
    await expect(from).toHaveAttribute('aria-pressed', 'true');
    const other = remote.locator('[data-task="copy"] [data-part="bar"]');
    await other.click();
    await other.press('Escape');
    await expect(other).toBeFocused();
    await expect(from).toHaveAttribute('aria-pressed', 'false');
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('invalid lag preserves the previous link and the draft, Escape discards only the draft', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = chart.locator('[data-task="build"] [data-part="bar"]');
    await bar.press('Enter');
    const edit = chart.getByRole('button', { name: 'Edit dependency Design' });
    await edit.click();
    const fields = chart.getByRole('group', { name: 'Edit dependency Design' });
    await expect(fields.getByLabel('Link type')).toHaveValue('SS');
    const lag = fields.getByLabel('Lag in workdays');
    await expect(lag).toHaveValue('1');
    await lag.fill('50');
    await lag.press('Enter');
    await expect(chart.getByRole('alert')).toBeVisible();
    await expect(lag).toHaveValue('50');
    await expectDates(bar, '2026-06-04');
    await lag.press('Escape');
    await expect(edit).toBeFocused();
    await expect(fields).toHaveCount(0);
    await expect(chart.getByRole('alert')).toHaveCount(0);
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

for (const dir of ['ltr', 'rtl']) test('resizing the finish tracks only finish links and commits once in ' + dir, async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate((el, direction) => {
        el.setAttribute('dir', direction);
        Object.assign(el, { dayWidth: 48, tasks: [
            { id: 'p', title: 'Prep', duration: 3 },
            { id: 'a', title: 'Build', duration: 2, links: [{ from: 'p', type: 'FF' }] },
            { id: 'b', title: 'Ship', duration: 1, after: ['a'] },
            { id: 'c', title: 'QA', duration: 2, links: [{ from: 'a', type: 'SS' }] },
        ] });
    }, dir);
    const bar = chart.locator('[data-task="a"] [data-part="bar"]');
    const ship = chart.locator('[data-task="b"] [data-part="bar"]');
    const undo = chart.getByRole('button', { name: 'Undo', exact: true });
    const slider = chart.getByRole('slider', { name: 'Build · Workdays' });
    await bar.click();
    await expect(slider).toBeVisible();
    await slider.scrollIntoViewIfNeeded();
    const before = (await bar.boundingBox())!;
    const b = (await slider.boundingBox())!;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const link = (id: string) => chart.locator('path[data-target="' + id + '"]');
    const ends = async () => Promise.all(['a', 'b', 'c'].map(id => link(id).getAttribute('d')));
    const original = await ends();
    const dx = dir === 'rtl' ? -48 : 48;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 4 });
    await expect(slider).toHaveAttribute('aria-valuenow', '3');
    await expect(chart.locator('[data-part="preview"]')).toContainText(await localDate(chart, '2026-06-04'));
    const rect = (await bar.boundingBox())!;
    expect(rect.width - before.width).toBeCloseTo(48, 0);
    expect(rect.x - before.x).toBeCloseTo(dir === 'rtl' ? -48 : 0, 0);
    const current = await ends();
    expect(current[0]).not.toBe(original[0]);
    expect(current[1]).not.toBe(original[1]);
    expect(current[2]).toBe(original[2]);
    await expect(undo).toBeDisabled();
    await page.mouse.up();
    await expectDates(bar, '2026-06-02.*2026-06-04');
    await expectDates(ship, '2026-06-05');
    await undo.click();
    await expectDates(bar, '2026-06-02.*2026-06-03');
    await expect(undo).toBeDisabled();
    await chart.getByRole('button', { name: 'Redo', exact: true }).click();
    await expectDates(ship, '2026-06-05');
});

test('progress previews without moving dates and Escape restores both the fill and source', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-source pdx-gantt');
    const bar = chart.locator('[data-task="copy"] [data-part="bar"]');
    const saved = chart.getByRole('button', { name: 'Save changes', exact: true });
    const track = chart.getByRole('slider', { name: 'Copy · Progress' });
    await bar.click();
    await expect(track).toBeVisible();
    await track.scrollIntoViewIfNeeded();
    const line = chart.locator('path[data-target="proof"]');
    const original = await line.getAttribute('d');
    const b = (await track.boundingBox())!;
    const width = (await bar.boundingBox())!.width;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const fill = () => bar.evaluate(el => parseFloat(getComputedStyle(el, '::after').width));
    const first = await fill();
    for (const cancel of [true, false]) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + width / 2, y, { steps: 6 });
        await expect(track).toHaveAttribute('aria-valuenow', '80');
        await expect(chart.locator('[data-part="preview"]')).toContainText('80%');
        expect(await fill()).toBeGreaterThan(first * 2);
        await expect(saved).toBeDisabled();
        expect(await line.getAttribute('d')).toBe(original);
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
        if (cancel) {
            await expect(track).toHaveAttribute('aria-valuenow', '30');
            expect(await fill()).toBeCloseTo(first, 1);
            await expect(saved).toBeDisabled();
        }
    }
    await expect(saved).toBeEnabled();
    await expectDates(bar, '80%.*2026-06-01.*2026-06-02');
    await chart.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(saved).toBeDisabled();
    await expect(track).toHaveAttribute('aria-valuenow', '30');
});

test('keyboard handles stop at the dependency bounds and respect RTL', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => {
        el.setAttribute('dir', 'rtl');
        Object.assign(el, { tasks: [
            { id: 'a', title: 'Design', duration: 2, progress: 10 },
            { id: 'b', title: 'Review', duration: 2, after: ['a'], latestFinish: '2026-06-05' },
            { id: 'm', title: 'Gate', duration: 0, milestone: true },
        ] });
    });
    await chart.locator('[data-task="a"] [data-part="bar"]').press('Enter');
    const length = chart.getByRole('slider', { name: 'Design · Workdays' });
    await expect(length).toHaveAttribute('aria-valuemax', '3');
    await length.press('ArrowLeft');
    await expect(length).toHaveAttribute('aria-valuenow', '3');
    await expect(length).toBeFocused();
    await length.press('ArrowLeft');
    await chart.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(length).toHaveAttribute('aria-valuenow', '2');
    const progress = chart.getByRole('slider', { name: 'Design · Progress' });
    await progress.press('End');
    await expect(progress).toHaveAttribute('aria-valuenow', '100');
    await progress.press('ArrowRight');
    await expect(progress).toHaveAttribute('aria-valuenow', '99');
    await progress.press('Home');
    await expect(progress).toHaveAttribute('aria-valuenow', '0');
    await chart.locator('[data-task="m"] [data-part="bar"]').press('Enter');
    await expect(chart.getByRole('slider')).toHaveCount(0);
    await chart.evaluate(el => Object.assign(el, { editable: false }));
    await chart.locator('[data-task="a"] [data-part="bar"]').press('Enter');
    await expect(chart.getByRole('slider')).toHaveCount(0);
});

test('duration drag clamps at a downstream deadline and refuses the invalid drop', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => Object.assign(el, { dayWidth: 48, tasks: [
        { id: 'a', title: 'Prep', duration: 2 },
        { id: 'b', title: 'Ship', duration: 1, latestFinish: '2026-06-04', after: ['a'] },
    ] }));
    await chart.locator('[data-task="a"] [data-part="bar"]').click();
    const length = chart.getByRole('slider', { name: 'Prep · Workdays' });
    await length.scrollIntoViewIfNeeded();
    const b = (await length.boundingBox())!;
    await page.mouse.move(b.x + 13, b.y + 13);
    await page.mouse.down();
    await page.mouse.move(b.x + 109, b.y + 13, { steps: 4 });
    await expect(length).toHaveAttribute('aria-valuenow', '3');
    await expect(chart.locator('[data-part="preview"]')).toContainText(/dependent/i);
    await page.mouse.up();
    await expect(chart.getByRole('alert')).toContainText(/dependent/i);
    await expect(length).toHaveAttribute('aria-valuenow', '2');
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test.describe('adjust a task on a phone', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    for (const dir of ['ltr', 'rtl']) test('four distinct targets at both calendar edges in ' + dir, async ({ page }) => {
        const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
        await chart.evaluate((el, direction) => {
            el.setAttribute('dir', direction);
            Object.assign(el, { dayWidth: 36, tasks: [
                { id: 'a', title: 'Start', duration: 1, progress: 0 },
                { id: 'b', title: 'Last', duration: 1, progress: 100, earliest: '2026-06-16' },
            ] });
        }, dir);
        const port = chart.locator('[data-part="viewport"]');
        const extent = await port.evaluate(el => el.scrollWidth);
        for (const id of ['a', 'b']) {
            const row = chart.locator('[data-task="' + id + '"]');
            const bar = row.locator('[data-part="bar"]');
            await bar.tap();
            const handles = row.locator('[data-adjust],[data-end]');
            await expect(handles).toHaveCount(4);
            expect(await port.evaluate(el => el.scrollWidth)).toBe(extent);
            const boxes = await handles.evaluateAll(nodes => nodes.map(n => {
                const b = n.getBoundingClientRect();
                return { x: b.left, y: b.top, w: b.width, h: b.height,
                    hit: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === n };
            }));
            for (const [i, a] of boxes.entries()) {
                expect(a.hit).toBe(true);
                expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(24);
                for (const b of boxes.slice(i + 1)) {
                    expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
                }
            }
        }
    });

    test('a touch progress thumb in RTL cancels without writing and then saves the release', async ({ page }) => {
        const chart = page.locator('app-demo-comp-gantt-source pdx-gantt');
        await chart.evaluate(el => el.setAttribute('dir', 'rtl'));
        const bar = chart.locator('[data-task="copy"] [data-part="bar"]');
        await bar.tap();
        const slider = chart.getByRole('slider', { name: 'Copy · Progress' });
        await slider.scrollIntoViewIfNeeded();
        const b = (await slider.boundingBox())!;
        const x = b.x + b.width / 2, y = b.y + b.height / 2;
        const w = (await bar.boundingBox())!.width;
        const session = await page.context().newCDPSession(page);
        try {
            for (const action of ['touchCancel', 'touchEnd'] as const) {
                await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
                await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - w / 2, y }] });
                await expect(slider).toHaveAttribute('aria-valuenow', '80');
                await session.send('Input.dispatchTouchEvent', { type: action, touchPoints: [] });
                if (action === 'touchCancel') {
                    await expect(slider).toHaveAttribute('aria-valuenow', '30');
                    await expect(chart.getByRole('button', { name: 'Save changes' })).toBeDisabled();
                }
            }
        } finally {
            await session.detach();
        }
        await expect(bar).toHaveAccessibleName(/80%/);
        await expect(chart.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    });
});

test('unmounting the grabbed row cancels the gesture and resets the pointer session', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => Object.assign(el, {
        tasks: Array.from({ length: 100 }, (_, i) => ({ id: String(i), title: 'Row ' + i, duration: 2 })),
    }));
    const port = chart.locator('[data-part="viewport"]');
    const first = chart.locator('[data-task="0"] [data-part="bar"]');
    const next = chart.locator('[data-task="99"] [data-part="bar"]');
    await first.click();
    const length = chart.getByRole('slider', { name: 'Row 0 · Workdays' });
    await length.scrollIntoViewIfNeeded();
    const b = (await length.boundingBox())!;
    await page.mouse.move(b.x + 13, b.y + 13);
    await page.mouse.down();
    await page.mouse.move(b.x + 85, b.y + 13, { steps: 4 });
    await expect(length).toHaveAttribute('aria-valuenow', '3');
    await port.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(first).toHaveCount(0);
    await page.mouse.up();
    await expect(chart.locator('[data-part="preview"]')).toHaveCount(0);
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await next.press('Alt+ArrowRight');
    await expectDates(next, '2026-06-02');
});

test('the progress label keeps its position while changing duration', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const bar = chart.locator('[data-task="brief"] [data-part="bar"]');
    await bar.click();
    const length = chart.getByRole('slider', { name: 'Brief · Workdays' });
    await length.scrollIntoViewIfNeeded();
    const b = (await length.boundingBox())!;
    const label = bar.getByText('85%');
    const inset = async () => {
        const a = (await label.boundingBox())!, r = (await bar.boundingBox())!;
        return r.x + r.width - a.x - a.width;
    };
    const before = await inset();
    await page.mouse.move(b.x + 13, b.y + 13);
    await page.mouse.down();
    await page.mouse.move(b.x + 85, b.y + 13);
    await expect(length).toHaveAttribute('aria-valuenow', '3');
    expect(await inset()).toBeCloseTo(before, 0);
    await page.mouse.up();
});

test('pressing the progress grip without movement preserves imported fractional completion', async ({ page }) => {
    const chart = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    await chart.evaluate(el => Object.assign(el, { tasks: [{ id: 'a', title: 'Prep', duration: 3, progress: 12.5 }] }));
    await chart.locator('[data-part="bar"]').click();
    const progress = chart.getByRole('slider', { name: 'Prep · Progress' });
    await progress.click();
    await expect(progress).toHaveAttribute('aria-valuenow', '12.5');
    await expect(chart.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('a project row grip previews a branch move, keeps dates and supports Escape, undo and keyboard', async ({ page }) => {
    const g = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const order = () => g.locator('[data-task]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-task')));
    const dates = () => g.locator('[data-part=bar]').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')).sort());
    const grip = g.getByRole('button', { name: 'Reorder Brief', exact: true });
    const target = g.getByRole('button', { name: 'Reorder Review', exact: true });
    await expect(grip).toBeVisible();
    await g.scrollIntoViewIfNeeded();
    const before = await dates();
    const initial = ['brief', 'design', 'build', 'review', 'ship'];
    const moved = ['review', 'brief', 'design', 'build', 'ship'];
    for (const cancel of [true, false]) {
        const a = (await grip.boundingBox())!, b = (await target.boundingBox())!;
        await page.mouse.move(a.x + 12, a.y + 12);
        await page.mouse.down();
        await page.mouse.move(b.x + 12, b.y + b.height - 2, { steps: 4 });
        await expect(g.locator('[data-row-drop]')).toBeVisible();
        // A preview that reordered the rows would do it a frame later: give it two before reading.
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        expect(await order()).toEqual(initial);
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(g.locator('[data-row-drop]')).toHaveCount(0);
        await expect.poll(order).toEqual(cancel ? initial : moved);
    }
    expect(await dates()).toEqual(before);
    await g.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(order).toEqual(initial);
    await grip.press('ArrowDown');
    await expect.poll(order).toEqual(moved);
    await expect(grip).toBeFocused();
    await grip.press('Home');
    await expect.poll(order).toEqual(initial);
    expect(await dates()).toEqual(before);
    await g.evaluate(el => Object.assign(el, { reorderable: false }));
    await expect(grip).toHaveCount(0);
});

test('project row grips change a parent only on request, including collapsed targets and moving to root', async ({ page }) => {
    const g = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const grip = (title: string) => g.getByRole('button', { name: 'Reorder ' + title, exact: true });
    const ids = () => g.locator('[data-task]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-task')));
    await grip('Brief').click();
    const panel = g.locator('[data-part=inspector]');
    const parent = panel.getByRole('combobox', { name: 'New parent', exact: true });
    await expect(parent).toBeVisible();
    await expect(parent.locator('option[value="build"]')).toHaveCount(0);
    await g.locator('[data-task=brief] [aria-expanded]').click();
    await grip('Review').click();
    await parent.selectOption('brief');
    await panel.getByRole('button', { name: 'Change parent' }).click();
    await expect(g.locator('[data-task=brief] [aria-expanded]')).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(ids).toEqual(['brief', 'design', 'build', 'review', 'ship']);
    await panel.getByRole('button', { name: 'Move row up' }).click();
    await expect.poll(ids).toEqual(['brief', 'design', 'review', 'build', 'ship']);
    await parent.selectOption('');
    await panel.getByRole('button', { name: 'Change parent' }).click();
    await expect.poll(ids).toEqual(['brief', 'design', 'build', 'ship', 'review']);
    await g.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(ids).toEqual(['brief', 'design', 'review', 'build', 'ship']);
});

test('a project row grip writes a single DataSource rank that survives save failure and retry', async ({ page }) => {
    const g = page.locator('app-demo-comp-gantt-source pdx-gantt');
    const grip = g.getByRole('button', { name: 'Reorder Proofread' });
    const first = g.locator('[data-task]').first();
    await grip.press('ArrowUp');
    await expect(first).toHaveAttribute('data-task', 'proof');
    const changes = () => g.evaluate(el => (el as HTMLElement & { source: { changes(): { updated: { id: string; order: number }[] } } }).source.changes().updated);
    expect(await changes()).toMatchObject([{ id: 'proof', order: -1 }]);
    await g.getByRole('button', { name: 'Undo' }).click();
    await expect(first).toHaveAttribute('data-task', 'copy');
    await g.getByRole('button', { name: 'Redo' }).click();
    await g.getByRole('button', { name: 'Save changes' }).click();
    await g.getByRole('button', { name: 'Retry' }).click();
    await expect(g.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    await expect(first).toHaveAttribute('data-task', 'proof');
    expect(await changes()).toEqual([]);
});

test('the project row grip follows a virtual window and cancels when a source changes', async ({ page }) => {
    const g = page.locator('app-demo-comp-gantt-basic pdx-gantt');
    const port = g.locator('[data-part=viewport]');
    await g.evaluate(el => Object.assign(el, { maxHeight: 280, tasks: Array.from({ length: 10000 },
        (_, i) => ({ id: 'a' + i, title: 'Row ' + i, duration: 1 })) }));
    const first = g.getByRole('button', { name: 'Reorder Row 0', exact: true });
    await first.press('End');
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
    await expect(g.locator('[data-task=a0]')).toHaveAttribute('aria-rowindex', '10001');
    await first.press('Home');
    await expect(first).toBeInViewport();
    const box = (await first.boundingBox())!;
    const viewport = (await port.boundingBox())!;
    await page.mouse.move(box.x + 12, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + 12, viewport.y + viewport.height - 9);
    await expect.poll(() => port.evaluate(el => el.scrollTop)).toBeGreaterThan(600);
    await expect(first).toHaveCount(0);
    await page.mouse.move(box.x + 12, viewport.y + 122);
    await expect(g.locator('[data-row-drop]')).toBeVisible();
    await g.evaluate(el => Object.assign(el, { tasks: [{ id: 'new', title: 'New project', duration: 1 }] }));
    await expect(g.locator('[data-row-drop]')).toHaveCount(0);
    await page.mouse.up();
    await expect(g.locator('[data-task]')).toHaveCount(1);
    await expect(g.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test.describe('mobile project row grips', () => {
    test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
    test('reorder by touch in RTL while retaining readable titles', async ({ page }) => {
        const g = page.locator('app-demo-comp-gantt-basic pdx-gantt');
        await g.evaluate(el => { el.setAttribute('dir', 'rtl'); });
        await g.scrollIntoViewIfNeeded();
        const grip = (title: string) => g.getByRole('button', { name: 'Reorder ' + title, exact: true });
        const from = (await grip('Build').boundingBox())!;
        const to = (await grip('Design').boundingBox())!;
        const title = await g.locator('[data-task=brief] .pdx-gantt-title').boundingBox();
        expect(title!.width).toBeGreaterThanOrEqual(40);
        expect(from.width).toBeGreaterThanOrEqual(24);
        const client = await page.context().newCDPSession(page);
        try {
            for (const cancel of [true, false]) {
                await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x + 12, y: from.y + 14 }] });
                await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: to.x + 12, y: to.y + 5 }] });
                await expect(g.locator('[data-row-drop]')).toBeVisible();
                await client.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
                // The drop marker going away shows the gesture ended; the unchanged row index after a
                // cancel holds at once, so it is read two frames later, when a wrong move would show.
                await expect(g.locator('[data-row-drop]')).toHaveCount(0);
                await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
                await expect(g.locator('[data-task=build]')).toHaveAttribute('aria-rowindex', cancel ? '4' : '3');
            }
        } finally { await client.detach(); }
    });
});
