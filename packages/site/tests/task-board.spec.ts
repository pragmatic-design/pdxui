import { test, expect, hydrated, type Locator, type Page } from './fixture';

async function boardReady(page: Page) {
    await hydrated(page);
    const demo = page.locator('app-demo-comp-kanban-card');
    await expect(demo.getByRole('button', { name: 'Board settings' })).toBeVisible();
    await expect(demo.locator('[data-part=card]').first()).toBeVisible();
}

async function settings(demo: Locator, label: string) {
    const trigger = demo.getByRole('button', { name: 'Board settings' });
    await trigger.click();
    await demo.getByRole('switch', { name: label }).click();
    await trigger.click();
}

async function openColumns(demo: Locator) {
    await demo.getByRole('button', { name: 'Columns', exact: true }).click();
    await expect(demo.getByRole('dialog', { name: 'Columns' })).toBeVisible();
}

async function openTask(demo: Locator) {
    await demo.getByRole('button', { name: 'New task', exact: true }).click();
    await expect(demo.getByRole('dialog', { name: 'New task' })).toBeVisible();
}

test.use({ hasTouch: true });
test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-kanban', { waitUntil: 'domcontentloaded' });
    await boardReady(page);
});

test('closing a different lane preserves the current task destination', async ({ page }) => {
    const board = page.locator('app-demo-comp-kanban-card pdx-kanban');
    const command = (type: 'add' | 'close', label: string, key = '') =>
        board.evaluate((el, detail) => el.dispatchEvent(new CustomEvent('column-command', { detail })),
            { type, label, key, index: 0 });
    await command('add', 'QA');
    await expect(board.locator('[data-part=column] h3')).toHaveCount(4);
    const qa = await board.evaluate(el => (el as HTMLElement & { activeColumn: string }).activeColumn);
    await command('add', 'Ready');
    await expect(board.locator('[data-part=column] h3')).toHaveCount(5);
    const ready = await board.evaluate(el => (el as HTMLElement & { activeColumn: string }).activeColumn);
    expect(ready).not.toBe(qa);
    await command('close', 'QA', qa);
    await expect(board.locator('[data-part=column] h3')).toHaveText(['New', 'Open', 'Solved', 'Ready']);
    await expect(board).toHaveJSProperty('activeColumn', ready);
});

