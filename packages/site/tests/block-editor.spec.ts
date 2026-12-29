import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-block-editor-basic';
const media = 'app-demo-comp-block-editor-media';
const large = 'app-demo-comp-block-editor-large';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-block-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator(basic).locator('textarea').first()).toHaveValue(/ferry/);
});

test('slash commands convert in place, edit and preserve a draft on save and reopen', async ({ page }) => {
    const demo = page.locator(basic);
    const fields = demo.locator('textarea');
    await fields.last().press('/');
    const filter = demo.getByRole('textbox', { name: 'Find a command' });
    await expect(filter).toBeFocused();
    await filter.fill('head');
    await filter.press('Enter');
    await expect(fields.last()).toBeFocused();
    await expect(fields.last()).toHaveAccessibleName('Heading 6');
    await page.keyboard.type('On deck');
    await expect(fields.last()).toHaveValue('On deck');
    await fields.last().press('Enter');
    await expect(fields).toHaveCount(7);
    await expect(fields.last()).toHaveAccessibleName('Paragraph 7');
    await page.keyboard.type('Wind');
    await fields.last().press('Shift+Enter');
    await page.keyboard.type('Rain');
    await expect(fields.last()).toHaveValue('Wind\nRain');
    await demo.getByRole('button', { name: 'Save draft', exact: true }).click();
    await fields.first().fill('Discard me');
    await demo.getByRole('button', { name: 'Reopen saved draft' }).click();
    await expect(fields.first()).toHaveValue(/ferry/);
    await expect(fields.last()).toHaveValue('Wind\nRain');
    await demo.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(fields).toHaveCount(0);
    await expect(demo.getByRole('heading', { name: 'On deck' })).toBeVisible();
});

test('splitting a selection, undo, redo, joining and pasting preserve the content and focus', async ({ page }) => {
    const fields = page.locator(basic).locator('textarea');
    const field = fields.nth(1);
    await field.fill('The water');
    await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(3, 4));
    await field.press('Enter');
    await expect(field).toHaveValue('The');
    await expect(fields.nth(2)).toHaveValue('water');
    await expect(fields.nth(2)).toBeFocused();
    await page.keyboard.press('Control+z');
    await expect(field).toHaveValue('The water');
    expect(await field.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([3, 4]);
    await page.keyboard.press('Control+Shift+z');
    await expect(fields.nth(2)).toBeFocused();
    await page.keyboard.press('Backspace');
    await expect(field).toHaveValue('Thewater');
    await field.evaluate(el => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', ' A\r\n<img src=x> ');
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    });
    await expect(field).toHaveValue('The A');
    await expect(fields.nth(2)).toHaveValue('<img src=x> water');
    await expect(page.locator(basic).locator('img')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(field).toHaveValue('Thewater');
});

test('a keyboard lift moves one block, restores focus and leaves checkbox activation alone', async ({ page }) => {
    const demo = page.locator(basic);
    const fields = demo.locator('textarea');
    const grips = demo.locator('[data-part=handle]');
    await expect(grips.first()).toBeEnabled();
    await grips.first().press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await expect(fields.nth(1)).toHaveValue(/ferry/);
    await expect(grips.nth(1)).toBeFocused();
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect(fields.first()).toHaveValue(/ferry/);
    await demo.locator('input[type=checkbox]').last().press('Space');
    await expect(demo.locator('output')).toContainText('2');
    await expect(demo.locator('.pdx-be-lifted')).toHaveCount(0);
});

test('dragging a handle and deleting a block are independent history entries', async ({ page }) => {
    const demo = page.locator(basic);
    const grips = demo.locator('[data-part=handle]');
    await expect(grips.first()).toBeEnabled();
    await demo.locator('pdx-block-editor').scrollIntoViewIfNeeded();
    const a = (await grips.first().boundingBox())!;
    const b = (await grips.nth(2).boundingBox())!;
    await page.mouse.move(a.x + 12, a.y + 12);
    await page.mouse.down();
    await page.mouse.move(b.x + 12, b.y + 10, { steps: 12 });
    await page.mouse.up();
    await expect(demo.locator('textarea').nth(1)).toHaveValue(/ferry/);
    await demo.locator('[data-command=actions]').nth(1).click();
    await demo.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(demo.locator('textarea')).toHaveCount(5);
    await demo.locator('[data-command=undo]').click();
    await expect(demo.locator('textarea').nth(1)).toHaveValue(/ferry/);
    await demo.locator('[data-command=undo]').click();
    await expect(demo.locator('textarea').first()).toHaveValue(/ferry/);
});

test('media references survive disconnection, caption edits, custom insertion and undo', async ({ page }) => {
    const demo = page.locator(media);
    const maps = demo.getByRole('img', { name: /Ferry route/ });
    await expect(maps).toHaveCount(1);
    await demo.getByRole('button', { name: 'Disconnect library' }).click();
    await expect(maps).toHaveCount(0);
    await expect(demo.locator('[data-part=asset]').getByText(/Map unavailable/)).toBeVisible();
    await demo.locator('[data-type=image] textarea').fill('Revised caption');
    await demo.getByRole('button', { name: 'Reconnect library' }).click();
    await demo.getByRole('button', { name: 'Add map' }).click();
    await expect(maps).toHaveCount(2);
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect(maps).toHaveCount(1);
    await expect(demo.locator('[data-type=image] textarea')).toHaveValue('Revised caption');
});

