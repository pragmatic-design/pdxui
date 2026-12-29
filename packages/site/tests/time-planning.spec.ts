import { test, expect } from './fixture';

test.describe('appointment dial', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('a compatibility click cannot round a precise minute drag to the nearest mark', async ({ page }) => {
        await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
        const demo = page.locator('app-demo-comp-time-picker-analog');
        const picker = demo.locator('pdx-time-picker').first();
        await picker.evaluate(el => { (el as HTMLElement & { step: number }).step = 1; });
        await picker.locator('[data-part=toggle]').click();
        const dialog = demo.getByRole('dialog');
        const face = dialog.getByRole('group');
        await face.getByRole('button', { name: '14', exact: true }).press('Enter');
        const mark = face.getByRole('button', { name: '25', exact: true });
        await mark.hover();
        await page.mouse.down();
        const rect = (await face.boundingBox())!;
        const turn = 23 * Math.PI / 30;
        await page.mouse.move(rect.x + rect.width * (.5 + .42 * Math.sin(turn)),
            rect.y + rect.height * (.5 - .42 * Math.cos(turn)));
        await page.mouse.up();
        const minute = dialog.getByRole('button', { name: /minute 23/i });
        await expect(minute).toBeVisible();
        // Some browsers target the original mark after pointer capture ends.
        await mark.dispatchEvent('click', { detail: 1 });
        await expect(minute).toBeVisible();
        await dialog.getByRole('button', { name: 'Apply' }).click();
        await expect(demo.locator('output')).toHaveText('14:23');
    });

    test('a tap and the numeric fallback share one 24h value, including at midnight', async ({ page }) => {
        await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
        const demo = page.locator('app-demo-comp-time-picker-analog');
        const output = demo.locator('output');
        const pickers = demo.locator('pdx-time-picker');
        const open = async (index: number) => pickers.nth(index).locator('[data-part=toggle]').tap();
        const dialog = demo.getByRole('dialog');
        const face = dialog.getByRole('group');
        const button = (name: string) => face.getByRole('button', { name, exact: true });
        await open(0);
        await expect(button('14')).toHaveAttribute('aria-pressed', 'true');
        await button('00').tap();
        await button('45').tap();
        await expect(button('45')).toHaveAttribute('aria-pressed', 'true');
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        await expect(output).toHaveText('14:45');
        await dialog.getByRole('button', { name: 'Apply' }).tap();
        await expect(output).toHaveText('00:45');
        await open(1);
        await expect(button('12')).toHaveAttribute('aria-pressed', 'true');
        await dialog.getByRole('button', { name: 'PM' }).tap();
        await dialog.getByRole('button', { name: 'AM' }).tap();
        await button('9').press('Enter');
        await dialog.getByRole('button', { name: 'Apply' }).tap();
        await expect(output).toHaveText('09:45');
        const minute = pickers.first().getByRole('spinbutton').nth(1);
        await minute.press('ArrowUp');
        await expect(output).toHaveText('09:50');
        await demo.evaluate(el => { el.setAttribute('dir', 'rtl'); el.style.width = '200px'; });
        await open(0);
        await expect(face).toBeInViewport({ ratio: 1 });
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await minute.press('ArrowDown');
        await expect(output).toHaveText('09:45');
    });
});

test('one skipped invoice brings in the sixth date without changing the rule', async ({ page }) => {
    await page.goto('/components/pdx-recurrence-editor', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-recurrence-editor-basic');
    const dates = demo.locator('ol li');
    await expect(dates).toHaveCount(5);
    await expect(dates.last()).toHaveText('Skip 2026-07-21');
    await demo.getByRole('button', { name: 'Skip 2026-03-17' }).click();
    await expect(dates.first()).toHaveText('Skip 2026-04-21');
    await expect(dates.last()).toHaveText('Skip 2026-08-18');
    await expect(demo.locator('code.rule')).toContainText('COUNT=12');
    await demo.getByRole('button', { name: 'Restore 2026-03-17' }).click();
    await expect(dates.first()).toHaveText('Skip 2026-03-17');
    await expect(dates).toHaveCount(5);
});

test('switching a mounted picker to the dial updates the trigger and outside focus is retained', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').first();
    const trigger = field.locator('[data-part=toggle]');
    const toggle = await field.evaluateHandle(node => {
        const host = node as HTMLElement & { dial: unknown };
        const dial = host.dial;
        host.dial = null;
        return () => { host.dial = dial; };
    });
    await expect(trigger).toHaveAttribute('aria-haspopup', 'true');
    await toggle.evaluate(restore => restore());
    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    await trigger.click();
    await expect(field.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.click();
    const other = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').nth(1).locator('[role=spinbutton]').first();
    await other.click();
    await expect(field.getByRole('dialog')).toBeHidden();
    await expect(other).toBeFocused();
});

test('one pointer gesture followed by a retargeted mark click advances the dial only once', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').first();
    await field.locator('[data-part=toggle]').click();
    const face = field.getByRole('dialog').getByRole('group');
    const mark = face.getByText('15', { exact: true });
    const old = await mark.elementHandle();
    await mark.click();
    await expect(face).toHaveAccessibleName('Minute');
    await old!.evaluate(node => node.dispatchEvent(new MouseEvent('click', { detail: 1 })));
    await field.getByRole('button', { name: 'Apply' }).click();
    await expect(field).toHaveJSProperty('value', '15:45');
});