test('column edits on a phone keep cards and obey permissions, rejection and history', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    await openColumns(demo);
    const title = demo.getByRole('textbox', { name: 'Column title', exact: true });
    const lanes = demo.locator('[data-part=column] h3');
    await button('Close column').tap();
    await expect(demo.locator('p[role=status]')).toContainText('Move the cards first.');
    await title.fill('QA');
    await button('Add column').tap();
    await expect(lanes).toHaveText(['New', 'Open', 'Solved', 'QA']);
    await button('Earlier').tap();
    await expect(lanes).toHaveText(['New', 'Open', 'QA', 'Solved']);
    await demo.getByRole('textbox', { name: 'New name' }).fill('Test');
    await button('Rename').press('Enter');
    await expect(lanes.nth(2)).toHaveText('Test');
    await settings(demo, 'Simulate conflict');
    await openColumns(demo);
    await title.fill('Backlog');
    await button('Add column').tap();
    await expect(demo.locator('p[role=status]')).toContainText('Conflict');
    await expect(title).toHaveValue('Backlog');
    await expect(lanes).toHaveCount(4);
    await button('Close column').tap();
    await expect(demo.locator('p[role=status]')).toContainText('Conflict');
    await expect(lanes.nth(2)).toHaveText('Test');
    await settings(demo, 'Simulate conflict');
    await openColumns(demo);
    await button('Close column').tap();
    await expect(lanes).toHaveCount(3);
    await button('Undo').tap();
    await expect(lanes.nth(2)).toHaveText('Test');
    await button('Redo').tap();
    await expect(lanes).toHaveCount(3);
    await settings(demo, 'Manage board');
    await expect(button('Columns')).toBeDisabled();
    await expect(button('New task')).toBeDisabled();
    await expect(demo.locator('[data-part=moveButton]').first()).toBeDisabled();
    await settings(demo, 'Compact cards');
    await expect(demo.locator('pdx-badge')).toHaveCount(0);
    await expect(demo.locator('[data-part=card]')).toHaveCount(3);
    expect(await demo.locator('pdx-toolbar').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('a refused move never enters undo, a committed move enters exactly once', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    const card = demo.locator('[data-key="SUP-101"]');
    const undo = demo.getByRole('button', { name: 'Undo', exact: true });
    await card.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await expect(demo.locator('p[role=status]')).toContainText('limit');
    await expect(undo).toBeDisabled();
    await card.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await expect(demo.locator('[data-column=solved] [data-key="SUP-101"]')).toBeVisible();
    await undo.click();
    await expect(demo.locator('[data-column=new] [data-key="SUP-101"]')).toBeVisible();
    await expect(undo).toBeDisabled();
});

test('adding a lane reveals it on a phone and keeps the editor on that lane', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const demo = page.locator('app-demo-comp-kanban-card');
    await openColumns(demo);
    const title = demo.getByRole('textbox', { name: 'Column title', exact: true });
    await title.fill('Release');
    await demo.getByRole('button', { name: 'Add column' }).click();
    const added = demo.getByRole('heading', { name: 'Release' });
    await expect(added).toBeInViewport({ ratio: 0.9 });
    await expect(demo.locator('[data-column="lane-1"] [data-part=header]')).toBeInViewport({ ratio: 0.95 });
    await expect(demo.getByRole('combobox', { name: 'Column' })).toContainText('Release');
    await demo.getByRole('textbox', { name: 'New name' }).fill('Deploy');
    await demo.getByRole('button', { name: 'Rename' }).click();
    await expect(demo.getByRole('heading', { name: 'Deploy' })).toBeInViewport({ ratio: 0.9 });
});

test('the board toolbar uses PDX controls and follows the selected column', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    await expect(demo.locator('pdx-toolbar pdx-button')).toHaveCount(5);
    await openColumns(demo);
    const editor = demo.getByRole('dialog', { name: 'Columns' });
    await expect(editor.locator('pdx-select')).toHaveCount(1);
    await expect(editor.locator('pdx-input')).toHaveCount(2);
    await expect(editor.locator('pdx-button')).toHaveCount(5);
    await expect(demo.locator('.settings > pdx-switch')).toHaveCount(5);
    await expect(demo.locator('details.sound pdx-switch')).toHaveCount(1);
    await expect(demo.locator('pdx-switch')).toHaveCount(6);
    await demo.getByRole('combobox', { name: 'Column' }).click();
    await page.getByRole('option', { name: 'Solved', exact: true }).click();
    await demo.getByRole('button', { name: 'Earlier', exact: true }).click();
    await expect(demo.locator('[data-part=column] h3')).toHaveText(['New', 'Solved', 'Open']);
    await demo.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(demo.locator('[data-part=column] h3')).toHaveText(['New', 'Open', 'Solved']);
    await settings(demo, 'Reorder columns');
    await openColumns(demo);
    await expect(editor.getByRole('button', { name: 'Earlier' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Later' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Rename' })).toBeVisible();
    await expect(editor.getByRole('button', { name: 'Add column' })).toBeVisible();
});

