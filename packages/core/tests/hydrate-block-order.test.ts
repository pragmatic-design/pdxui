// A hydrated block decides before its content reads.
//
// Mounted, a block's own effect is created first and its content's effects inside it, so a write that
// both read reaches the block first: it drops the branch, and the branch's bindings never see a value
// the condition guards against. Hydrating adopted the branch first and followed the block after, so
// the order was the reverse: `@if (cell.colors) { {{ cell.colors[0] }} }` threw when `colors` became
// null, in a page the server rendered and never in one the client mounted.

import { describe, it, expect, afterEach, beforeAll, vi } from 'vitest';
import { html } from '../src/renderer/template';
import { when, match, eachRow } from '../src/renderer/helpers';
import { whenChain } from '../src/renderer/when-chain';
import { renderToString } from '../src/server/render-string';
import { hydrateChildren } from '../src/hydrate/adopt';
import { installHydration } from '../src/hydrate/host';
import { signal } from '../src/reactivity/signal';

beforeAll(() => installHydration());

const pages: HTMLElement[] = [];
afterEach(() => { for (const p of pages.splice(0)) p.remove(); });

type Cell = { colors: string[] | null };

/** Hydrate `render()` over its own server markup, then run `change` and return what it threw or logged. */
function errorsAfter(render: () => DocumentFragment, change: () => void): { page: HTMLElement; errors: unknown[] } {
    const p = document.createElement('div');
    p.innerHTML = renderToString(render);
    document.body.appendChild(p);
    pages.push(p);
    hydrateChildren(p, render);
    const errors: unknown[] = [];
    const logged = vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(args); });
    const onError = (e: ErrorEvent) => { errors.push(e.error ?? e.message); e.preventDefault(); };
    window.addEventListener('error', onError);
    try { change(); } catch (e) { errors.push(e); }
    finally {
        window.removeEventListener('error', onError);
        logged.mockRestore();
    }
    return { page: p, errors };
}

describe('a hydrated block runs before the content it guards', () => {
    it('when(): the branch is gone before its binding reads the value', () => {
        const cell = signal<Cell>({ colors: ['red'] });
        const { page: p, errors } = errorsAfter(
            () => html`<p>${when(() => !!cell().colors, () => html`<b>${() => cell().colors![0]}</b>`)}</p>`,
            () => cell.set({ colors: null }),
        );
        expect(errors).toEqual([]);
        expect(p.querySelector('b')).toBeNull();
    });

    it('whenChain(): the same, for the branch a chain picked', () => {
        const cell = signal<Cell>({ colors: ['red'] });
        const { page: p, errors } = errorsAfter(
            () => html`<p>${whenChain(() => (cell().colors ? 0 : 1), [() => html`<b>${() => cell().colors![0]}</b>`, () => html`<i>none</i>`])}</p>`,
            () => cell.set({ colors: null }),
        );
        expect(errors).toEqual([]);
        expect(p.querySelector('p')!.innerHTML).toContain('<i>none</i>');
    });

    it('match(): the same, for the case a switch picked', () => {
        const cell = signal<Cell>({ colors: ['red'] });
        const { page: p, errors } = errorsAfter(
            () => html`<p>${match(() => (cell().colors ? 'some' : 'none'), { some: () => html`<b>${() => cell().colors![0]}</b>`, none: () => html`<i>none</i>` })}</p>`,
            () => cell.set({ colors: null }),
        );
        expect(errors).toEqual([]);
        expect(p.querySelector('p')!.innerHTML).toContain('<i>none</i>');
    });

    it('a list: its rows are gone before their bindings read the value', () => {
        const user = signal<{ tags: string[]; name: { first: string } | null }>({ tags: ['a', 'b'], name: { first: 'Ada' } });
        const { page: p, errors } = errorsAfter(
            () => html`<ul>${eachRow(() => user().tags, (_tag: string, i: number) => i, (tag: () => string) => html`<li>${() => user().name!.first + tag()}</li>`)}</ul>`,
            () => user.set({ tags: [], name: null }),
        );
        expect(errors).toEqual([]);
        expect(p.querySelectorAll('li')).toHaveLength(0);
    });
});
