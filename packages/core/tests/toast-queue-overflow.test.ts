// A toast past `maxVisible` waits for a place instead of pushing the oldest one out (#1703). The
// queue's JSDoc always said "the overflow waits its turn"; the code dropped the oldest toast, which
// then disappeared unread while its timer kept running.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createToastQueue } from '../src/component/toast-queue';

afterEach(() => { vi.useRealTimers(); });

describe('toast queue overflow (#1703)', () => {
    it('keeps the toasts past maxVisible waiting, in order', () => {
        const q = createToastQueue({ maxVisible: 5, defaultDuration: 0 });
        for (let i = 1; i <= 7; i++) q.add({ message: `T${i}` });
        expect(q.items().map(t => t.message)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
        expect(q.waiting()).toBe(2);
    });

    it('shows the next waiting toast when a visible one leaves', () => {
        const q = createToastQueue({ maxVisible: 2, defaultDuration: 0 });
        const a = q.add({ message: 'A' });
        q.add({ message: 'B' });
        q.add({ message: 'C' });
        q.dismiss(a);
        expect(q.items().map(t => t.message)).toEqual(['B', 'C']);
        expect(q.waiting()).toBe(0);
    });

    it("starts a waiting toast's timer only when it is shown", () => {
        vi.useFakeTimers();
        const q = createToastQueue({ maxVisible: 1, defaultDuration: 1000 });
        q.add({ message: 'A' });
        q.add({ message: 'B' });
        vi.advanceTimersByTime(1000); // A leaves: B is shown now, with its whole duration ahead
        expect(q.items().map(t => t.message)).toEqual(['B']);
        vi.advanceTimersByTime(999);
        expect(q.items().map(t => t.message)).toEqual(['B']);
        vi.advanceTimersByTime(1);
        expect(q.count()).toBe(0);
    });

    it('dismisses a waiting toast without showing it, and clear() empties both', () => {
        const onDismiss = vi.fn();
        const q = createToastQueue({ maxVisible: 1, defaultDuration: 0, onDismiss });
        q.add({ message: 'A' });
        const b = q.add({ message: 'B' });
        q.add({ message: 'C' });
        q.dismiss(b);
        expect(q.waiting()).toBe(1);
        expect(onDismiss).toHaveBeenCalledTimes(1);
        q.clear();
        expect(q.count()).toBe(0);
        expect(q.waiting()).toBe(0);
        expect(onDismiss).toHaveBeenCalledTimes(3);
    });

    it('updates a waiting toast in place, so a promise toast settles while it waits', () => {
        const q = createToastQueue({ maxVisible: 1, defaultDuration: 0 });
        const a = q.add({ message: 'A' });
        const b = q.add({ message: 'loading', duration: 0 });
        q.update(b, { message: 'done', type: 'success' });
        q.dismiss(a);
        expect(q.items()[0]).toMatchObject({ message: 'done', type: 'success' });
    });
});

describe('toast identity and lifetime', () => {
    it('replaces an explicit id in place, including in the waiting queue', () => {
        vi.useFakeTimers();
        const q = createToastQueue({ maxVisible: 1 });
        q.info('old', { id: 'a', duration: 10 });
        q.info('pending', { id: 'b' });
        q.error('new', { id: 'a', duration: 100 });
        q.success('ready', { id: 'b' });
        expect(q.waiting()).toBe(1);
        vi.advanceTimersByTime(20);
        expect(q.items()[0].message).toBe('new');
        vi.advanceTimersByTime(80);
        expect(q.items()[0].message).toBe('ready');
        expect(q.waiting()).toBe(0);
        q.clear();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('does not restart a timer twice on resume or while still paused on update', () => {
        vi.useFakeTimers();
        const q = createToastQueue();
        const id = q.info('one', { duration: 500 });
        q.pause(id);
        q.update(id, { duration: 100 });
        vi.advanceTimersByTime(500);
        expect(q.count()).toBe(1);
        q.resume(id);
        q.resume(id);
        expect(vi.getTimerCount()).toBe(1);
        vi.advanceTimersByTime(100);
        expect(q.count()).toBe(0);
    });

    it('never lets an old promise settle onto a new notification with the same id', async () => {
        const q = createToastQueue({ defaultDuration: 0 });
        const job = q.promise(Promise.resolve(1), { loading: 'first', success: 'stale', error: 'failed' }, { id: 'work' });
        q.dismiss('work');
        q.info('second', { id: 'work' });
        expect(await job).toBe(1);
        expect(q.items()[0].message).toBe('second');
    });
});

describe('queue ownership during application callbacks', () => {
    it('never adopts a replacement created in onAdd as the owner of the old promise', async () => {
        const q = createToastQueue({ defaultDuration: 0, onAdd(toast) {
            if (toast.message === 'loading') q.info('replacement', { id: toast.id });
        } });
        await q.promise(Promise.resolve(1), { loading: 'loading', success: 'done', error: 'failed' }, { id: 'key' });
        expect(q.items()[0].message).toBe('replacement');
    });

    it.each(['success', 'error'])('leaves a replacement made by the %s formatter in the waiting queue', async outcome => {
        const q = createToastQueue({ maxVisible: 1, defaultDuration: 0 });
        q.info('first', { id: 'first' });
        const replace = () => {
            q.info('replacement', { id: 'key' });
            return 'old result';
        };
        const job = q.promise(outcome === 'error' ? Promise.reject(new Error('fail')) : Promise.resolve(1),
            { loading: 'loading', success: replace, error: replace }, { id: 'key' });
        if (outcome === 'error') await expect(job).rejects.toThrow('fail');
        else await expect(job).resolves.toBe(1);
        q.dismiss('first');
        expect(q.items()[0].message).toBe('replacement');
    });
});