test('create a task in the selected lane and undo it without losing a rejected draft', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    await openTask(demo);
    const subject = demo.getByRole('textbox', { name: 'Task title' });
    const add = demo.getByRole('button', { name: 'Add task', exact: true });
    const task = demo.locator('[data-part=card]').filter({ hasText: 'Review release' });
    await demo.getByRole('combobox', { name: 'Column' }).click();
    await page.getByRole('option', { name: 'Open', exact: true }).click();
    await subject.fill('Review release');
    await add.click();
    await expect(demo.locator('p[role=status]')).toContainText('limit');
    await expect(task).toHaveCount(0);
    await demo.getByRole('combobox', { name: 'Column' }).click();
    await page.getByRole('option', { name: 'Solved', exact: true }).click();
    await settings(demo, 'Simulate conflict');
    await openTask(demo);
    await add.click();
    await expect(demo.locator('p[role=status]')).toContainText('Conflict');
    await expect(task).toHaveCount(0);
    await expect(subject).toHaveValue('Review release');
    await settings(demo, 'Simulate conflict');
    await openTask(demo);
    await add.click();
    await expect(demo.locator('[data-column=solved]')).toContainText('Review release');
    await expect(subject).toHaveCount(0);
    await openTask(demo);
    await expect(subject).toHaveValue('');
    await demo.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(task).toHaveCount(0);
    await demo.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(task).toHaveCount(1);
});