test('10,000 blocks use a bounded page, including across page boundaries and in read only mode', async ({ page }) => {
    const demo = page.locator(large);
    await demo.getByRole('button', { name: 'Load 10,000 notes' }).click();
    const fields = demo.locator('textarea');
    await expect(fields).toHaveCount(20);
    await fields.last().press('End');
    await page.keyboard.press('ArrowDown');
    await expect(fields.first()).toHaveValue(/^Note 21 /);
    await expect(fields.first()).toBeFocused();
    await demo.getByRole('button', { name: 'Last block' }).click();
    await expect(fields.last()).toHaveValue(/^Note 10000 /);
    await fields.last().fill('Sunset');
    await demo.getByRole('button', { name: 'Save archive', exact: true }).click();
    await fields.last().fill('Discard');
    await demo.getByRole('button', { name: 'Reopen archive' }).click();
    await demo.getByRole('button', { name: 'Last block' }).click();
    await expect(fields.last()).toHaveValue('Sunset');
    await demo.getByRole('button', { name: 'Read only', exact: true }).click();
    await expect(fields).toHaveCount(0);
    await expect(demo.locator('[data-part=handle]')).toHaveCount(0);
    await expect(demo.locator('li').last()).toHaveText('Sunset');
});

test('a narrow RTL command panel stays in view and Escape restores the input', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const demo = page.locator(basic);
    const input = demo.locator('textarea').last();
    await input.press('/');
    const panel = demo.getByRole('dialog');
    await expect(panel).toBeInViewport({ ratio: 0.99 });
    await panel.locator('input').press('ArrowDown');
    await expect(panel.locator('[data-command=text]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
});

test('the actions panel inserts below its target and exits empty lists', async ({ page }) => {
    const demo = page.locator(basic);
    const fields = demo.locator('textarea');
    await demo.locator('[data-command=actions]').first().click();
    await demo.locator('[data-command=insert]').click();
    await demo.locator('[data-command=bullet]').click();
    await expect(fields.nth(1)).toBeFocused();
    await expect(fields.nth(1)).toHaveAccessibleName('Bullet 2');
    await fields.nth(1).press('Enter');
    await expect(fields.nth(1)).toHaveAccessibleName('Paragraph 2');
    await fields.nth(1).press('/');
    await demo.locator('[data-command=code]').click();
    await page.keyboard.type('const a = 1;');
    await page.keyboard.press('Enter');
    await page.keyboard.type('save(a);');
    await expect(fields.nth(1)).toHaveValue('const a = 1;\nsave(a);');
    await page.keyboard.press('Control+Enter');
    await expect(fields.nth(2)).toHaveAccessibleName('Paragraph 3');
    await expect(fields.nth(2)).toHaveValue('');
});

test('rejects invalid external data and resumes editing a valid replacement', async ({ page }) => {
    const editor = page.locator(basic).locator('pdx-block-editor');
    await editor.evaluate(el => { Object.assign(el, { value: { version: 3, blocks: [] } }); });
    await expect(editor.getByRole('alert')).toBeVisible();
    await expect(editor.locator('textarea')).toHaveCount(0);
    await editor.evaluate(el => {
        Object.assign(el, { value: { version: 2, blocks: [{ id: 'm', type: 'image', ref: 'javascript:never', text: '' }] } });
    });
    await expect(editor.getByRole('alert')).toHaveCount(0);
    await expect(editor.locator('[data-part=asset]')).toHaveText(/Media unavailable/);
    await expect(editor.locator('img')).toHaveCount(0);
    await expect(editor.locator('textarea')).toBeEditable();
});

test('a long paragraph is never clipped when the available width changes', async ({ page }) => {
    const demo = page.locator(basic);
    const input = demo.locator('textarea').nth(1);
    await input.fill('Along the shore. '.repeat(24));
    for (const width of [1280, 375, 920]) {
        await page.setViewportSize({ width, height: 812 });
        await expect.poll(() => input.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
        await expect.poll(() => demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
});

test('a fixed-height paragraph still lets the reader scroll through all lines', async ({ page }) => {
    const input = page.locator(basic).locator('textarea').nth(1);
    // Simulate an engine that keeps the textarea at its intrinsic row count.
    await page.addStyleTag({ content: 'pdx-block-editor textarea { field-sizing: fixed !important; }' });
    await input.fill('Along the shore. '.repeat(60));
    expect(await input.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(input).toHaveCSS('overflow-y', 'auto');
});

test('a second slash starts a literal path and returns focus to the article', async ({ page }) => {
    const demo = page.locator(basic);
    const input = demo.locator('textarea').last();
    await input.press('/');
    const filter = demo.getByRole('textbox', { name: 'Find a command' });
    await expect(filter).toBeFocused();
    await filter.press('/');
    await expect(input).toBeFocused();
    await page.keyboard.type('articles');
    await expect(input).toHaveValue('/articles');
    await expect(demo.getByRole('dialog')).toHaveCount(0);
});

test('virtual keyboard edits split and rejoin without receiving keydown', async ({ page }) => {
    const fields = page.locator(basic).locator('textarea');
    const before = async (position: number, inputType: string, composing = false) => fields.nth(position).evaluate(
        (el, init) => el.dispatchEvent(new InputEvent('beforeinput', init)),
        { inputType, isComposing: composing, bubbles: true, cancelable: true },
    );
    await fields.nth(1).fill('Lagoon');
    await fields.nth(1).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(3, 3));
    expect(await before(1, 'insertLineBreak', true)).toBe(true);
    await expect(fields.nth(1)).toHaveValue('Lagoon');
    expect(await before(1, 'insertLineBreak')).toBe(false);
    await expect(fields.nth(1)).toHaveValue('Lag');
    await expect(fields.nth(2)).toHaveValue('oon');
    await expect(fields.nth(2)).toBeFocused();
    expect(await before(2, 'deleteContentBackward')).toBe(false);
    await expect(fields.nth(1)).toHaveValue('Lagoon');
    await expect(fields.nth(1)).toBeFocused();
});