test('analog popup stages hours and minutes, supports midnight, applies once and cancels with Escape', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').first();
    await field.evaluate(node => {
        node.addEventListener('value-change', () => node.setAttribute('data-changes', String(Number(node.getAttribute('data-changes') ?? 0) + 1)));
    });
    const trigger = field.locator('[data-part=toggle]');
    await trigger.click();
    const dial = field.getByRole('dialog');
    await expect(dial).toBeVisible();
    const face = dial.getByRole('group');
    await expect(face).toHaveAccessibleName('Hour');
    await expect(face.getByText('14', { exact: true })).toHaveAttribute('aria-pressed', 'true');
    await face.getByText('00', { exact: true }).click();
    await expect(face).toHaveAccessibleName('Minute');
    await face.getByText('35', { exact: true }).click();
    await expect(field).toHaveJSProperty('value', '14:45');
    await dial.getByRole('button', { name: 'Apply' }).click();
    await expect(field).toHaveJSProperty('value', '00:35');
    await expect(field).toHaveAttribute('data-changes', '1');
    await trigger.click();
    await face.getByText('15', { exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(dial).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(field).toHaveJSProperty('value', '00:35');
    await expect(field).toHaveAttribute('data-changes', '1');
});

test('the dial holds Apply back outside min and max and never moves focus onto it there', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').first();
    await field.evaluate(node => Object.assign(node, { min: '09:00', max: '15:30' }));
    await field.locator('[data-part=toggle]').click();
    const dialog = field.getByRole('dialog');
    const face = dialog.getByRole('group');
    const digit = (name: string) => face.getByRole('button', { name, exact: true });
    const apply = dialog.getByRole('button', { name: 'Apply' });
    await expect(apply).toBeEnabled();
    await digit('16').click();
    await expect(face).toHaveAccessibleName('Minute');
    await expect(apply).toBeDisabled();
    // The last unit chosen out of range: the dial keeps the focus on the face, not on a dead Apply.
    await digit('00').click();
    await expect(digit('00')).toHaveAttribute('aria-pressed', 'true');
    await expect(apply).toBeDisabled();
    await expect(apply).not.toBeFocused();
    await expect(digit('00')).toBeFocused();
    await dialog.getByRole('button', { name: 'Back', exact: true }).click();
    await digit('15').click();
    await digit('30').click();
    await expect(apply).toBeEnabled();
    await expect(apply).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(field).toHaveJSProperty('value', '15:30');
});

test('closing the dial gives the popup back its own arrows and hides it again', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-time-picker-analog pdx-time-picker').first();
    const popup = field.locator('[data-part=popup]');
    const before = await popup.evaluateHandle(node => Array.from(node.children));
    expect(await before.evaluate(nodes => nodes.length)).toBeGreaterThan(0);
    await field.locator('[data-part=toggle]').click();
    const dialog = field.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(popup.locator('[data-part=arrow]')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => popup.evaluate((node, nodes) =>
        node.children.length === nodes.length && nodes.every((child, i) => node.children[i] === child), before)).toBe(true);
    await expect(popup).toHaveAttribute('aria-hidden', 'true');
    await expect(popup).not.toHaveAttribute('role');
    await expect(popup).not.toHaveAttribute('aria-label');
});

test('dragging between rings changes the draft and clearing resets both formats', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-time-picker-analog');
    const field = demo.locator('pdx-time-picker').first();
    await field.locator('[data-part=toggle]').click();
    const dialog = field.getByRole('dialog');
    const face = dialog.getByRole('group');
    const mark = async (label: string) => {
        const rect = (await face.getByRole('button', { name: label, exact: true }).boundingBox())!;
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    const start = await mark('03');
    const end = await mark('15');
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
    await expect(face).toHaveAccessibleName('Minute');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Apply' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(demo.locator('output')).toHaveText('15:50');
    await demo.getByRole('button', { name: 'Clear appointment' }).click();
    await expect(demo.locator('output')).toHaveText('No appointment');
    for (const picker of await demo.locator('pdx-time-picker').all()) {
        await expect(picker).toHaveJSProperty('value', '');
    }
});

test('the site ignores a pointer click after a drag but accepts keyboard activation', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const button = page.locator('#playground button.launch');
    const box = (await button.boundingBox())!;
    const x = box.x + 10;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 24, y, { steps: 4 });
    await page.mouse.up();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('the dial ignores the hub and lets you revisit hours without losing the minute draft', async ({ page }) => {
    await page.goto('/components/pdx-time-picker', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-time-picker-analog');
    for (const [i, hour] of ['15', '3'].entries()) {
        await demo.locator('[data-part=toggle]').nth(i).click();
        const dialog = demo.getByRole('dialog');
        const face = dialog.getByRole('group');
        const digit = (name: string) => face.getByRole('button', { name, exact: true });
        await face.click();
        await expect(face).toHaveAccessibleName('Hour');
        await digit(hour).click();
        await digit('35').click();
        await dialog.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(digit(hour)).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(digit('35')).toBeFocused();
        await page.keyboard.press('Backspace');
        await expect(digit(hour)).toBeFocused();
        await dialog.getByRole('button', { name: 'Minute 35' }).click();
        await expect(digit('35')).toBeFocused();
        await expect(demo.locator('output')).toHaveText('14:45');
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(demo.locator('output')).toHaveText('14:45');
    }
});