test('rich cards show their actual priorities, and the initial lanes fit a desktop demo', async ({ page }) => {
    await page.setViewportSize({ width: 1250, height: 820 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const board = demo.locator('.pdx-kanban');
    await expect(demo.locator('[data-key="SUP-101"] pdx-badge')).toBeVisible();
    await expect(demo.locator('pdx-badge')).toHaveText(['high', 'high', 'low']);
    expect(await board.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await settings(demo, 'Compact cards');
    await expect(demo.locator('pdx-badge')).toHaveCount(0);
    await settings(demo, 'Compact cards');
    await expect(demo.locator('pdx-badge')).toHaveText(['high', 'high', 'low']);
});

test('the task title shortcut reuses the guarded command and the saved history entry', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    await openTask(demo);
    const title = demo.getByRole('textbox', { name: 'Task title' });
    const add = demo.getByRole('button', { name: 'Add task', exact: true });
    const created = demo.locator('[data-part=card]').filter({ hasText: 'Review translation' });
    await expect(add).toBeDisabled();
    await title.fill('Review translation');
    await expect(add).toBeEnabled();
    await settings(demo, 'Simulate conflict');
    await openTask(demo);
    await title.press('Control+Enter');
    await expect(demo.locator('p[role=status]')).toContainText('Conflict');
    await expect(created).toHaveCount(0);
    await expect(title).toHaveValue('Review translation');
    await settings(demo, 'Simulate conflict');
    await openTask(demo);
    await title.press('Meta+Enter');
    await expect(created).toHaveCount(1);
    await expect(title).toHaveCount(0);
    await openTask(demo);
    await expect(add).toBeDisabled();
    await demo.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(created).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('the optional toolbar stays compact and restores focus from its column popover', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const bar = demo.getByRole('toolbar', { name: 'Board actions' });
    await expect(bar).toBeVisible();
    await expect(demo.getByRole('textbox')).toHaveCount(0);
    await expect(demo.getByRole('switch')).toHaveCount(0);
    await expect(page.locator('app-demo-comp-kanban-basic pdx-toolbar')).toHaveCount(0);
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        expect(await bar.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        expect((await bar.boundingBox())!.height).toBeLessThan(65);
        const heights = await bar.locator('button').evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().height));
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
        const trigger = bar.getByRole('button', { name: 'Columns' });
        await trigger.press('Enter');
        const panel = demo.getByRole('dialog', { name: 'Columns', exact: true });
        await expect(panel).toBeVisible();
        await expect(panel).toBeInViewport({ ratio: 0.97 });
        expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(trigger).toBeFocused();
    }
});

test('dragging a header commits one column command in either direction and respects board settings', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const headers = demo.locator('[data-part=column] h3');
    const lane = (key: string) => demo.locator(`[data-column="${key}"] [data-part=header]`);
    const undo = demo.getByRole('button', { name: 'Undo', exact: true });
    const initial = ['New', 'Open', 'Solved'];
    await demo.getByRole('toolbar').scrollIntoViewIfNeeded();
    await expect(lane('new')).toHaveCSS('cursor', 'grab');
    async function drag(from: string, to: string, cancel = false) {
        const a = (await lane(from).boundingBox())!;
        const b = (await lane(to).boundingBox())!;
        await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
        await page.mouse.down();
        await page.mouse.move(b.x + b.width * (a.x < b.x ? 0.8 : 0.2), b.y + b.height / 2, { steps: 8 });
        if (cancel) {
            const ghost = page.locator('body > .pdx-kanban-header');
            await expect(ghost).toBeVisible();
            expect(await ghost.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
            await page.keyboard.press('Escape');
            await expect(ghost).toHaveCount(0);
        }
        await page.mouse.up();
    }
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        await drag('new', 'solved', true);
        await expect(headers).toHaveText(initial);
        await expect(undo).toBeDisabled();
        await drag('new', 'solved');
        await expect(headers).toHaveText(['Open', 'Solved', 'New']);
        await expect(demo.locator('[data-column=new] [data-key="SUP-101"]')).toBeVisible();
        await undo.click();
        await expect(headers).toHaveText(initial);
        await expect(undo).toBeDisabled();
        await drag('solved', 'new');
        await expect(headers).toHaveText(['Solved', 'New', 'Open']);
        await undo.click();
        await expect(headers).toHaveText(initial);
        await openColumns(demo);
        const dialog = demo.getByRole('dialog', { name: 'Columns', exact: true });
        expect((await dialog.boundingBox())!.width).toBeGreaterThan(340);
        for (const name of ['Earlier', 'Later', 'Close column', 'Rename', 'Add column']) {
            const button = dialog.getByRole('button', { name, exact: true });
            await expect(button.locator('pdx-icon')).toBeVisible();
            await expect(button.locator('..')).toHaveAttribute('title', name);
        }
        const arrow = dialog.getByRole('button', { name: 'Earlier' }).locator('pdx-icon');
        expect(await arrow.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a)).toBe(dir === 'rtl' ? -1 : 1);
        await page.keyboard.press('Escape');
    }
    await settings(demo, 'Simulate conflict');
    await drag('new', 'solved');
    await expect(demo.locator('p[role=status]')).toContainText('Conflict');
    await expect(headers).toHaveText(initial);
    await expect(undo).toBeDisabled();
    await settings(demo, 'Simulate conflict');
    await settings(demo, 'Reorder columns');
    await expect(lane('new')).not.toHaveCSS('cursor', 'grab');
    await drag('new', 'solved');
    await expect(headers).toHaveText(initial);
    await settings(demo, 'Reorder columns');
    await settings(demo, 'Manage board');
    await expect(lane('new')).not.toHaveCSS('cursor', 'grab');
    await drag('new', 'solved');
    await expect(headers).toHaveText(initial);
});

test('a header can reach the last lane on a narrow board without dragging a card', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const strip = demo.locator('.pdx-kanban');
    const header = demo.locator('[data-column=new] [data-part=header]');
    await expect(header).toHaveCSS('cursor', 'grab');
    await header.scrollIntoViewIfNeeded();
    const box = (await strip.boundingBox())!;
    const start = (await header.boundingBox())!;
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 6, start.y + start.height / 2, { steps: 10 });
    await expect(demo.locator('[data-column=solved]')).toHaveAttribute('data-insert', 'end');
    await expect(page.locator('body > .pdx-kanban-preview')).toBeInViewport({ ratio: 0.99 });
    await page.mouse.up();
    await expect(demo.locator('[data-part=column] h3')).toHaveText(['Open', 'Solved', 'New']);
    await expect(strip.locator('[data-insert], [data-dragging]')).toHaveCount(0);
    await expect(demo.locator('[data-column=new] [data-key="SUP-101"]')).toBeVisible();
});

