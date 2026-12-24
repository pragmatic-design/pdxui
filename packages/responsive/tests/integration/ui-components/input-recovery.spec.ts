import { test, expect } from './contracts/fixture';
import { openPage } from './contracts/measure';

test('live input follows composition, lazy only commits on change', async ({ page }) => {
    await openPage(page, '/input-recovery.html');
    const session = await page.context().newCDPSession(page);
    for (const id of ['live', 'commit']) {
        const input = page.locator('#' + id);
        const output = page.locator(id === 'live' ? '#preview' : '#saved');
        await input.focus();
        await session.send('Input.imeSetComposition', { text: 'x', selectionStart: 1, selectionEnd: 1 });
        await expect(input).toHaveValue('x');
        await expect(output).toHaveText(id === 'live' ? 'x' : '');
        await session.send('Input.insertText', { text: '文' });
        await expect(input).toHaveValue('文');
        expect(await input.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([1, 1]);
        await expect(output).toHaveText(id === 'live' ? '文' : '');
        await input.blur();
        await expect(output).toHaveText('文');
    }
    await session.detach();
});

test('a failed chunk offers explicit recovery without losing the open draft', async ({ page }) => {
    let requests = 0;
    await page.route(/\/input-module\.js(?:\?.*)?$/, route => ++requests === 1
        ? route.fulfill({ status: 404, body: 'retired' })
        : route.fulfill({ contentType: 'text/javascript', body: 'export default "Ready"' }));
    await openPage(page, '/input-recovery.html');
    const draft = page.locator('#live');
    await draft.fill('unfinished');
    await page.locator('#open').click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.locator('#retry').click();
    await expect(page.locator('body')).toHaveAttribute('data-attempts', '2');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(draft).toHaveValue('unfinished');
    expect(requests).toBe(1);
    await Promise.all([page.waitForEvent('load'), page.locator('#restart').click()]);
    await expect(draft).toHaveValue('unfinished');
    await page.locator('#open').click();
    await expect(page.locator('strong')).toHaveText('Ready');
    expect(requests).toBe(2);
    expect(await page.evaluate(() => sessionStorage.getItem('draft'))).toBeNull();
});

test('cancelling composition and undo do not submit a draft', async ({ page }) => {
    await openPage(page, '/input-recovery.html');
    const session = await page.context().newCDPSession(page);
    const input = page.locator('#commit');
    await input.focus();
    await session.send('Input.imeSetComposition', { text: 'draft', selectionStart: 5, selectionEnd: 5 });
    await expect(input).toHaveValue('draft');
    await session.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
    await expect(input).toHaveValue('');
    await input.pressSequentially('draft');
    await input.press('ControlOrMeta+z');
    await expect(input).toHaveValue('');
    await input.blur();
    await expect(page.locator('#saved')).toHaveText('');
    await session.detach();
});
