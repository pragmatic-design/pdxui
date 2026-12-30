// A value row's binding that reads no signal holds no effect: the row keeps the binding's function and
// runs it again for a new item. Whether an item is reactive is not known when the row is compiled — an
// item may be a store's proxy — so the question is asked at each run instead of once, and the run that
// first reads a signal or leaves a cleanup has the row built again, its binding an effect from the start.

import { describe, it, expect } from 'vitest';
import { eachStatic } from '../src/renderer/helpers';
import { signal, computed, effect, untracked, collectDisposers, collectIfAny, collectRowRuns, runRowRuns } from '../src/reactivity/signal';

/** Build what a row builds: its bindings, in a scope kept only if something registered in it. */
function buildRow(bind: () => void) {
    const [runs, dispose] = collectIfAny(() => untracked(() => collectRowRuns(bind)[1]));
    return { runs: runs!, dispose };
}

describe('a row binding that reads no signal', () => {
    it('keeps no scope for the row, and runs again for a new item', () => {
        const seen: number[] = [];
        let item = 1;
        const row = buildRow(() => { effect(() => { seen.push(item); }); });
        expect(row.dispose, 'the row kept a scope for a binding nothing can run').toBeUndefined();
        expect(row.runs).toHaveLength(1);
        item = 2;
        expect(runRowRuns(row.runs)).toBe(true);
        expect(seen).toEqual([1, 2]);
    });

    it('is still an effect when its first run reads a signal', () => {
        const source = signal('a');
        const seen: string[] = [];
        const row = buildRow(() => { effect(() => { seen.push(source()); }); });
        expect(row.dispose).toBeTypeOf('function');
        source.set('b');
        expect(seen).toEqual(['a', 'b']);
        expect(runRowRuns(row.runs)).toBe(true);
        expect(seen).toEqual(['a', 'b', 'b']);
        row.dispose!();
        source.set('c');
        expect(seen).toEqual(['a', 'b', 'b']);
    });

    it('is still an effect when its first run leaves a cleanup', () => {
        const cleaned: string[] = [];
        const row = buildRow(() => { effect(() => () => { cleaned.push('x'); }); });
        expect(row.dispose).toBeTypeOf('function');
        runRowRuns(row.runs);
        expect(cleaned).toEqual(['x']);
        row.dispose!();
        expect(cleaned).toEqual(['x', 'x']);
    });

    it('asks for the row to be built again at the run that first reads a signal, and stays unsubscribed', () => {
        const source = signal('a');
        let runs = 0;
        let reactive = false;
        const row = buildRow(() => { effect(() => { runs++; if (reactive) source(); }); });
        reactive = true;
        expect(runRowRuns(row.runs)).toBe(false);
        const after = runs;
        source.set('b');
        expect(runs, 'the abandoned row’s binding ran on a write').toBe(after);
    });

    it('asks for the row to be built again at the run that first reads a computed', () => {
        const source = signal(1);
        const double = computed(() => source() * 2);
        let reactive = false;
        const row = buildRow(() => { effect(() => { if (reactive) double(); }); });
        reactive = true;
        expect(runRowRuns(row.runs)).toBe(false);
    });

    it('asks for the row to be built again at the run that first leaves a cleanup, and runs that cleanup', () => {
        const log: string[] = [];
        let n = 0;
        const row = buildRow(() => {
            effect(() => {
                if (++n === 1) return;
                return () => { log.push('clean'); };
            });
        });
        expect(row.dispose).toBeUndefined();
        expect(runRowRuns(row.runs)).toBe(false);
        expect(log).toEqual(['clean']);
    });

    it('leaves the signal it read with no subscriber when it throws', () => {
        const source = signal(0);
        let runs = 0;
        let fail = false;
        const row = buildRow(() => {
            effect(() => {
                runs++;
                if (fail) { source(); throw new Error('boom'); }
            });
        });
        fail = true;
        expect(() => runRowRuns(row.runs)).toThrow('boom');
        const after = runs;
        fail = false;
        source.set(1);
        expect(runs, 'a write ran a binding whose run had thrown').toBe(after);
    });

    it('does not subscribe the effect it runs inside', () => {
        const source = signal(0);
        let reactive = false;
        const row = buildRow(() => { effect(() => { if (reactive) source(); }); });
        reactive = true;
        let outer = 0;
        const [, stop] = collectDisposers(() => effect(() => { outer++; runRowRuns(row.runs); }));
        source.set(1);
        expect(outer, 'the binding’s read subscribed the effect that updated the row').toBe(1);
        stop();
    });
});