test('the column preview shows the drop layout before release without cloning live cards', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const demo = page.locator('app-demo-comp-kanban-card');
    const strip = demo.locator('.pdx-kanban');
    const lane = (key: string) => strip.locator('[data-column="' + key + '"]');
    await demo.getByRole('toolbar').scrollIntoViewIfNeeded();
    await expect(lane('open').locator('h3')).toBeVisible();
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        const start = (await lane('open').boundingBox())!;
        const target = (await lane('new').boundingBox())!;
        const width = await strip.evaluate(el => el.scrollWidth);
        await page.mouse.move(start.x + start.width / 2, start.y + 20);
        await page.mouse.down();
        await page.mouse.move(target.x + target.width * (dir === 'ltr' ? 0.2 : 0.8), target.y + 20, { steps: 10 });
        const preview = page.locator('body > .pdx-kanban-header');
        await expect(preview).toContainText('Invoice shows the wrong VAT');
        await expect(preview).toContainText('Dark mode on the login page');
        await expect(preview).toHaveAttribute('aria-hidden', 'true');
        await expect(preview.locator('button, [id], pdx-dropdown-menu, [data-part=card]')).toHaveCount(0);
        await expect(lane('open')).toHaveCSS('outline-style', 'dashed');
        await expect.poll(async () => Math.abs((await lane('open').boundingBox())!.x - target.x)).toBeLessThan(1);
        await expect.poll(async () => Math.abs((await lane('new').boundingBox())!.x - start.x)).toBeLessThan(1);
        await expect.poll(async () => (await lane('open').boundingBox())!.height).toBe(start.height);
        await expect.poll(() => strip.evaluate(el => el.scrollWidth)).toBe(width);
        await expect(strip.locator('h3')).toHaveText(['New', 'Open', 'Solved']);
        await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(preview).toHaveCount(0);
        await expect(strip.locator('[data-dragging], [data-insert]')).toHaveCount(0);
        await expect.poll(async () => (await lane('open').boundingBox())!.x).toBe(start.x);
        await expect.poll(async () => (await lane('new').boundingBox())!.x).toBe(target.x);
    }
});

