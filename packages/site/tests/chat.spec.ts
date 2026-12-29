import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-chat-basic pdx-chat';
const desk = 'app-demo-comp-chat-assistant';
const large = 'app-demo-comp-chat-history';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-chat', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator(basic).getByRole('textbox')).toBeVisible();
});

test('send a multiline draft, veto a message, render plain text and preserve focus', async ({ page }) => {
    const chat = page.locator(basic);
    const input = chat.getByRole('textbox');
    const composer = chat.locator('[data-part=composer]');
    expect(await composer.evaluate(el => parseFloat(getComputedStyle(el).marginInlineStart))).toBeGreaterThan(0);
    await input.fill('Room 5');
    await input.press('Shift+Enter');
    await input.pressSequentially('<b>Monday</b>');
    await expect(input).toHaveValue('Room 5\n<b>Monday</b>');
    await chat.evaluate(el => el.addEventListener('pdx-send', event => event.preventDefault(), { once: true }));
    await input.press('Enter');
    await expect(input).toHaveValue('Room 5\n<b>Monday</b>');
    await input.press('Enter');
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    const last = chat.locator('[data-role=user]').last();
    await expect(last).toContainText('Room 5 <b>Monday</b>');
    await expect(last.locator('b')).toHaveCount(0);
    await input.fill('Keep this');
    await chat.getByRole('button', { name: 'Can I arrive early?' }).click();
    await expect(input).toHaveValue('Keep this');
    await expect(chat.locator('[data-role=user]').last()).toContainText('Can I arrive early?');
    await chat.getByRole('button', { name: 'Simulate a reply' }).click();
    await expect(chat.locator('[data-role=agent]').last()).toContainText('room from 2 pm');
    await expect(input).toHaveValue('Keep this');
});

test('stop a reply, recover a dropped stream and approve only the final offer', async ({ page }) => {
    const demo = page.locator(desk);
    const chat = demo.locator('pdx-chat');
    await expect(chat.getByRole('region', { name: 'Booking assistant' })).toContainText('Start a conversation');
    await expect(chat.getByRole('list')).toHaveCount(0);
    await chat.getByRole('textbox').fill('Move my booking');
    await chat.getByRole('textbox').press('Enter');
    await expect(chat.getByRole('listitem').last()).toHaveAttribute('aria-posinset', '2');
    await expect(chat.getByRole('listitem').first()).toHaveAttribute('aria-setsize', '2');
    await chat.getByRole('button', { name: 'Stop reply' }).click();
    await expect(chat.locator('[data-part=status]').getByRole('status')).toHaveText('Reply stopped');
    await demo.getByRole('button', { name: 'Try again' }).click();
    await demo.getByRole('button', { name: 'Drop connection' }).click();
    await expect(chat.getByRole('alert')).toBeVisible();
    await expect(chat.getByRole('button', { name: 'Confirm 2 pm' })).toHaveCount(0);
    await chat.getByRole('button', { name: 'Try again' }).click();
    await demo.getByRole('button', { name: 'Finish reply' }).click();
    await expect(chat.locator('[data-role=user]')).toHaveCount(1);
    await expect(chat.locator('[data-role=assistant]')).toHaveCount(1);
    await chat.getByRole('button', { name: 'Confirm 2 pm' }).click();
    await expect(demo.getByText('Confirmed for 2 pm', { exact: true })).toBeVisible();
    await expect(chat.getByRole('button', { name: 'Confirm 2 pm' })).toHaveCount(0);
});

test('previous pages have positive distinct IDs even from the first ten messages', async ({ page }) => {
    const demo = page.locator(large);
    const previous = demo.getByRole('button', { name: 'Load previous 50' });
    await previous.click();
    await expect(demo.getByText('60 messages', { exact: true })).toBeVisible();
    await previous.click();
    await expect(demo.getByText('110 messages', { exact: true })).toBeVisible();
    const ids = await demo.locator('pdx-chat').evaluate(el =>
        (el as HTMLElement & { source: { data(): { id: number }[] } }).source.data().map(row => row.id));
    expect(new Set(ids).size).toBe(110);
    expect(Math.min(...ids)).toBeGreaterThan(0);
});

