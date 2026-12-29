import { test, expect, hydrated } from './fixture';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });

test('an action sheet keeps its footer above the home indicator and reports the chosen action', async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 40 } });
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-bottom-sheet-action-sheet');
    const trigger = demo.getByRole('button', { name: 'Show Actions' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const sheet = demo.getByRole('dialog', { name: 'Actions' });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.pdx-bottom-sheet-footer')).toHaveCSS('padding-bottom', '40px');
    const copy = sheet.getByRole('button', { name: /Copy Link/ });
    await copy.tap();
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(demo.getByRole('status')).toContainText('Copy Link');
});

test('nested dialog keeps its own footer and Escape returns focus one overlay at a time', async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 40 } });
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-bottom-sheet-stacking');
    await demo.evaluate(el => { el.setAttribute('dir', 'rtl'); el.style.setProperty('--example-token', 'sheet'); });
    const trigger = demo.getByRole('button', { name: /Open Sheet/ });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const sheet = demo.getByRole('dialog', { name: 'Nested sheet' });
    const open = sheet.getByRole('button', { name: 'Open Dialog' });
    await expect(open).toBeVisible();
    await expect(sheet.locator('.pdx-bottom-sheet-footer')).toBeHidden();
    await expect(sheet.locator('.pdx-bottom-sheet-body')).toHaveCSS('padding-bottom', '40px');
    await open.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Confirm' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('direction', 'rtl');
    await expect(dialog).toHaveCSS('--example-token', 'sheet');
    await expect.poll(() => dialog.evaluate(el => {
        const { top, bottom, left, right } = el.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth;
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
});

test('closing a child after its opener disappears still leaves focus within the parent', async ({ page }) => {
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-bottom-sheet-stacking');
    await demo.getByRole('button', { name: /Open Sheet/ }).click();
    const sheet = demo.locator('.pdx-bottom-sheet');
    await expect(sheet.getByRole('slider')).toBeFocused();
    const opener = sheet.locator('pdx-button').first();
    await opener.locator('button').click();
    const child = page.getByRole('dialog', { name: 'Confirm' });
    await expect(child).toBeVisible();
    await expect.poll(() => child.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await opener.evaluate(el => el.remove());
    await page.keyboard.press('Escape');
    await expect(child).toBeHidden();
    await expect(sheet.getByRole('slider')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
});

test('the first desktop gesture stylesheet does not retain its opening dialog', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
        const panel = document.createElement('pdx-dialog');
        Object.assign(panel, { title: 'Temporary', modal: false, draggable: true, resizable: true });
        document.body.append(panel);
        (panel as HTMLElement & { show(): void }).show();
        Object.assign(window, { firstWindow: new WeakRef(panel) });
    });
    const panel = page.getByRole('dialog', { name: 'Temporary' });
    await expect(panel).toHaveAttribute('data-pdx-transform-item');
    await page.evaluate(() => document.querySelector('body > pdx-dialog')!.remove());
    await expect(panel).toHaveCount(0);
    const cdp = await page.context().newCDPSession(page);
    try {
        await expect.poll(async () => {
            await cdp.send('HeapProfiler.collectGarbage');
            return page.evaluate(() => !!(window as Window & { firstWindow?: WeakRef<HTMLElement> }).firstWindow?.deref());
        }).toBe(false);
    } finally {
        await cdp.detach();
    }
});

test('the tools window adds a delivery detail to an unsaved note without changing the saved copy', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    await demo.getByRole('button', { name: 'Open notes' }).click();
    const notes = demo.getByRole('dialog', { name: 'Notes', exact: true });
    const field = notes.getByRole('textbox');
    await field.fill('Leave at reception.');
    await demo.getByRole('button', { name: 'Open tools' }).press('Enter');
    await demo.getByRole('button', { name: 'Add delivery time' }).click();
    const saved = demo.getByRole('status');
    await expect(saved).toContainText('No saved note');
    await expect(field).toHaveValue('Leave at reception. Delivery by 16:00.');
    await notes.getByRole('button', { name: 'Save note' }).click();
    await expect(notes).toBeHidden();
    await expect(saved).toContainText('Leave at reception. Delivery by 16:00.');
    await expect(demo.getByRole('dialog', { name: 'Tools' })).toBeVisible();
});

test('a saved window follows its corner before release and restores that size on reopening', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    const trigger = demo.getByRole('button', { name: 'Open notes' });
    await trigger.click();
    const panel = demo.getByRole('dialog', { name: 'Notes', exact: true });
    await expect(panel).toHaveAttribute('data-pdx-transform-item');
    const initial = (await panel.boundingBox())!;
    const size = () => panel.evaluate(el => [el.clientWidth, el.clientHeight]);
    const [width, height] = await size();
    const x = initial.x + initial.width - 1, y = initial.y + initial.height - 1;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 75, y + 42, { steps: 4 });
    await expect.poll(size).toEqual([width + 75, height + 42]);
    await page.mouse.up();
    await panel.focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await trigger.click();
    await expect.poll(size).toEqual([width + 75, height + 42]);
    await page.mouse.move(x + 75, y + 42);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20, { steps: 4 });
    await expect.poll(size).toEqual([width + 40, height + 20]);
    await page.mouse.up();
});

