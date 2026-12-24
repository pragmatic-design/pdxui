// @vitest-environment node
// Signal creation must be able to report a failure during module evaluation,
// before the first locale or a component's setup has finished loading.
import { expect, it, vi } from 'vitest';
import { dispatchGlobalError, onGlobalError } from '../src/component/global-error';

vi.mock('../src/reactivity/signal', () => {
    throw new Error('Global reporting imported signals during their own initialization');
});

it('can report an error before signals finish initializing', () => {
    const listener = vi.fn(() => true);
    const release = onGlobalError(listener);
    try {
        const error = new Error('setup');
        dispatchGlobalError(error, { source: 'effect' });
        expect(listener).toHaveBeenCalledWith(error, { source: 'effect' });
    } finally {
        release();
    }
});
