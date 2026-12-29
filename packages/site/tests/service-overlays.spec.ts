import { test, expect } from './fixture';

test('Cancel and Escape both end the trap, restore focus and permit re-entry', async ({ page }) => {
    await page.goto('/infra/focus', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-focus-trap');
    const activate = demo.getByRole('button', { name: 'Activate Trap' });
    const name = demo.getByPlaceholder('Name');
    const save = demo.getByRole('button', { name: 'Save & Deactivate' });
    for (const exit of ['Escape', 'Cancel', 'Save']) {
        await activate.click();
        await expect(name).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(save).toBeFocused();
        if (exit === 'Escape') await page.keyboard.press('Escape');
        else if (exit === 'Cancel') await demo.getByRole('button', { name: 'Cancel' }).click();
        else await save.click();
        await expect(activate).toBeFocused();
        await expect(demo.locator('.trap-box')).not.toHaveClass(/active/);
    }
});

test('removing the demos releases their portal, backdrop, sheet and nested overlays', async ({ page }) => {
    await page.goto('/infra/overlay', { waitUntil: 'networkidle' });
    const before = await page.evaluate(() => document.body.style.overflow);
    const demo = page.locator('app-infra-overlay');
    for (const name of ['Create Portal', 'Backdrop', 'Open Bottom Sheet', 'Open Nested Demo']) {
        await demo.getByRole('button', { name, exact: true }).evaluate(button => (button as HTMLElement).click());
    }
    await page.getByRole('button', { name: 'Open Tooltip', exact: true }).click();
    const outside = page.locator('body > [data-pdx-portal], body > [data-pdx-bottomsheet], body > [data-pdx-backdrop]');
    await expect(outside).toHaveCount(4);
    await expect(page.locator('body > div').filter({ hasText: /^tooltip-\d+ .*Escape closes me first$/ })).toBeVisible();
    await demo.evaluate(el => el.remove());
    await expect(outside).toHaveCount(0);
    await expect(page.locator('body > div').filter({ hasText: /^tooltip-\d+ .*Escape closes me first$/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open Tooltip', exact: true })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe(before);
});

test('review gestures cancel cleanly, share keyboard actions and adapt after resizing', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto('/infra/drag', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-drag-review');
    const card = demo.locator('.queue');
    await expect(card).toContainText('Compact');
    const swipe = async (delta: number, cancelled = false) => {
        await card.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 120, clientY: 100 });
        if (cancelled) await card.dispatchEvent('pointercancel', { pointerType: 'touch', pointerId: 7 });
        await card.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 7, clientX: 120 + delta, clientY: 100 });
    };
    await swipe(-80, true);
    await expect(demo.locator('output')).toHaveText('Ready');
    await swipe(-50);
    await expect(demo.locator('output')).toHaveText('Approved · Add a seat');
    await page.setViewportSize({ width: 1100, height: 760 });
    await expect(card).toContainText('Detailed');
    await swipe(50);
    await expect(card).toContainText('Extend the trial');
    await swipe(100);
    await expect(demo.locator('output')).toHaveText('Deferred · Extend the trial');
    await demo.getByRole('button', { name: 'Approve' }).press('Enter');
    await expect(card).toContainText('All caught up');
    await demo.getByRole('button', { name: 'Restart' }).click();
    await expect(card).toContainText('Add a seat');
});

test('disposing a closing sheet leaves the next sheet in control', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 760 });
    await page.goto('/infra/overlay', { waitUntil: 'networkidle' });
    const open = page.getByRole('button', { name: 'Open Bottom Sheet' });
    await open.click();
    const sheet = page.locator('body > [data-pdx-bottomsheet]');
    const handle = sheet.locator(':scope > div').first();
    const box = (await handle.boundingBox())!;
    // Keep real pointer capture while controlling the 300 ms exit timer.
    await page.clock.install({ time: new Date('2025-01-01T10:00:00Z') });
    await page.clock.pauseAt(new Date('2025-01-01T10:01:00Z'));
    await page.mouse.move(150, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(150, 754, { steps: 5 });
    await page.mouse.up();
    expect(await sheet.evaluate(el => (el as HTMLElement).style.height)).toBe('0px');
    await open.evaluate(button => (button as HTMLElement).click());
    await page.clock.runFor(301);
    await expect(sheet).toHaveCount(1);
    await page.clock.resume();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);

    // A natural dismissal still completes when its owner leaves the sheet alone.
    await open.click();
    const next = (await handle.boundingBox())!;
    await page.mouse.move(150, next.y + 10);
    await page.mouse.down();
    await page.mouse.move(150, 754, { steps: 5 });
    await page.mouse.up();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator('app-demo-infra-overlay-stack pre.log')).toContainText('Bottom sheet dismissed');
});

test('only the captured pointer can drag a sheet and cancellation restores its detent', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 760 });
    await page.goto('/infra/overlay', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open Bottom Sheet' }).click();
    const sheet = page.locator('body > [data-pdx-bottomsheet]');
    const handle = sheet.locator(':scope > div').first();
    const box = (await handle.boundingBox())!;
    await handle.evaluate(el => el.addEventListener('pointerdown', e => {
        (el as HTMLElement).dataset.pointer = String((e as PointerEvent).pointerId);
    }, { once: true }));
    const height = () => sheet.evaluate(el => (el as HTMLElement).style.height);
    const original = await height();
    await page.mouse.move(150, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(150, 710);
    const pointerId = Number(await handle.getAttribute('data-pointer'));
    const dragged = await height();
    expect(parseFloat(dragged)).toBeLessThan(parseFloat(original) / 2);
    await handle.dispatchEvent('pointermove', { pointerId: pointerId + 1, clientY: 400 });
    expect(await height()).toBe(dragged);
    await handle.dispatchEvent('pointercancel', { pointerId });
    expect(await height()).toBe(original);
    await page.mouse.up();
    await expect(handle).toHaveCSS('cursor', 'grab');
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
});
