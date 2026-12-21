// An error nothing catches says so on the page, in development (#1996).
//
// A component whose render threw was left empty, and a block whose branch threw on a later change
// was emptied: the old branch removed, the new one never placed. Only the console said why. With no
// boundary to take the error, development now puts a box where the content should be, naming the
// component and its file, and the error still goes where it went: thrown, and to the console or the
// global handlers. With a boundary the boundary renders its fallback, and no box is drawn.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { signal, computed } from '../src/reactivity/signal';
import { html } from '../src/renderer/template';
import { whenBlock, match } from '../src/renderer/helpers';
import { whenChain } from '../src/renderer/when-chain';
import { errorBoundary } from '../src/renderer/error-boundary';
import { component } from '../src/component/component';
import { onGlobalError, clearGlobalErrorHandlers } from '../src/component/global-error';

let tagId = 0;
const uniqueTag = () => `dev-error-box-${tagId++}`;

let globalErrors: Error[] = [];

beforeEach(() => {
    document.body.innerHTML = '';
    globalErrors = [];
    clearGlobalErrorHandlers();
    onGlobalError((err) => { globalErrors.push(err); return true; });
});
afterEach(() => clearGlobalErrorHandlers());

const box = (root: ParentNode) => root.querySelector('[data-pdx-error]');

/** A branch whose content throws: what a template that reads a missing field renders. */
const throwing = (): Node => { throw new Error('branch-boom'); };

describe('a component whose render throws', () => {
    it('shows a box naming it and its file, and the error is still thrown', () => {
        const tag = uniqueTag();
        component(tag, { file: 'src/pages/broken.pdx', render: () => { throw new Error('render-boom'); } });
        const el = document.createElement(tag);
        expect(() => document.body.appendChild(el)).toThrow('render-boom');
        const b = box(el);
        expect(b, 'no box in place of the content').not.toBeNull();
        expect(b!.getAttribute('role')).toBe('alert');
        expect(b!.textContent).toContain(`<${tag}>`);
        expect(b!.textContent).toContain('src/pages/broken.pdx');
        expect(b!.textContent).toContain('render-boom');
    });

    it('inside a boundary renders the fallback, and no box', () => {
        const tag = uniqueTag();
        component(tag, { render: () => { throw new Error('render-boom'); } });
        const host = document.createElement('div');
        host.appendChild(errorBoundary(() => document.createElement(tag), (e: Error) => html`<p class="fallback">${e.message}</p>`));
        document.body.appendChild(host);
        expect(host.querySelector('.fallback')?.textContent).toBe('render-boom');
        expect(box(host)).toBeNull();
    });
});

describe('a block whose branch throws on a later change', () => {
    /** A component rendering `block(show)` in a <div class="b">, with `show` false at mount. */
    function mount(block: (show: () => boolean) => DocumentFragment): { el: HTMLElement; show: ReturnType<typeof signal<boolean>> } {
        const show = signal(false);
        const tag = uniqueTag();
        component(tag, { file: 'src/pages/list.pdx', render: () => html`<div class="b">${block(() => show())}</div>` });
        const el = document.createElement(tag);
        document.body.appendChild(el);
        return { el, show };
    }

    it('@if: a box stands in the block, naming the component, and the error reaches the global handler', () => {
        const { el, show } = mount((s) => whenBlock(s, throwing, () => html`<span class="else">else</span>`));
        expect(el.querySelector('.else')).not.toBeNull();
        show.set(true);
        const b = box(el.querySelector('.b')!);
        expect(b, 'the block was left empty').not.toBeNull();
        expect(b!.textContent).toContain(`<${el.localName}>`);
        expect(b!.textContent).toContain('src/pages/list.pdx');
        expect(b!.textContent).toContain('branch-boom');
        expect(globalErrors.map((e) => e.message)).toEqual(['branch-boom']);
        // The next change replaces the box like any branch.
        show.set(false);
        expect(box(el)).toBeNull();
        expect(el.querySelector('.else')).not.toBeNull();
    });

    it('@if / @else if: the same', () => {
        const { el, show } = mount((s) => whenChain(() => (s() ? 0 : 1), [throwing, () => html`<span class="else">else</span>`]));
        show.set(true);
        expect(box(el.querySelector('.b')!)?.textContent).toContain('branch-boom');
    });

    it('@switch: the same', () => {
        const { el, show } = mount((s) => match(() => (s() ? 'a' : 'b'), { a: throwing, b: () => html`<span>b</span>` }));
        show.set(true);
        expect(box(el.querySelector('.b')!)?.textContent).toContain('branch-boom');
    });

    it('inside a boundary renders the fallback, and no box', () => {
        const show = signal(false);
        const label = computed(() => show());
        const host = document.createElement('div');
        host.appendChild(errorBoundary(
            () => html`<div class="b">${whenBlock(() => label(), throwing)}</div>`,
            (e: Error) => html`<p class="fallback">${e.message}</p>`,
        ));
        document.body.appendChild(host);
        show.set(true);
        expect(host.querySelector('.fallback')?.textContent).toBe('branch-boom');
        expect(box(host)).toBeNull();
    });
});
