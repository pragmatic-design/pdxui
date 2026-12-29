import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-code-editor-basic';
const checks = 'app-demo-comp-code-editor-checks';
const large = 'app-demo-comp-code-editor-large';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-code-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('horizontal scrolling exposes a long line without moving the caret or losing highlight alignment', async ({ page }) => {
    const demo = page.locator(basic);
    const input = demo.getByRole('textbox', { name: 'shipping.json' });
    await input.fill(JSON.stringify({ value: 'word '.repeat(400) }));
    await input.evaluate(el => {
        (el as HTMLTextAreaElement).setSelectionRange(0, 0);
        el.scrollLeft = 0;
    });
    await input.hover();
    await expect.poll(() => input.evaluate(el => el.scrollLeft)).toBe(0);
    await page.mouse.wheel(340, 0);
    await expect.poll(() => input.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    const paint = demo.locator('.pdx-ce-paint');
    await expect.poll(async () => await paint.evaluate(el => el.scrollLeft) - await input.evaluate(el => el.scrollLeft)).toBe(0);
    expect(await input.evaluate(el => (el as HTMLTextAreaElement).selectionStart)).toBe(0);
});

test('a mounted editor binds its text, preserves the cursor and never interprets pasted markup', async ({ page }) => {
    const demo = page.locator(basic);
    const input = demo.getByRole('textbox', { name: 'shipping.json' });
    await expect(input).toHaveValue(/freeFrom/);
    await expect(input).toBeEditable();
    await expect(demo.locator('output')).toContainText('4.50');
    await input.fill('{"freeFrom": 45, "fee": 4.5, "comment": "<img src=oops>"}');
    await expect(demo.locator('output')).toContainText('Free delivery');
    await expect(demo.locator('.pdx-ce-paint img')).toHaveCount(0);
    await expect(demo.locator('.pdx-ce-paint')).toContainText('<img src=oops>');
    await input.press('Control+z');
    await expect(demo.locator('output')).toContainText('4.50');
    await input.press('Control+Shift+z');
    await expect(demo.locator('output')).toContainText('Free delivery');
    await demo.getByRole('button', { name: 'Restore' }).click();
    await expect(input).toHaveValue(/75/);
    await expect(demo.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('the copied example includes its worker under the exact local file name', async ({ page }) => {
    const source = page.locator(checks + ' details.source-block');
    await source.locator('summary').click();
    await expect(source.locator('code[data-file="production.worker.ts"]')).toContainText('self.onmessage =');
});

test('a real worker can point to an invalid setting, refresh and clear diagnostics', async ({ page }) => {
    const demo = page.locator(checks);
    const input = demo.getByRole('textbox', { name: 'production.json' });
    const issues = demo.locator('[data-part=issues] button');
    await expect(issues).toHaveCount(2);
    await issues.first().click();
    await expect(input).toBeFocused();
    expect(await input.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe('1');
    await page.keyboard.type('3');
    await expect(issues).toHaveCount(1);
    await expect(issues).toHaveText(/Disable debug/);
    await issues.first().click();
    await page.keyboard.type('false');
    await expect(issues).toHaveCount(0);
    await input.fill('{');
    await expect(issues).toHaveText(/Complete the JSON/);
});

test('50,000 lines keep a bounded viewport, whole-file selection and keyboard undo', async ({ page }) => {
    const demo = page.locator(large);
    await demo.getByRole('button', { name: 'Load 50,000 lines' }).click();
    const input = demo.locator('textarea');
    await expect(input).toBeEditable();
    await demo.getByRole('button', { name: 'Last line' }).click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(/row49999/);
    expect((await input.inputValue()).length).toBeLessThan(4000);
    await input.press('End');
    await page.keyboard.type(' // review');
    await expect(input).toHaveValue(/review$/);
    await input.press('Control+z');
    await expect(input).toHaveValue(/49999;$/);
    await input.press('Control+a');
    await page.keyboard.type('X');
    await expect(input).toHaveValue('X');
    await input.press('Control+z');
    await expect(input).toHaveValue(/49999;$/);
    await input.press('Control+f');
    const find = demo.locator('[data-field=find]');
    await expect(find).toBeFocused();
    await find.fill('row24512');
    await find.press('Enter');
    await expect(input).toHaveValue(/row24512/);
    await find.press('Escape');
    await expect(input).toBeFocused();
    await input.press('Tab');
    await expect(demo.locator('[data-command=go]')).toBeFocused();
    await demo.getByRole('button', { name: 'Read only', exact: true }).click();
    await expect(input).not.toBeEditable();
});

test('line navigation and clipboard operations cross the visible window on a narrow RTL page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 840 });
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const demo = page.locator(large);
    await demo.getByRole('button', { name: 'Load 50,000 lines' }).click();
    const input = demo.locator('textarea');
    await expect(input).toHaveValue(/row0 = 0/);
    await expect(demo).toHaveCSS('direction', 'rtl');
    await expect.poll(() => demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await input.press('Control+g');
    const line = demo.getByRole('spinbutton');
    await expect(line).toBeFocused();
    await line.fill('25000');
    await line.press('Enter');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(/row24999 = 24999/);
    await expect(input).toHaveValue(/row24998 = 24998;\nconst row24999 = 24999;/);
    await input.press('Control+a');
    const copied = await input.evaluate(el => {
        const clipboardData = new DataTransfer();
        el.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
        const text = clipboardData.getData('text/plain');
        clipboardData.setData('text/plain', 'before\r\nafter');
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
        return [text.split('\n').length, text.endsWith('row49999 = 49999;')];
    });
    expect(copied).toEqual([50000, true]);
    await expect(input).toHaveValue('before\nafter');
    await input.press('Control+z');
    await expect(input).toHaveValue(/row49999/);
});

test('a missing typography token cannot leave the document blank', async ({ page }) => {
    const demo = page.locator(large);
    await page.addStyleTag({ content: 'pdx-code-editor { --pdx-text-sm: initial; line-height: normal; }' });
    await demo.getByRole('button', { name: 'Load 50,000 lines' }).click();
    const input = demo.locator('textarea');
    await expect(input).toHaveValue(/row0 = 0/);
    await input.press('Control+End');
    await expect(input).toHaveValue(/row49999 = 49999;/);
});
