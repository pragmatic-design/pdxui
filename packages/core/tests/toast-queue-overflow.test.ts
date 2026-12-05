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
