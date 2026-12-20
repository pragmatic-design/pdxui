// A computed whose `equals` says nothing changed keeps the value it had, not an equal copy.
//
// With `equals`, a computed recomputes as soon as a source changes and tells its readers only of a
// change. It did not tell them, and it kept the NEW value all the same: a reader that read it again
// for another reason got a different object, equal by `equals` and not by `Object.is`. pdx-data-grid
// compares what its body draws with `Object.is`, its strings among them, through
// `computed(…, { equals: sameStrings })`: another component's strings arriving while a reload was
// loading redrew the whole body (a lazily loaded `pdx-spinner`, in a browser, once per cold page). A
// signal written with an `equals` that holds keeps its value too: the two now agree.

import { describe, it, expect } from 'vitest';
import { signal, computed, effect } from '../src/index';

const sameKeys = (a: Record<string, string>, b: Record<string, string>) =>
    Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

describe('a computed with equals, when its value did not change', () => {
    it('keeps the value it had: the same object, not an equal one', () => {
        const other = signal(0);
        const strings = computed(() => { other(); return { title: 'Grid' }; }, { equals: sameKeys });
        let runs = 0;
        effect(() => { strings(); runs++; });
        const before = strings();

        other.set(1);

        expect(runs, 'a reader was told of a value that did not change').toBe(1);
        expect(strings(), 'an equal copy took the place of the value readers already hold').toBe(before);
    });

    it('a reader that runs for another source reads the value it already had', () => {
        const other = signal(0);
        const loading = signal(false);
        const strings = computed(() => { other(); return { title: 'Grid' }; }, { equals: sameKeys });
        const seen: unknown[] = [];
        effect(() => { loading(); seen.push(strings()); });

        other.set(1);       // another component's strings arrive: equal, no run
        loading.set(true);  // the reader runs for its own reason

        expect(seen).toHaveLength(2);
        expect(seen[1], 'the reader saw a new object and took it for a change').toBe(seen[0]);
    });

    it('control: a real change is the new value, and readers run for it', () => {
        const title = signal('Grid');
        const strings = computed(() => ({ title: title() }), { equals: sameKeys });
        const seen: string[] = [];
        effect(() => { seen.push(strings().title); });

        title.set('Griglia');

        expect(seen).toEqual(['Grid', 'Griglia']);
    });
});
