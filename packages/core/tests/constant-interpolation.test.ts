// bindInterpolation's `constant`: a value the compiler knows cannot change is written once, by the same
// rule as a reactive one, and creates no effect (#110).

import { describe, it, expect } from 'vitest';
import { bindInterpolation } from '../src/renderer/template';
import { signal, effect } from '../src/reactivity/signal';

function anchorIn(): { host: HTMLElement; anchor: Text } {
    const host = document.createElement('p');
    const anchor = document.createTextNode('');
    host.appendChild(anchor);
    return { host, anchor };
}

describe('bindInterpolation(anchor, value, true)', () => {
    it('writes the value once and does not follow a signal it reads', () => {
        const s = signal('a');
        const { host, anchor } = anchorIn();
        let reads = 0;
        bindInterpolation(anchor, () => { reads++; return s(); }, true);
        expect(host.textContent).toBe('a');
        s.set('b');
        expect(host.textContent, 'a constant binding followed the signal').toBe('a');
        expect(reads).toBe(1);
    });

    it('writes by the same rule as the reactive binding: null is empty text, an array is nodes', () => {
        const a = anchorIn();
        bindInterpolation(a.anchor, () => null, true);
        expect(a.host.textContent).toBe('');

        const b = anchorIn();
        const span = document.createElement('span');
        span.textContent = 'x';
        bindInterpolation(b.anchor, () => ['y', span], true);
        expect(b.host.innerHTML).toBe('y<span>x</span>');
    });

    it('reading inside it does not subscribe the effect it is rendered in', () => {
        const s = signal(1);
        let runs = 0;
        effect(() => {
            runs++;
            const { anchor } = anchorIn();
            bindInterpolation(anchor, () => s(), true);
        });
        s.set(2);
        expect(runs, 'the render around a constant binding re-ran on its signal').toBe(1);
    });

    it('the control: without it, the binding follows the signal', () => {
        const s = signal('a');
        const { host, anchor } = anchorIn();
        bindInterpolation(anchor, () => s());
        s.set('b');
        expect(host.textContent).toBe('b');
    });
});

// A binding holds nothing beside its anchor until a value is not text: from then on it knows the nodes
// it placed. Each change of kind, in both directions, with siblings that must stay where they are.
describe('a reactive interpolation whose value changes kind', () => {
    it('text, a node, an array, nothing, an object, and text again, between two siblings', () => {
        const host = document.createElement('p');
        const anchor = document.createTextNode('');
        host.append('[', anchor, ']');
        const s = signal<unknown>('a');
        bindInterpolation(anchor, () => s());
        expect(host.innerHTML).toBe('[a]');
        expect(host.childNodes[1], 'text is written to the anchor itself').toBe(anchor);

        s.set(7);
        expect(host.innerHTML).toBe('[7]');
        expect(host.childNodes[1]).toBe(anchor);

        const b = document.createElement('b');
        b.textContent = 'x';
        s.set(b);
        expect(host.innerHTML).toBe('[<b>x</b>]');

        const i = document.createElement('i');
        s.set(['y', i, 'z']);
        expect(host.innerHTML).toBe('[y<i></i>z]');

        s.set([]);
        expect(host.innerHTML).toBe('[]');

        s.set(false);
        expect(host.innerHTML).toBe('[]');

        s.set({ toString: () => 'obj' });
        expect(host.innerHTML).toBe('[obj]');

        s.set('end');
        expect(host.innerHTML).toBe('[end]');
        expect(host.childNodes).toHaveLength(3);
    });

    it('a first value that is a node replaces the anchor, and text comes back in its place', () => {
        const host = document.createElement('p');
        const anchor = document.createTextNode('');
        host.append(anchor, '!');
        const em = document.createElement('em');
        const s = signal<unknown>(em);
        bindInterpolation(anchor, () => s());
        expect(host.innerHTML).toBe('<em></em>!');
        s.set('now');
        expect(host.innerHTML).toBe('now!');
    });
});
