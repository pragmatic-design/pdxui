// pdx-toast on the beta contract (#288). It holds the toasts of the global queue and opens nothing
// itself, so it has no open state and no overlay verbs. What it owes the beta: A4 — a toast is a
// `status` (an `alert` for an error) only while it has something to say, so one that was dismissed and
// is sliding out is no longer a live region with its text in it; and its pieces are parts. Measured in
// Chromium.
import { test, expect, type Page } from './contracts/fixture';
import { openPage } from './contracts/measure';

type Api = { __gotcha: { mountBound(): void; toast(): Promise<Record<string, (...a: unknown[]) => string>> } };

async function mount(page: Page): Promise<void> {
    await page.evaluate(() => (window as unknown as Api).__gotcha.mountBound());
    await page.evaluate(async () => (await (window as unknown as Api).__gotcha.toast()).clear());
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Call `toast.<method>(...args)` on the global queue; returns what it returns (an id for an add). */
const toast = (page: Page, method: string, ...args: unknown[]) =>
    page.evaluate(async ([m, a]) => (await (window as unknown as Api).__gotcha.toast())[m as string](...(a as unknown[])), [method, args] as const);

/** The live regions in the stack that carry text, as `role: text`. */
function speakingIn(host: Element): string[] {
    return [...host.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
        .filter((el) => (el.textContent ?? '').trim() !== '' && el.getAttribute('aria-hidden') !== 'true')
        .map((el) => `${el.getAttribute('role')}: ${el.querySelector('.pdx-toast-message')?.textContent ?? el.textContent?.trim()}`);
}
const speaking = (page: Page) => page.locator('#bound pdx-toast').evaluate(speakingIn);

/**
 * Run `toast.<method>(arg)`, then read, one frame later and inside the 300 ms the leaving toasts stay
 * for their exit, how many toasts are in the DOM and which speak. In one call, so the read cannot land
 * after the exit.
 */
const afterOneFrame = (page: Page, method: string, arg?: unknown) =>
    page.evaluate(async ([m, a]) => {
        const t = await (window as unknown as Api).__gotcha.toast();
        if (a === undefined) t[m as string](); else t[m as string](a);
        await new Promise((r) => requestAnimationFrame(r));
        const host = document.querySelector('#bound pdx-toast')!;
        // The same reading as `speakingIn`, which cannot be passed into the page.
        const speakingNow = [...host.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
            .filter((el) => (el.textContent ?? '').trim() !== '' && el.getAttribute('aria-hidden') !== 'true')
            .map((el) => `${el.getAttribute('role')}: ${el.querySelector('.pdx-toast-message')?.textContent ?? el.textContent?.trim()}`);
        return { inDom: host.querySelectorAll('.pdx-toast').length, speaking: speakingNow };
    }, [method, arg] as const);

const items = (page: Page) => page.locator('#bound pdx-toast .pdx-toast');

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=toast-beta-contract'); });

test('a queued toast enters on the first frame after the stack mounts', async ({ page }) => {
    const first = await page.evaluate(async () => {
        const fixture = (window as unknown as Api).__gotcha;
        const queue = await fixture.toast();
        queue.clear();
        queue.success('Already saved', { duration: 0 });
        fixture.mountBound();
        await Promise.resolve();
        await new Promise(resolve => requestAnimationFrame(resolve));
        const active = document.querySelectorAll('#bound pdx-toast [role="status"][data-open]');
        return Array.from(active, el => el.querySelector('.pdx-toast-message')?.textContent);
    });
    expect(first).toEqual(['Already saved']);
});

test.describe('A4: a status only while it has something to say', () => {
    test('control — a toast on screen is a status with its text, an error an alert', async ({ page }) => {
        await mount(page);
        await toast(page, 'success', 'Saved.', { duration: 0 });
        await toast(page, 'error', 'Failed.', { duration: 0 });
        await expect(items(page)).toHaveCount(2);
        await expect.poll(() => speaking(page)).toEqual(['status: Saved.', 'alert: Failed.']);
    });

    test('a dismissed toast stops being a live region at once, while it slides out', async ({ page }) => {
        await mount(page);
        const id = await toast(page, 'success', 'Saved.', { duration: 0 });
        await toast(page, 'info', 'Still here.', { duration: 0 });
        await expect.poll(() => speaking(page)).toEqual(['status: Saved.', 'status: Still here.']);
        // The dismissed one is still in the DOM for its exit, and says nothing.
        expect(await afterOneFrame(page, 'dismiss', id)).toEqual({ inDom: 2, speaking: ['status: Still here.'] });
        await expect(items(page)).toHaveCount(1);
    });

    test('clear() silences every toast at once', async ({ page }) => {
        await mount(page);
        await toast(page, 'warning', 'Low disk.', { duration: 0 });
        await toast(page, 'error', 'Offline.', { duration: 0 });
        await expect.poll(() => speaking(page)).toHaveLength(2);
        expect(await afterOneFrame(page, 'clear')).toEqual({ inDom: 2, speaking: [] });
    });
});

test.describe('parts', () => {
    test('the stack is the root part; a toast and its pieces are parts', async ({ page }) => {
        await mount(page);
        // The action's callback is made in the page: a function does not cross into it.
        await page.evaluate(async () => (await (window as unknown as Api).__gotcha.toast())
            .add({ type: 'success', title: 'Backup', message: 'Done.', duration: 60000, action: { label: 'Undo', onClick: () => {} } }));
        await expect(items(page)).toHaveCount(1);
        // Its own parts: the pdx-icon in a toast's icon part has a root part of its own.
        const parts = await page.locator('#bound pdx-toast').evaluate((host) => [...host.querySelectorAll('[data-part]')]
            .filter((e) => { let p = e.parentElement; while (p && !p.tagName.includes('-')) p = p.parentElement; return p === host; })
            .map((e) => e.getAttribute('data-part')));
        expect(parts).toEqual(['root', 'toast', 'icon', 'title', 'message', 'action', 'close', 'progress']);
    });
});

test('a reused id is live even during the exit animation, including an id with quotes', async ({ page }) => {
    await mount(page);
    const id = 'save "draft"';
    await toast(page, 'info', 'Saving', { id, duration: 0 });
    await expect.poll(() => speaking(page)).toEqual(['status: Saving']);
    await page.evaluate(async id => {
        const api = await (window as unknown as Api).__gotcha.toast();
        api.dismiss(id);
        await new Promise(resolve => requestAnimationFrame(resolve));
        api.error('Failed', { id, duration: 0 });
    }, id);
    await expect.poll(() => speaking(page)).toEqual(['alert: Failed']);
});

test('settling a failed promise changes the announcement to an alert', async ({ page }) => {
    await mount(page);
    await page.evaluate(async () => {
        const api = await (window as unknown as Api).__gotcha.toast();
        const result = api.promise(Promise.reject(new Error('refused')), {
            loading: 'Saving', success: 'Saved', error: 'Failed',
        }, { duration: 0 });
        await Promise.resolve(result).catch(error => {
            if (error.message !== 'refused') throw error;
        });
    });
    await expect.poll(() => speaking(page)).toEqual(['alert: Failed']);
});

test('focus pauses dismissal and adding another message leaves the same progress animation running', async ({ page }) => {
    await mount(page);
    await toast(page, 'info', 'First', { duration: 10000 });
    const first = items(page).first();
    await first.getByRole('button').focus();
    const progress = first.locator('[data-part=progress]');
    await expect(progress).toHaveCSS('animation-play-state', 'paused');
    const before = await progress.evaluateHandle(el => el.getAnimations()[0]);
    await toast(page, 'success', 'Second', { duration: 0 });
    await expect(items(page)).toHaveCount(2);
    expect(await progress.evaluate((el, handle) => el.getAnimations()[0] === handle, before)).toBe(true);
    await items(page).last().getByRole('button').focus();
    await expect(progress).toHaveCSS('animation-play-state', 'running');
});

test('long messages and actions fit every stack position on a narrow phone', async ({ page }) => {
    await mount(page);
    await page.setViewportSize({ width: 320, height: 600 });
    const violations = await page.evaluate(async () => {
        const host = document.querySelector('#bound pdx-toast')!;
        const api = await (window as unknown as Api).__gotcha.toast();
        const violations: string[] = [];
        for (const dir of ['ltr', 'rtl']) {
            host.setAttribute('dir', dir);
            for (const position of ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']) {
                host.setAttribute('position', position);
                api.info('LongReference'.repeat(7), {
                    title: 'Archived', duration: 0, id: 'notice', action: { label: 'Undo', onClick() {} },
                });
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const toast = host.querySelector<HTMLElement>('[data-part=toast]:not([inert])')!;
                for (const animation of toast.getAnimations()) animation.finish();
                const box = toast.getBoundingClientRect();
                const text = toast.querySelector<HTMLElement>('[data-part=message]')!;
                const left = position.endsWith('left') ? 16 : position.endsWith('right') ? innerWidth - 16 - box.width : (innerWidth - box.width) / 2;
                if (Math.abs(box.left - left) > 1 || box.left < 0 || box.right > innerWidth ||
                    text.scrollWidth > text.clientWidth + 1 ||
                    (position.startsWith('top') ? box.top > 17 : box.bottom < innerHeight - 17)) {
                    violations.push(dir + ' ' + position + ' ' + [box.left, box.top, text.clientWidth, text.scrollWidth]);
                }
            }
        }
        return violations;
    });
    expect(violations).toEqual([]);
});