test('a saved window fits a smaller desktop and keeps its preferred bounds through mobile', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    const saved = { x: 470, y: 180, width: 900, height: 650, sized: true };
    const storage = 'pdx-dialog:showcase-notes';
    await page.evaluate(({ storage, saved }) => localStorage.setItem(storage, JSON.stringify(saved)), { storage, saved });
    await demo.getByRole('button', { name: 'Open notes' }).click();
    const panel = demo.getByRole('dialog', { name: 'Notes', exact: true });
    const frame = demo.locator('.pdx-transform-frame');
    const note = panel.getByRole('textbox');
    await note.fill('Keep this draft');
    const rect = () => panel.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
    });
    const preferred = [saved.x, saved.y, saved.width, saved.height];
    await expect.poll(rect).toEqual(preferred);
    await page.setViewportSize({ width: 800, height: 550 });
    await expect.poll(rect).toEqual([0, 0, 800, 550]);
    await expect(frame).toHaveCount(1);
    await expect.poll(() => frame.boundingBox()).toEqual({ x: 0, y: 0, width: 800, height: 550 });
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(frame).toHaveCount(0);
    await expect(panel).not.toHaveAttribute('data-pdx-transform-item');
    await expect(note).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(rect).toEqual(preferred);
    await expect(frame).toHaveCount(1);
    await expect(note).toHaveValue('Keep this draft');
    await expect(note).toBeFocused();
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storage)).toEqual(saved);
});

test('a window opened on mobile gains desktop controls and remembers a move without storage', async ({ page }) => {
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    await demo.getByRole('button', { name: 'Open tools' }).tap();
    const panel = demo.getByRole('dialog', { name: 'Tools' });
    await expect(panel).toBeVisible();
    await expect(panel).not.toHaveAttribute('data-pdx-transform-item');
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(panel).toHaveAttribute('data-pdx-transform-item');
    await panel.focus();
    await page.keyboard.press('Shift+ArrowRight');
    // The example opens at x=48. One Shift+Arrow step adds 10 CSS pixels.
    await expect.poll(async () => (await panel.boundingBox())!.x).toBeCloseTo(58, 0);
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(panel).not.toHaveAttribute('data-pdx-transform-item');
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect.poll(async () => (await panel.boundingBox())!.x).toBeCloseTo(58, 0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
});

test('a window can still move when the browser denies storage access', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.evaluate(() => {
        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() { throw new DOMException('Storage denied', 'SecurityError'); },
        });
    });
    await demo.getByRole('button', { name: 'Open notes' }).click();
    const panel = demo.getByRole('dialog', { name: 'Notes', exact: true });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-pdx-transform-item');
    const before = (await panel.boundingBox())!;
    await panel.focus();
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(async () => (await panel.boundingBox())!.x).toBeCloseTo(before.x + 10, 0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    expect(errors).toEqual([]);
});

test('two non-modal dialogs change stacking by focus and only the active one closes', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    for (const name of ['Open notes', 'Open tools']) {
        await demo.getByRole('button', { name }).focus();
        await page.keyboard.press('Enter');
    }
    const notes = demo.getByRole('dialog', { name: 'Notes', exact: true });
    const tools = demo.getByRole('dialog', { name: 'Tools' });
    await expect(tools).toBeVisible();
    await expect(notes).toBeVisible();
    const front = () => demo.locator('.pdx-dialog-panel').evaluateAll(els =>
        els.sort((a, b) => Number(getComputedStyle(b.parentElement!).zIndex)
            - Number(getComputedStyle(a.parentElement!).zIndex))[0].getAttribute('aria-label'));
    await expect.poll(front).toBe('Tools');
    await notes.getByRole('textbox').focus();
    await expect.poll(front).toBe('Notes');
    await page.keyboard.press('Escape');
    await expect(notes).toBeHidden();
    await expect(tools).toBeVisible();
    await tools.getByRole('button').first().focus();
    await page.keyboard.press('Escape');
    await expect(tools).toBeHidden();
});

test('a pending modeless dialog leaves a later focus choice alone', async ({ page }) => {
    await page.goto('/components/pdx-dialog', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-dialog-floating');
    const notes = demo.getByRole('button', { name: 'Open notes' });
    const tools = demo.getByRole('button', { name: 'Open tools' });
    await notes.focus();
    await demo.evaluate(async root => {
        const [first, second] = root.querySelectorAll<HTMLButtonElement>('.btn-row button');
        first.click();
        await new Promise<void>(resolve => requestAnimationFrame(() => {
            second.focus();
            resolve();
        }));
    });
    await expect(demo.getByRole('dialog', { name: 'Notes', exact: true })).toBeVisible();
    await expect(tools).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('dialog', { name: 'Tools' })).toBeVisible();
});

