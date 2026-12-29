import { expect, it, vi } from 'vitest';
import { showWhenReady } from '../../src/shared/show-when-ready';

it('does not open a late menu for an already aborted action', async () => {
    const button = document.createElement('button');
    document.body.append(button);
    const show = vi.fn();
    try {
        await showWhenReady(button, AbortSignal.abort(), Promise.resolve(42), show);
        expect(show).not.toHaveBeenCalled();
        await showWhenReady(button, new AbortController().signal, Promise.resolve(42), show);
        expect(show).toHaveBeenCalledWith(42);
    } finally { button.remove(); }
});
