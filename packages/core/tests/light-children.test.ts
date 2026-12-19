// lightChildren(host) (#1957): the children the author put in a component, as its setup sees them —
// captured and out of the document, before the projection places them — so a component can keep some
// of them out of the page. pdx-tabs' `mount="lazy"` is built on it.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from '../src/renderer/template';
import { component } from '../src/component/component';
import { lightChildren } from '../src/component/element';

let tagId = 0;

beforeEach(() => { document.body.innerHTML = ''; });

describe('lightChildren', () => {
    it('gives a component\'s setup its children, out of the document, before they are projected', () => {
        const tag = `test-light-children-${tagId++}`;
        let seen: { names: string[]; connected: boolean[] } | null = null;
        component(tag, {
            setup(ctx) {
                const children = lightChildren(ctx.el).filter((n): n is Element => n instanceof Element);
                seen = { names: children.map((n) => n.localName), connected: children.map((n) => n.isConnected) };
            },
            render: () => html`<div class="frame"><slot></slot></div>`,
        });
        const host = document.createElement(tag);
        host.innerHTML = '<p>one</p><span>two</span>';
        document.body.appendChild(host);
        expect(seen).toEqual({ names: ['p', 'span'], connected: [false, false] });
        expect(host.querySelector('.frame > p')).not.toBeNull();
    });

    it('lets the setup keep a child\'s content out of the page; the child itself is projected', () => {
        const tag = `test-light-children-${tagId++}`;
        const held = document.createDocumentFragment();
        component(tag, {
            setup(ctx) {
                const panel = lightChildren(ctx.el).find((n) => n instanceof Element && n.localName === 'section') as Element;
                while (panel.firstChild) held.appendChild(panel.firstChild);
            },
            render: () => html`<div class="frame"><slot></slot></div>`,
        });
        const host = document.createElement(tag);
        host.innerHTML = '<p>one</p><section><b>kept out</b></section>';
        document.body.appendChild(host);
        expect(host.querySelector('.frame > section')).not.toBeNull();
        expect(host.querySelector('b')).toBeNull();
        expect(held.querySelector('b')?.isConnected).toBe(false);
    });

    it('is empty for an element that is not a component', () => {
        const div = document.createElement('div');
        div.innerHTML = '<p>one</p>';
        expect(lightChildren(div)).toEqual([]);
    });
});
