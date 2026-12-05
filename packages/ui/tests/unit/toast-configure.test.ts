// `configureToasts()` sets the global toast queue's options (#1703). The service used to create the
// queue with no options, so `maxVisible` could never be anything but 5. Each test takes a fresh
// service module: the queue is a module singleton, created once.
import { describe, it, expect, beforeEach, vi } from 'vitest';

type ToastModule = typeof import('../../src/toast/toast-service');

let service: ToastModule;

beforeEach(async () => {
    vi.resetModules();
    service = await import('../../src/toast/toast-service');
});

describe('configureToasts (#1703)', () => {
    it("sets the global queue's maxVisible", () => {
        service.configureToasts({ maxVisible: 2 });
        for (const m of ['A', 'B', 'C']) service.toast.info(m);
        const q = service.getToastQueue();
        expect(q.count()).toBe(2);
        expect(q.waiting()).toBe(1);
    });

    it('refuses to configure a queue that is already in use', () => {
        service.toast.info('first');
        expect(() => service.configureToasts({ maxVisible: 3 })).toThrow(/before the first toast/);
    });
});
