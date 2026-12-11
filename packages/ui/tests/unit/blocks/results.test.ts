// The result blocks (#1693), each drawn on its own: 403, 404, 500, maintenance and success. What the
// app passes reaches the text (the refused address, the failure's id, the time it will be back), and
// each action goes where its prop says. The router is mocked: a block calls it, and the test reads
// what it was asked.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, tick } from '../helpers';
import { record } from './auth-helpers';

const router = vi.hoisted(() => ({ navigate: vi.fn(), retryNavigation: vi.fn() }));
vi.mock('@pdxui/router', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    navigate: router.navigate,
    retryNavigation: router.retryNavigation,
}));

import '../../../../blocks/result-403/result-403.pdx';
import '../../../../blocks/result-404/result-404.pdx';
import '../../../../blocks/result-500/result-500.pdx';
import '../../../../blocks/result-maintenance/result-maintenance.pdx';
import '../../../../blocks/result-success/result-success.pdx';

/** The block mounted with `props`, after pdx-empty-state has built its markup. */
async function block(tag: string, props: Record<string, unknown> = {}): Promise<HTMLElement> {
    const el = document.createElement(tag);
    Object.assign(el, props);
    document.body.appendChild(el);
    await tick();
    await tick();
    return el;
}

/** The `n`th action (0 the first) of a result page. */
const action = (el: Element, n: number) => el.querySelectorAll('.result-actions pdx-button')[n]?.querySelector('button') as HTMLElement | null;

describe('result blocks', () => {
    afterEach(() => {
        cleanup();
        router.navigate.mockClear();
        router.retryNavigation.mockClear();
    });

    it('result-403 names the refused address, and its action goes home', async () => {
        const el = await block('pdx-result-403', { path: '/admin/users', home: '/dashboard' });
        expect(el.querySelector('h1')?.textContent).toBe('This door is locked');
        expect(el.querySelector('.result-path')?.textContent).toBe('/admin/users');
        action(el, 0)?.click();
        expect(router.navigate).toHaveBeenCalledWith('/dashboard');
    });

    it('result-403 with no address says so without naming one', async () => {
        const el = await block('pdx-result-403');
        expect(el.querySelector('.result-text')?.textContent?.trim()).toBe(
            'Your account is not allowed to open this page. Ask an administrator if you need it.');
        expect(el.querySelector('.result-path')).toBeNull();
    });

    it('result-404 names the address it found nothing at, and "Go back" with no page before goes home', async () => {
        const el = await block('pdx-result-404', { path: '/no/such/page', home: '/start' });
        expect(el.querySelector('h1')).not.toBeNull();
        expect(el.querySelector('.result-path')?.textContent).toBe('/no/such/page');
        // A page opened first has nothing to go back to: the second action takes the user home.
        expect(history.length).toBe(1);
        action(el, 1)?.click();
        expect(router.navigate).toHaveBeenCalledWith('/start');
    });

    it('result-500 shows the failure id, and "Try again" announces pdx-retry and asks the router', async () => {
        const el = await block('pdx-result-500', { errorId: 'req-7f3a' });
        expect(el.querySelector('.result-id code')?.textContent).toBe('req-7f3a');
        const retries = record(el, 'pdx-retry');
        action(el, 0)?.click();
        expect(retries).toHaveLength(1);
        expect(router.retryNavigation).toHaveBeenCalledTimes(1);
        action(el, 1)?.click();
        expect(router.navigate).toHaveBeenCalledWith('/');
    });

    it('result-500 with no id shows no id line', async () => {
        const el = await block('pdx-result-500');
        expect(el.querySelector('.result-id')).toBeNull();
    });

    it('result-maintenance says when it will be back, and links the status page only when given', async () => {
        const el = await block('pdx-result-maintenance', { until: '14:00 UTC', status: 'https://status.example.com' });
        expect(el.querySelector('.result-text')?.textContent).toContain('14:00 UTC');
        expect(el.querySelector('.result-code')?.textContent).toBe('Back by 14:00 UTC');
        expect(el.querySelector('.result-link')?.getAttribute('href')).toBe('https://status.example.com');
        cleanup();
        const bare = await block('pdx-result-maintenance');
        expect(bare.querySelector('.result-text')?.textContent).not.toContain('{until}');
        expect(bare.querySelector('.result-code')?.textContent).toBe('Maintenance');
        expect(bare.querySelector('.result-link')).toBeNull();
        expect(action(bare, 0)?.textContent?.trim()).toBe('Try again');
    });

    it('result-success goes to `next` from its first action, and to `again` from its second', async () => {
        const el = await block('pdx-result-success', { next: '/orders/42', again: '/orders/new' });
        action(el, 0)?.click();
        expect(router.navigate).toHaveBeenCalledWith('/orders/42');
        action(el, 1)?.click();
        expect(router.navigate).toHaveBeenCalledWith('/orders/new');
        cleanup();
        const single = await block('pdx-result-success', { again: '' });
        expect(single.querySelectorAll('.result-actions pdx-button')).toHaveLength(1);
    });
});
