// The result blocks (#1693): 403, 404, 500, maintenance and success, each on pdx-empty-state. What the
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

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement | null;

describe('result blocks', () => {
    afterEach(() => {
        cleanup();
        router.navigate.mockClear();
        router.retryNavigation.mockClear();
    });

    it('result-403 names the refused address, and its action goes home', async () => {
        const el = await block('pdx-result-403', { path: '/admin/users', home: '/dashboard' });
        expect(part(el, 'title')?.getAttribute('aria-level')).toBe('1');
        expect(part(el, 'description')?.textContent).toContain('/admin/users');
        part(el, 'action')?.click();
        expect(router.navigate).toHaveBeenCalledWith('/dashboard');
    });

    it('result-403 with no address says so without naming one', async () => {
        const el = await block('pdx-result-403');
        expect(part(el, 'description')?.textContent).toBe(
            'Your account is not allowed to open this page. Ask an administrator if you need it.');
    });

    it('result-404 names the address it found nothing at', async () => {
        const el = await block('pdx-result-404', { path: '/no/such/page' });
        expect(part(el, 'description')?.textContent).toContain('/no/such/page');
    });

    it('result-500 shows the failure id, and "Try again" announces pdx-retry and asks the router', async () => {
        const el = await block('pdx-result-500', { errorId: 'req-7f3a' });
        expect(el.querySelector('.result-id code')?.textContent).toBe('req-7f3a');
        const retries = record(el, 'pdx-retry');
        part(el, 'action')?.click();
        expect(retries).toHaveLength(1);
        expect(router.retryNavigation).toHaveBeenCalledTimes(1);
        expect(el.querySelector('.result-link')?.getAttribute('href')).toBe('/');
    });

    it('result-500 with no id shows no id line', async () => {
        const el = await block('pdx-result-500');
        expect(el.querySelector('.result-id')).toBeNull();
    });

    it('result-maintenance says when it will be back, and links the status page only when given', async () => {
        const el = await block('pdx-result-maintenance', { until: '14:00 UTC', status: 'https://status.example.com' });
        expect(part(el, 'description')?.textContent).toContain('14:00 UTC');
        expect(el.querySelector('.result-link')?.getAttribute('href')).toBe('https://status.example.com');
        cleanup();
        const bare = await block('pdx-result-maintenance');
        expect(part(bare, 'description')?.textContent).not.toContain('{until}');
        expect(bare.querySelector('.result-link')).toBeNull();
        expect(part(bare, 'action')?.textContent).toBe('Try again');
    });

    it('result-success goes to `next` from its action, and to `again` from its link', async () => {
        const el = await block('pdx-result-success', { next: '/orders/42', again: '/orders/new' });
        part(el, 'action')?.click();
        expect(router.navigate).toHaveBeenCalledWith('/orders/42');
        expect(el.querySelector('.result-link')?.getAttribute('href')).toBe('/orders/new');
        cleanup();
        const single = await block('pdx-result-success', { again: '' });
        expect(single.querySelector('.result-link')).toBeNull();
    });
});
