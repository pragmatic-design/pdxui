import { afterEach, expect, it, vi } from 'vitest';
import { watchGallery } from '../demo/showcase-new/gallery-sections';

afterEach(() => vi.unstubAllGlobals());

it('reveals the initial anchor once per page even when deferred examples mount', () => {
    const scrollIntoView = vi.fn();
    const heading = { dataset: { exampleKey: 'example' }, closest: () => null, hasAttribute: () => true,
        parentElement: {}, scrollIntoView };
    let page = { querySelectorAll: () => [heading] };
    const observers: Array<() => void> = [];
    vi.stubGlobal('location', { hash: '#sec-example' });
    vi.stubGlobal('MutationObserver', class {
        constructor(run: () => void) { observers.push(run); }
        observe() {}
        disconnect() {}
    });
    vi.stubGlobal('requestAnimationFrame', (work: () => void) => { work(); return 1; });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const stop = watchGallery({ querySelector: () => page } as unknown as Element);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    observers[0]();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    page = { ...page };
    observers[1]();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    stop();
});
