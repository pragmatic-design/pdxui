import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test.beforeEach(async ({ page }) => {
    await openPage(page, '/gotchas.html?case=command');
    const markup = '<button id="trigger">Open</button><input id="edit"><pdx-command></pdx-command><pdx-command></pdx-command>';
    await loadMarkup(page, markup);
    await page.evaluate(html => {
        const f = document.createElement('div');
        f.id = 'commands';
        f.innerHTML = html;
        document.body.prepend(f);
        for (const el of f.querySelectorAll('pdx-command')) Object.assign(el, {
            items: [{ id: 'archive', label: 'Archive', action() { f.dataset.executed = 'yes'; } }],
        });
    }, markup);
    await expect(page.locator('#commands [role="combobox"]')).toHaveCount(2);
});

test('one palette owns the shortcut, respects IME and restores focus', async ({ page }) => {
    const input = page.locator('#commands input[role="combobox"]:visible');
    await page.locator('#trigger').focus();
    await page.keyboard.press('Control+k');
    await expect(input).toHaveCount(1, { timeout: 2000 });
    await expect(input).toBeFocused();
    await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
    await expect(page.locator('#commands')).not.toHaveAttribute('data-executed');
    await input.dispatchEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true });
    await expect(input).toBeFocused();
    await page.keyboard.press('Control+k');
    await expect(input).toHaveCount(0);
    await expect(page.locator('#trigger')).toBeFocused();
});

test('reserved keys stay with the editor, dialog or active composition', async ({ page }) => {
    const prevented = await page.evaluate(() => {
        const button = document.querySelector('#trigger')!;
        const input = document.querySelector('#edit')!;
        const send = (target: Element, init: KeyboardEventInit) => !target.dispatchEvent(new KeyboardEvent('keydown',
            { key: 'k', ctrlKey: true, bubbles: true, cancelable: true, ...init }));
        const results = [send(input, {}), send(button, { isComposing: true }), send(button, { repeat: true }),
            send(button, { altKey: true }), send(button, { shiftKey: true }),
            send(button, { keyCode: 229 }), send(button, { metaKey: true })];
        const dialog = document.createElement('dialog');
        document.body.append(dialog);
        dialog.showModal();
        return [...results, send(dialog, {})];
    });
    expect(prevented).toEqual(Array(8).fill(false));
});

test('a same-frame close does not install a focus trap on a hidden palette', async ({ page }) => {
    await page.locator('#trigger').focus();
    await page.evaluate(async () => {
        const el = document.querySelector('#commands pdx-command') as HTMLElement & { show(): void; close(): void };
        el.show();
        await Promise.resolve();
        el.close();
        await new Promise(resolve => requestAnimationFrame(resolve));
    });
    await page.locator('#edit').focus();
    await expect(page.locator('#edit')).toBeFocused();
});

test('a nested dialog keeps its keys and removing the active palette releases the shortcut', async ({ page }) => {
    const trigger = page.locator('#trigger');
    await trigger.focus();
    await page.keyboard.press('Control+k');
    const active = page.locator('#commands pdx-command').filter({ has: page.locator('[role=combobox]:visible') });
    await expect(active.getByRole('combobox')).toBeFocused();
    const result = await active.evaluate(host => {
        const dialog = document.createElement('dialog');
        host.querySelector('[role=dialog]')!.append(dialog);
        dialog.showModal();
        const consumed = !dialog.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'k', ctrlKey: true, cancelable: true, bubbles: true,
        }));
        dialog.close();
        dialog.remove();
        return consumed;
    });
    expect(result).toBe(false);
    await active.evaluate(el => el.remove());
    await expect(page.locator('#commands pdx-command')).toHaveCount(1);
    await trigger.focus();
    await page.keyboard.press('Control+k');
    await expect(active.getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});
