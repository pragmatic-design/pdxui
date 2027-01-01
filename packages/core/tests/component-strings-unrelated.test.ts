// A component that registers its strings must not wake the readers of another component's strings.
// Every library component registers its own when its module arrives, and a part loaded on demand
// arrives long after the page was drawn: pdx-app-shell's rail, which reads two of its strings, was
// given new entries each time, and pdx-nav-menu rebuilt under the reader's focus.

import { it, expect } from 'vitest';
import { computed, effect, getComponentString, registerComponentStrings, setComponentStrings } from '../src/index';

it('a derived value that reads one component\'s string is not computed again when another registers', () => {
    registerComponentStrings('unrelated-a', { title: 'Favourites' });
    let computedTimes = 0;
    const entries = computed(() => { computedTimes++; return [getComponentString('unrelated-a', 'title')()]; });
    let runs = 0;
    const stop = effect(() => { void entries(); runs++; });
    expect([computedTimes, runs]).toEqual([1, 1]);

    registerComponentStrings('unrelated-b', { close: 'Close' });
    registerComponentStrings('unrelated-c', { open: 'Open' });
    expect([computedTimes, runs], 'another component\'s strings').toEqual([1, 1]);

    setComponentStrings('unrelated-a', { title: 'Preferiti' });
    expect(entries()).toEqual(['Preferiti']);
    expect([computedTimes, runs], 'its own string').toEqual([2, 2]);
    stop();
});