test('device storage protects a stale tab, keeps its draft and persists undo and redo', async ({ page, context }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    const card = (name: string) => demo.locator('[data-part=card]').filter({ hasText: name });
    await settings(demo, 'Keep on this device');
    await expect(demo.locator('p[role=status]')).toHaveText('Saved on this device.');
    const other = await context.newPage();
    await other.goto(page.url(), { waitUntil: 'domcontentloaded' });
    await boardReady(other);
    const stale = other.locator('app-demo-comp-kanban-card');
    await openTask(stale);
    const title = stale.getByRole('textbox', { name: 'Task title' });
    await title.fill('Draft in another tab');

    await openTask(demo);
    await demo.getByRole('textbox', { name: 'Task title' }).fill('Saved in first tab');
    await demo.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(card('Saved in first tab')).toHaveCount(1);
    await expect(demo.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled();

    await stale.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(stale.locator('p[role=status]')).toContainText('Conflict');
    await expect(title).toHaveValue('Draft in another tab');
    await stale.getByRole('button', { name: 'Reload board' }).click();
    await expect(stale.locator('[data-part=card]').filter({ hasText: 'Saved in first tab' })).toHaveCount(1);
    await expect(title).toHaveValue('Draft in another tab');
    await stale.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(stale.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled();
    await stale.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(stale.getByRole('button', { name: 'Redo', exact: true })).toBeEnabled();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await boardReady(page);
    await expect(card('Saved in first tab')).toHaveCount(1);
    await expect(card('Draft in another tab')).toHaveCount(0);
    await stale.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(stale.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await boardReady(page);
    await expect(card('Draft in another tab')).toHaveCount(1);
    await expect(card('Saved in first tab')).toHaveCount(1);
    await settings(demo, 'Keep on this device');
    await expect(demo.locator('p[role=status]')).toHaveText('Device copy removed.');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await boardReady(page);
    await expect(card('Draft in another tab')).toHaveCount(0);
    await other.close();
});

test('a refused device save restores the settings switch and keeps the board editable', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-card');
    await page.evaluate(() => {
        const save = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (key === 'pdx-demo:board:v1') throw new DOMException('full', 'QuotaExceededError');
            return save.call(this, key, value);
        };
    });
    await demo.getByRole('button', { name: 'Board settings' }).click();
    const toggle = demo.getByRole('switch', { name: 'Keep on this device' });
    await toggle.click();
    await expect(demo.locator('p[role=status]')).toHaveText('Could not save on this device.');
    await expect(toggle).not.toBeChecked();
    await expect(demo.getByRole('button', { name: 'New task' })).toBeEnabled();
});

test('release queue shares position and status through undo, save failure, retry and reload', async ({ page }) => {
    const demo = page.locator('app-demo-comp-kanban-source');
    const notes = demo.locator('[data-part="card"][data-key="notes"]');
    const draft = demo.locator('[data-column="draft"] [data-part="card"]');
    const ready = demo.locator('[data-column="ready"] [data-part="card"]');
    await expect(draft).toHaveText(['Migration guide', 'Release notes']);
    await notes.press('Space');
    await notes.press('ArrowUp');
    await expect(draft.first()).toHaveAttribute('data-key', 'notes');
    await expect(demo.getByRole('status')).toHaveText('1 ready · Saved');
    await notes.press('Space');
    await expect(demo.getByRole('status')).toHaveText('1 ready · Unsaved moves');
    await demo.getByRole('button', { name: 'Undo move' }).click();
    await expect(draft.last()).toHaveAttribute('data-key', 'notes');
    await demo.getByRole('button', { name: 'Redo move' }).click();
    await expect(draft.first()).toHaveAttribute('data-key', 'notes');
    const trigger = notes.getByRole('button', { name: 'Move Release notes' });
    await trigger.press('ArrowUp');
    const move = page.getByRole('menuitem', { name: 'Move to Ready' });
    await expect(move).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await move.click();
    await expect(ready.last()).toHaveAttribute('data-key', 'notes');
    await expect(notes).toBeFocused();
    await expect(demo.getByRole('status')).toHaveText('2 ready · Unsaved moves');
    await demo.getByRole('button', { name: 'Save queue' }).click();
    await expect(demo.getByRole('alert')).toContainText('Publishing was busy');
    await demo.getByRole('button', { name: 'Retry save' }).click();
    await expect(demo.getByRole('status')).toHaveText('2 ready · Saved');
    await demo.getByRole('button', { name: 'Reload queue' }).click();
    await expect(ready).toHaveText(['Newsletter', 'Release notes']);
    await expect(demo.getByRole('button', { name: 'Save queue' })).toBeDisabled();
});

test('one move menu on a phone in RTL follows the invoking card and clears on teardown', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const demo = page.locator('app-demo-comp-kanban-source');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    const trigger = demo.getByRole('button', { name: 'Move Migration guide' });
    await trigger.tap();
    const menu = page.getByRole('menu', { name: 'Move Migration guide' });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS('direction', 'rtl');
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    await menu.getByRole('menuitem', { name: 'Move to Ready' }).tap();
    await expect(demo.getByRole('status')).toHaveText('2 ready · Unsaved moves');
    await demo.getByRole('button', { name: 'Save queue' }).click();
    await demo.getByRole('button', { name: 'Discard changes' }).click();
    await expect(demo.getByRole('status')).toHaveText('1 ready · Saved');
    await trigger.tap();
    await expect(menu).toBeVisible();
    await demo.locator('pdx-kanban').evaluate(el => el.remove());
    await expect(menu).toHaveCount(0);
});
