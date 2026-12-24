import { test, expect } from './contracts/fixture';
import { openPage } from './contracts/measure';

test('composition survives adoption and only a committed value starts work', async ({ page }) => {
    await openPage(page, '/composition.html');
    const session = await page.context().newCDPSession(page);
    const field = page.locator('late-text input');
    await expect(page.locator('late-text')).toHaveAttribute('data-pdx-ssr');
    const original = await field.elementHandle();
    await field.focus();
    await session.send('Input.imeSetComposition', { text: 'x', selectionStart: 1, selectionEnd: 1 });
    await expect(field).toHaveValue('x');
    await page.evaluate(() => document.dispatchEvent(new Event('hydrate-text')));
    await expect(page.locator('late-text')).not.toHaveAttribute('data-pdx-ssr');
    expect(await field.evaluate((el, old) => el === old, original)).toBe(true);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('x');
    await expect(page.locator('#work')).toHaveText('0');
    await session.send('Input.insertText', { text: '文' });
    await expect(field).toHaveValue('文');
    expect(await field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([1, 1]);
    await expect(page.locator('#work')).toHaveText('0');
    await field.blur();
    await expect(page.locator('#work')).toHaveText('1');
    await expect(page.locator('#confirmed')).toHaveText('文');
    await session.detach();
});

test('the numeric field leaves candidate selection to the IME and formats on blur', async ({ page }) => {
    await openPage(page, '/composition.html');
    const session = await page.context().newCDPSession(page);
    const input = page.locator('pdx-number-input input');
    await input.focus();
    await session.send('Input.imeSetComposition', { text: '12', selectionStart: 2, selectionEnd: 2 });
    const allowed = await input.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowUp', isComposing: true, cancelable: true, bubbles: true,
    })));
    expect(allowed).toBe(true);
    await expect(input).toHaveValue('12');
    await expect(page.locator('#commits')).toHaveText('0');
    await session.send('Input.insertText', { text: '12,5' });
    await input.blur();
    await expect(input).toHaveValue('12,50');
    await expect(page.locator('pdx-number-input')).toHaveJSProperty('value', 12.5);
    await expect(page.locator('#commits')).toHaveText('1');
    await session.detach();
});

test('paste, undo and IME replacement only start validation, search and save on Enter', async ({ page }) => {
    const calls: string[] = [];
    await page.route('**/actions/*', route => {
        const request = route.request();
        calls.push(request.url().split('/').pop() + ':' + request.postData());
        return route.fulfill({ status: 204 });
    });
    await openPage(page, '/composition.html?actions');
    await page.evaluate(() => document.dispatchEvent(new Event('hydrate-text')));
    const input = page.locator('late-text input');
    await input.fill('ab');
    await input.selectText();
    await input.press('ControlOrMeta+c');
    await input.press('End');
    await input.press('ControlOrMeta+v');
    await expect(input).toHaveValue('abab');
    await input.press('ControlOrMeta+z');
    await expect(input).toHaveValue('ab');
    await input.evaluate((field: HTMLInputElement) => field.setSelectionRange(1, 1));
    const session = await page.context().newCDPSession(page);
    await session.send('Input.imeSetComposition', { text: 'xy', selectionStart: 2, selectionEnd: 2 });
    await expect(input).toHaveValue('axyb');
    await session.send('Input.insertText', { text: '文' });
    await expect(input).toHaveValue('a文b');
    expect(await input.evaluate((field: HTMLInputElement) => [field.selectionStart, field.selectionEnd])).toEqual([2, 2]);
    await expect(page.locator('#work')).toHaveText('0');
    expect(calls).toEqual([]);
    await input.press('Enter');
    await expect(page.locator('#confirmed')).toHaveText('a文b');
    await input.blur();
    await expect(page.locator('#work')).toHaveText('1');
    await expect.poll(() => [...calls].sort()).toEqual(['save:a文b', 'search:a文b', 'validate:a文b']);
    await session.detach();
});
