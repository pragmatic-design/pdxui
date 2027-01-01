// A library string bound to an element (`uiAttr`, `uiText`, `uiProp`) is read and written once when it
// is bound, and again when the locale's strings change. The registry forgets the bindings of elements
// that were collected every few hundred registrations: that sweep must not read or write the live ones.
// It did: every 512th binding re-read and re-wrote every attribute, text and property bound on the
// page, a select's options rebuilt with them.

import { it, expect, vi } from 'vitest';
import { uiAttr, uiProp } from '../../src/shared/i18n';

it('binding many library strings reads and writes each once', () => {
    const reads: ReturnType<typeof vi.fn>[] = [];
    const elements: HTMLElement[] = [];
    // Past two sweeps of the registry, whatever was bound before this test.
    for (let i = 0; i < 1200; i++) {
        const el = document.createElement('div');
        const read = vi.fn(() => `label ${i}`);
        uiAttr(el, 'aria-label', read);
        reads.push(read);
        elements.push(el);
    }
    expect(reads.filter((read) => read.mock.calls.length !== 1).length, 'bindings read more than once').toBe(0);
    expect(elements[0].getAttribute('aria-label')).toBe('label 0');
});

it('a sweep does not assign a bound property again', () => {
    const el = document.createElement('div') as HTMLElement & { options?: unknown[] };
    const build = vi.fn(() => [{ value: 'a' }]);
    uiProp(el, 'options', build);
    const first = el.options;
    for (let i = 0; i < 1200; i++) uiAttr(document.createElement('span'), 'title', () => 'x');
    expect(build).toHaveBeenCalledTimes(1);
    expect(el.options, 'the property still holds the value it was given').toBe(first);
});