test('deleting from a sheet asks first and restores focus on either outcome', async ({ page }) => {
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'domcontentloaded' });
    const demo = page.locator('app-demo-comp-bottom-sheet-action-sheet');
    const trigger = demo.getByRole('button', { name: 'Show Actions' });
    const sheet = demo.getByRole('dialog', { name: 'Actions', exact: true });
    const remove = sheet.getByRole('button', { name: 'Delete', exact: true });
    const confirm = page.getByRole('dialog', { name: 'Delete draft?' });
    await trigger.tap();
    await sheet.getByRole('button', { name: 'Edit', exact: true }).tap();
    await expect(demo.getByRole('status')).toHaveText('Selected Edit');
    await trigger.press('Enter');
    await remove.press('Enter');
    await expect(confirm).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await expect(remove).toBeFocused();
    // The sheet keeps the previous result outside its accessible subtree until it closes.
    await expect(demo.getByRole('status')).toHaveCount(0);
    await expect(demo.getByRole('status', { includeHidden: true })).toHaveText('Selected Edit');
    await remove.tap();
    await confirm.getByRole('button', { name: 'Keep draft' }).tap();
    await expect(remove).toBeFocused();
    await remove.tap();
    await confirm.getByRole('button', { name: 'Delete draft' }).tap();
    await expect(confirm).toBeHidden();
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(demo.getByRole('status')).toHaveText('Selected Delete');
    await trigger.tap();
    await expect(confirm).toBeHidden();
    await sheet.getByRole('button', { name: 'Cancel' }).tap();
    await expect(demo.getByRole('status')).toHaveText('Selected Delete');
});

test('a touch on a sheet command keeps its native focus even after using the handle', async ({ page }) => {
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'domcontentloaded' });
    const demo = page.locator('app-demo-comp-bottom-sheet-action-sheet');
    await demo.getByRole('button', { name: 'Show Actions' }).tap();
    const slider = demo.getByRole('slider');
    await slider.press('ArrowUp');
    await expect(slider).toHaveAttribute('aria-valuenow', '1');
    const remove = demo.getByRole('button', { name: 'Delete', exact: true });
    await remove.tap();
    await expect(page.getByRole('button', { name: 'Keep draft' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(remove).toBeFocused();
});

test('a cancelled handle drag restores the sheet and ignores another pointer', async ({ page }) => {
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'domcontentloaded' });
    const demo = page.locator('app-demo-comp-bottom-sheet-action-sheet');
    await demo.getByRole('button', { name: 'Show Actions' }).tap();
    const slider = demo.getByRole('slider');
    await expect(slider).toBeVisible();
    const sizes = await slider.evaluate(el => {
        const panel = el.closest<HTMLElement>('[role="dialog"]')!;
        const heights = [panel.style.height];
        function send(type: string, id: number, y: number) {
            el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientY: y, bubbles: true, cancelable: true }));
            heights.push(panel.style.height);
        }
        send('pointerdown', 1, 200);
        send('pointermove', 1, 160);
        send('pointerdown', 2, 220);
        send('pointermove', 2, 240);
        send('pointerup', 2, 240);
        send('pointercancel', 1, 160);
        send('pointermove', 1, 140);
        return heights;
    });
    const [start, down, moved, second, unrelatedMove, unrelatedUp, cancelled, late] = sizes;
    expect(down).toBe(start);
    expect(moved).not.toBe(start);
    expect([second, unrelatedMove, unrelatedUp]).toEqual([moved, moved, moved]);
    expect([cancelled, late]).toEqual([start, start]);
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
});

test('the first open frame has the requested height and focus without losing the slide transition', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/components/pdx-bottom-sheet', { waitUntil: 'domcontentloaded' });
    // The trigger exists in generated HTML before it has a handler. Time the
    // first frame of the live component, independently of early-event replay.
    await hydrated(page);
    const demo = page.locator('app-demo-comp-bottom-sheet-action-sheet');
    const trigger = demo.getByRole('button', { name: 'Show Actions' });
    await trigger.focus();
    const result = await trigger.evaluate(async button => {
        const panel = button.closest('section')!.querySelector<HTMLElement>('.pdx-bottom-sheet')!;
        const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        await frame();
        if (!(button instanceof HTMLElement)) throw new Error('Expected the action sheet trigger button');
        button.click();
        await Promise.resolve();
        await frame();
        const height = panel.getBoundingClientRect().height;
        const visible = getComputedStyle(panel).visibility;
        const transitions = panel.getAnimations().map(a => (a as CSSTransition).transitionProperty);
        return { height, visible, transitions, focused: panel.contains(document.activeElement) };
    });
    expect(result.height).toBeCloseTo(740 * 0.65, 0);
    expect(result.visible).toBe('visible');
    expect(result.focused).toBe(true);
    expect(result.transitions).toContain('transform');
});