test('window a long thread, keep the same paragraph while older and newer pages arrive, then follow again', async ({ page }) => {
    const demo = page.locator(large);
    const list = demo.locator('[data-part=history]');
    await demo.getByRole('button', { name: 'Load 10,000 messages' }).click();
    const end = () => list.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight);
    await expect(list.locator('[data-message="20000"]')).toBeInViewport();
    await expect.poll(end).toBeLessThan(3);
    expect(await list.getByRole('listitem').count()).toBeLessThan(30);
    await list.evaluate(el => { el.scrollTop = Math.round(el.scrollHeight / 2); });
    const latest = demo.getByRole('button', { name: 'Latest messages' });
    await expect(latest).toBeVisible();
    const visible = () => list.evaluate(el => {
        const top = el.getBoundingClientRect().top;
        const first = Array.from(el.querySelectorAll<HTMLElement>('[data-message]')).find(row => row.getBoundingClientRect().bottom > top)!;
        return { id: first.dataset.message, y: Math.round(first.getBoundingClientRect().top - top) };
    });
    const saved = await visible();
    await demo.getByRole('button', { name: 'Receive message' }).click();
    await expect(demo.getByRole('log')).toContainText('Dispatch 20001');
    await expect.poll(visible).toEqual(saved);
    await demo.getByRole('button', { name: 'Load previous 50' }).click();
    await expect(demo.getByText('10051 messages', { exact: true })).toBeVisible();
    await expect.poll(visible).toEqual(saved);
    await latest.click();
    await expect(list.locator('[data-message="20001"]')).toBeInViewport();
    await expect.poll(end).toBeLessThan(3);
    await expect(list).toBeFocused();
    await demo.getByRole('button', { name: 'Receive message' }).click();
    await expect(list.locator('[data-message="20002"]')).toBeInViewport();
});

test('chat announcements below the fold stay inside their scrolling panel', async ({ page }) => {
    const sizes = await page.evaluate(() => {
        const panel = document.createElement('div');
        panel.style.cssText = 'height: 300px; overflow: auto;';
        const spacer = document.createElement('div');
        spacer.style.height = '200vh';
        panel.append(spacer);
        document.body.append(panel);
        const root = document.scrollingElement!;
        const before = root.scrollHeight;
        const chat = document.createElement('pdx-chat');
        chat.id = 'panel-chat';
        panel.append(chat);
        return { before, after: root.scrollHeight, panel: panel.scrollHeight, viewport: innerHeight };
    });
    expect(sizes.panel).toBeGreaterThan(sizes.viewport);
    await expect(page.locator('#panel-chat').getByRole('log')).toHaveCount(1);
    expect(sizes.after).toBe(sizes.before);
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight)).toBe(sizes.before);
});

test('a preloaded variable-height thread opens at the very end before the first user gesture', async ({ page }) => {
    await page.evaluate(() => {
        const chat = document.createElement('pdx-chat');
        chat.id = 'preloaded';
        chat.style.cssText = 'inline-size:720px; position:fixed; inset:0 auto auto 0;';
        Object.assign(chat, { messages: Array.from({ length: 10000 }, (_, i) => ({
            id: i, role: i % 2 ? 'user' : 'agent',
            text: 'Dispatch ' + i + (i % 4 ? ' · Platform check complete.' : ' · ' + 'Platform change. '.repeat(10)),
        })) });
        document.body.append(chat);
    });
    const list = page.locator('#preloaded [data-part=history]');
    await expect(list.locator('[data-message="9999"]')).toBeInViewport();
    await expect.poll(() => list.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(3);
    await expect(page.locator('#preloaded [data-command=latest]')).toHaveCount(0);
    await list.evaluate(el => { el.scrollTop = Math.floor(el.scrollHeight / 3); });
    await expect(page.locator('#preloaded [data-command=latest]')).toBeVisible();
    await expect(list.locator('[data-message="9999"]')).toHaveCount(0);
});

test.describe('compact chat', () => {
    test.use({ hasTouch: true, viewport: { width: 360, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });

    test('wraps and mirrors long messages while resizing', async ({ page }) => {
        const chat = page.locator(basic);
        await chat.evaluate(el => el.setAttribute('dir', 'rtl'));
        const input = chat.getByRole('textbox');
        await input.fill('مرحبا ' + 'path/'.repeat(60));
        await chat.getByRole('button', { name: 'Send message' }).tap();
        const bubble = chat.locator('[data-role=user]').last();
        await expect(bubble).toContainText('مرحبا');
        for (const width of [360, 960, 320]) {
            await page.setViewportSize({ width, height: 800 });
            await expect.poll(() => chat.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
            const port = chat.getByRole('list');
            await expect.poll(() => port.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
            await expect.poll(() => port.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3);
        }
    });
});