describe('a list whose rows read no signal', () => {
    interface Row { id: number; label: string }

    function mount(initial: Row[]) {
        const items = signal(initial);
        const ul = document.createElement('ul');
        let built = 0;
        const [frag, dispose] = collectDisposers(() => eachStatic(() => items(), (r) => r.id, (item) => {
            built++;
            const li = document.createElement('li');
            effect(() => { li.textContent = item().label; });
            return li;
        }));
        ul.appendChild(frag);
        return { items, ul, built: () => built, texts: () => [...ul.querySelectorAll('li')].map((li) => li.textContent), dispose };
    }

    it('shows a new item for a kept key in the same node', () => {
        const list = mount([{ id: 1, label: 'a' }, { id: 2, label: 'b' }]);
        const [first, second] = [...list.ul.querySelectorAll('li')];
        list.items.set([{ id: 1, label: 'a' }, { id: 2, label: 'B' }]);
        expect(list.texts()).toEqual(['a', 'B']);
        expect([...list.ul.querySelectorAll('li')]).toEqual([first, second]);
        expect(list.built()).toBe(2);
        list.dispose();
    });

    it('follows an item that becomes reactive, until its row is removed', () => {
        const label = signal('live');
        let reads = 0;
        const reactive: Row = { id: 2, get label() { reads++; return label(); } };
        const list = mount([{ id: 1, label: 'a' }, { id: 2, label: 'b' }]);
        const first = list.ul.querySelector('li');
        list.items.set([{ id: 1, label: 'a' }, reactive]);
        expect(list.texts()).toEqual(['a', 'live']);
        expect(list.ul.querySelector('li'), 'the row beside it was built again too').toBe(first);
        expect(list.built(), 'only the row whose item became reactive is built again').toBe(3);
        label.set('changed');
        expect(list.texts()).toEqual(['a', 'changed']);

        // The row is an effect's now: its next item updates it in place.
        const live = list.ul.querySelectorAll('li')[1];
        list.items.set([{ id: 1, label: 'a' }, { id: 2, label: 'plain again' }]);
        expect(list.texts()).toEqual(['a', 'plain again']);
        expect(list.ul.querySelectorAll('li')[1]).toBe(live);

        list.items.set([{ id: 1, label: 'a' }, reactive]);
        list.items.set([{ id: 1, label: 'a' }]);
        reads = 0;
        label.set('after');
        expect(reads, 'the removed row still reads its item').toBe(0);
        list.dispose();
    });

    it('follows it on a general reconcile too', () => {
        const label = signal('live');
        const list = mount([{ id: 1, label: 'a' }, { id: 2, label: 'b' }]);
        list.items.set([{ id: 2, get label() { return label(); } }, { id: 1, label: 'a' }]);
        expect(list.texts()).toEqual(['live', 'a']);
        label.set('changed');
        expect(list.texts()).toEqual(['changed', 'a']);
        list.dispose();
    });

    it('stops following a reactive item when the list is disposed', () => {
        const label = signal('live');
        let reads = 0;
        const list = mount([{ id: 1, label: 'a' }]);
        list.items.set([{ id: 1, get label() { reads++; return label(); } }]);
        list.dispose();
        reads = 0;
        label.set('after');
        expect(reads).toBe(0);
    });
});
