import { afterAll, expect, it, vi } from 'vitest';
import { currentQuery, currentSearch } from '../src/state';

// Model the address on a fresh page before state.ts evaluates. Loading core is
// part of importing the router, just as in the other isolated router suites.
const original = vi.hoisted(() => {
    const href = location.href;
    history.replaceState(null, '', '/infra/search?find=desk&find=lamp&lang=en');
    return href;
});

afterAll(() => history.replaceState(null, '', original));

it('a direct visit exposes the address before the first route loader completes', () => {
    expect(currentSearch()).toBe('?find=desk&find=lamp&lang=en');
    expect(currentSearch()).toBe(location.search);
    expect(currentQuery()).toEqual({ find: 'lamp', lang: 'en' });
});
