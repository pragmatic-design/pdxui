// `configureToasts()` sets the global toast queue's options (#1703). The service used to create the
// queue with no options, so `maxVisible` could never be anything but 5.
//
// The queue is a module singleton. Vitest gives each test file its own module graph, so this file
// starts with no queue; the two steps are one test because the second depends on the first having
// created it. (A fresh import per test, with resetModules, reloaded core each time: over 10 s under
// the pre-push's load.)
import { describe, it, expect } from 'vitest';
import { configureToasts, getToastQueue, toast } from '../../src/toast/toast-service';

describe('configureToasts (#1703)', () => {
    it("sets the global queue's maxVisible, then refuses to configure the queue in use", () => {
        configureToasts({ maxVisible: 2 });
        for (const m of ['A', 'B', 'C']) toast.info(m, { duration: 0 });
        const q = getToastQueue();
        expect(q.count()).toBe(2);
        expect(q.waiting()).toBe(1);

        expect(() => configureToasts({ maxVisible: 3 })).toThrow(/before the first toast/);
        toast.clear();
    });
});
