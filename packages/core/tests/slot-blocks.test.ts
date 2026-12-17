// A consumer's block among a component's children (#1957): an `@if` whose branch is an element for a
// named slot. Its two markers were host children with no `slot=`: they went to the default slot, or
// were dropped where there is none, and the branch the block drew later went next to them — or
// nowhere — and was never taken away. A block is one unit: it goes to the slot its elements name,
// and one empty at mount waits for its first element to know which.
//
// The compiler hands such a block to `slotted()`; these tests do what its output does.
//
// Measured in Chromium too, `packages/showcase/tests/scenario-late-slot.spec.ts`.

import { describe, it, expect, afterEach } from 'vitest';
import { signal } from '../src/reactivity/signal';
import { html } from '../src/renderer/template';
import { whenBlock } from '../src/renderer/helpers';
import { repeat } from '../src/renderer/list';
import { PdxElement } from '../src/component/element';
import { slotProjection } from '../src/component/slots';
import { slotted } from '../src/component/slot-blocks';
import { define } from '../src/component/define';

afterEach(() => { document.body.innerHTML = ''; });

let tagCounter = 0;

/** A component whose template renders `markup`, with slot projection. */
function defineEl(markup: () => DocumentFragment): string {
    const tag = `slot-blocks-${tagCounter++}`;
    class El extends PdxElement {
        static slotProjection = slotProjection;
        body() { return markup(); }
    }
    define(tag, El as unknown as new () => PdxElement);
    return tag;
}

/** The host, its children in place before it connects, as a page has them. */
function mount(tag: string, ...children: Node[]): HTMLElement {
    const host = document.createElement(tag);
    for (const c of children) host.appendChild(c);
    document.body.appendChild(host);
    return host;
}

function button(label: string, slot?: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    if (slot) b.setAttribute('slot', slot);
    return b;
}

const labels = (root: ParentNode, sel: string) => Array.from(root.querySelectorAll(`${sel} button`), (b) => b.textContent);

describe('a consumer block in a named slot (#1957)', () => {
    const header = () => html`<h1><slot></slot></h1><div class="actions"><slot name="actions"></slot></div>`;

    it('an element the block draws after mount goes to the slot it names, leaves with the block, and comes back once', () => {
        const tag = defineEl(header);
        const editing = signal(false);
        const host = mount(tag, button('Export', 'actions'), slotted(whenBlock(() => editing(), () => button('Save', 'actions'))));
        expect(labels(host, '.actions')).toEqual(['Export']);

        editing.set(true);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
        expect(labels(host, 'h1'), 'the default slot took it').toEqual([]);

        editing.set(false);
        expect(labels(host, '.actions')).toEqual(['Export']);

        editing.set(true);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
    });

    it('a block full at mount stays one unit in its slot, and its branch is taken away with it', () => {
        const tag = defineEl(header);
        const editing = signal(true);
        const host = mount(tag, slotted(whenBlock(() => editing(), () => button('Save', 'actions'))));
        expect(labels(host, '.actions')).toEqual(['Save']);

        editing.set(false);
        expect(host.querySelectorAll('button')).toHaveLength(0);
        editing.set(true);
        expect(labels(host, '.actions')).toEqual(['Save']);
    });

    it('with no default slot, the block is not dropped: it draws in its slot when it opens', () => {
        const tag = defineEl(() => html`<div class="actions"><slot name="actions"></slot></div>`);
        const editing = signal(false);
        const host = mount(tag, slotted(whenBlock(() => editing(), () => button('Save', 'actions'))));

        editing.set(true);
        expect(labels(host, '.actions')).toEqual(['Save']);
        editing.set(false);
        expect(host.querySelectorAll('button')).toHaveLength(0);
    });

    it('an element with no slot= goes to the default slot', () => {
        const tag = defineEl(header);
        const on = signal(false);
        const host = mount(tag, slotted(whenBlock(() => on(), () => button('Title'))));

        on.set(true);
        expect(labels(host, 'h1')).toEqual(['Title']);
        expect(labels(host, '.actions')).toEqual([]);
    });

    it('a block of text is the default slot\'s, at mount and when it changes', () => {
        const tag = defineEl(() => html`<button class="b"><slot></slot></button>`);
        const busy = signal(false);
        const text = (s: string) => document.createTextNode(s);
        const host = mount(tag, slotted(whenBlock(() => busy(), () => text('Saving…'), () => text('Save'))));
        expect(host.querySelector('.b')!.textContent).toBe('Save');
        busy.set(true);
        expect(host.querySelector('.b')!.textContent).toBe('Saving…');
    });

    it('a block nested in a block draws in its slot, also when the outer one opens again', () => {
        const tag = defineEl(header);
        const outer = signal(true);
        const inner = signal(false);
        const host = mount(tag, button('Export', 'actions'),
            slotted(whenBlock(() => outer(), () => slotted(whenBlock(() => inner(), () => button('Save', 'actions'))))));

        inner.set(true);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
        outer.set(false);
        expect(labels(host, '.actions')).toEqual(['Export']);
        outer.set(true);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
        expect(labels(host, 'h1')).toEqual([]);
    });

    it('a branch for another slot moves the block there', () => {
        const tag = defineEl(header);
        const which = signal(0);
        const host = mount(tag, slotted(whenBlock(() => which() === 1, () => button('A', 'actions'), () => (which() === 2 ? button('B') : document.createComment('none')))));

        which.set(1);
        expect(labels(host, '.actions')).toEqual(['A']);
        which.set(2);
        expect(labels(host, 'h1')).toEqual(['B']);
        expect(labels(host, '.actions')).toEqual([]);
    });

    it('a list empty at mount draws its rows in their slot, and takes them away', () => {
        const tag = defineEl(header);
        const items = signal<string[]>([]);
        const host = mount(tag, button('Export', 'actions'), slotted(repeat(() => items(), (x) => x, (x) => button(x, 'actions'))));

        items.set(['A', 'B']);
        expect(labels(host, '.actions')).toEqual(['Export', 'A', 'B']);
        items.set(['B']);
        expect(labels(host, '.actions')).toEqual(['Export', 'B']);
        items.set([]);
        expect(labels(host, '.actions')).toEqual(['Export']);
    });

    it('a block keeps its place among the nodes of its slot', () => {
        const tag = defineEl(header);
        const host = mount(tag, slotted(whenBlock(() => true, () => button('First', 'actions'))), button('Second', 'actions'));
        expect(labels(host, '.actions')).toEqual(['First', 'Second']);
    });

    it('a host moved by the app takes its block back whole, and the block still draws in its slot', () => {
        const tag = defineEl(header);
        const editing = signal(true);
        const host = mount(tag, button('Export', 'actions'), slotted(whenBlock(() => editing(), () => button('Save', 'actions'))));
        const other = document.createElement('section');
        document.body.appendChild(other);

        other.appendChild(host);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
        editing.set(false);
        expect(labels(host, '.actions')).toEqual(['Export']);
        editing.set(true);
        expect(labels(host, '.actions')).toEqual(['Export', 'Save']);
    });

    it('an element for a slot the component does not have is drawn nowhere', () => {
        const tag = defineEl(header);
        const on = signal(false);
        const host = mount(tag, slotted(whenBlock(() => on(), () => button('Lost', 'missing'))));

        on.set(true);
        expect(host.querySelectorAll('button')).toHaveLength(0);
    });
});
