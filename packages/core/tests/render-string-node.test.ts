// @vitest-environment node
// Rendering to a string in Node (#160), where static generation runs: no DOM, only the server DOM
// (dom-shim.ts), installed before core and the components are imported, as the build will do. A
// component defined with component() is constructed and runs the client's own body() there.

import { describe, it, expect, beforeAll } from 'vitest';
import { installServerDom } from '../src/server/dom-shim';

type Core = {
    html: typeof import('../src/renderer/template').html;
    renderToStringWithReport: typeof import('../src/server/render-string').renderToStringWithReport;
    component: typeof import('../src/component/component').component;
    prop: typeof import('../src/component/component-descriptor').prop;
    signal: typeof import('../src/reactivity/signal').signal;
    when: typeof import('../src/renderer/helpers').when;
    each: typeof import('../src/renderer/helpers').each;
    PART_OPEN: string;
    PART_CLOSE: string;
};
let core: Core;

beforeAll(async () => {
    expect(typeof document, 'this suite runs with no DOM').toBe('undefined');
    installServerDom();
    // One at a time, the reactivity first. Asked for together, the test runner handed
    // component-strings.ts a signal.ts whose body had not run yet (it was still waiting for its own
    // imports), and the `computed` it calls at load failed on `currentOwner` — on CI, under coverage.
    const signals = await import('../src/reactivity/signal');
    const template = await import('../src/renderer/template');
    const render = await import('../src/server/render-string');
    const comp = await import('../src/component/component');
    const descriptor = await import('../src/component/component-descriptor');
    const helpers = await import('../src/renderer/helpers');
    core = {
        html: template.html, renderToStringWithReport: render.renderToStringWithReport, component: comp.component,
        prop: descriptor.prop, signal: signals.signal, PART_OPEN: render.PART_OPEN, PART_CLOSE: render.PART_CLOSE,
        when: helpers.when, each: helpers.each,
    };
});

describe('renderToString in Node', () => {
    it('renders a component given null for a platform property, with no browser to read (#1263)', () => {
        const { html, component } = core;
        component('node-tabbed', { render: () => html`<i>x</i>` });
        const { html: markup, skipped } = core.renderToStringWithReport(() =>
            html`<node-tabbed :tabindex=${() => null}></node-tabbed>`);
        expect(skipped, 'the server render read a browser global').toEqual([]);
        expect(markup).not.toContain('tabindex');
    });

    it('renders a template', () => {
        const { html, signal, PART_OPEN, PART_CLOSE } = core;
        const count = signal(3);
        const { html: markup } = core.renderToStringWithReport(() => html`<p class="n" :title=${() => `${count()} items`}>${count}</p>`);
        expect(markup).toBe(`<p class="n" title="3 items">${PART_OPEN}3${PART_CLOSE}</p>`);
    });

    it('renders a component: props from attributes and properties, setup, its own template, a slot', () => {
        const { html, component, prop, PART_OPEN, PART_CLOSE } = core;
        component('node-card', {
            props: { label: prop('none'), count: prop(0, { type: Number }), items: prop<string[]>([]) },
            variants: { size: ['md', 'lg'] },
            setup: (ctx) => ({ total: () => ctx.count() + ctx.items().length }),
            render: (ctx) => html`<div class="card"><h2>${ctx.label}</h2><span>${() => ctx.total()}</span><slot></slot></div>`,
        });
        const { html: markup, skipped } = core.renderToStringWithReport(() =>
            html`<node-card label="Hi" count="2" size="lg" :items=${['a', 'b']}><em>child</em></node-card>`);
        expect(skipped).toEqual([]);
        expect(markup).toContain('<node-card');
        expect(markup).toMatch(/data-pdx-ssr="\d+"/);
        expect(markup).toContain('size="lg"');
        expect(markup).toContain(`<h2>${PART_OPEN}Hi${PART_CLOSE}</h2>`);
        expect(markup).toContain(`<span>${PART_OPEN}4${PART_CLOSE}</span>`);
        expect(markup, 'the child is projected where the slot was').toContain('<!--pdx-slot:1:--><em>child</em><!--/pdx-slot--></div>');
        expect(markup).not.toContain('<slot');
    });

    it('renders a component whose template has a when() and an each(), with no document', () => {
        const { html, component, prop, when, each } = core;
        component('node-list', {
            props: { rows: prop<{ id: number; name: string }[]>([]) },
            render: (ctx) => html`<ul>${when(() => ctx.rows().length > 0,
                () => html`${each(() => ctx.rows(), 'id', (r) => html`<li>${r.name}</li>`)}`,
                () => html`<li class="empty">none</li>`)}</ul>`,
        });
        const { html: markup, skipped } = core.renderToStringWithReport(() =>
            html`<node-list :rows=${[{ id: 1, name: 'one' }, { id: 2, name: 'two' }]}></node-list>`);
        expect(skipped).toEqual([]);
        expect(markup).toContain('<!--when-->');
        expect(markup).toContain('<!--repeat-start-->');
        expect(markup).toContain('two');
        expect(markup).not.toContain('none');
    });

    it('a component that reaches for document renders as an empty host, and is reported', () => {
        const { html, component } = core;
        component('node-imperative', {
            setup: () => { const el = document.createElement('div'); return { el }; },
            render: () => html`<p>never</p>`,
        });
        const { html: markup, skipped } = core.renderToStringWithReport(() => html`<node-imperative></node-imperative>`);
        expect(markup).toContain('<node-imperative');
        expect(markup).not.toContain('never');
        expect(skipped).toHaveLength(1);
        expect(skipped[0].tag).toBe('node-imperative');
        expect(skipped[0].reason).toMatch(/document/);
        expect(skipped[0].global, 'the global it read, which a static build stops on').toBe('document');
    });

    it('so does one whose template reads it — in a value, a condition — and the page around it renders', () => {
        // The template's values are read while its markup is written, after the body returned: a read
        // there is the component's as much as one in its setup.
        const { html, component, when } = core;
        component('node-reads-in-template', {
            render: () => html`<p>${when(() => document.visibilityState === 'visible', () => html`<b>seen</b>`)}</p>`,
        });
        const { html: markup, skipped } = core.renderToStringWithReport(() =>
            html`<main><h1>Page</h1><node-reads-in-template></node-reads-in-template></main>`);
        expect(markup).toContain('<h1>Page</h1>');
        expect(markup).toMatch(/<node-reads-in-template [^>]*data-pdx-ssr="\d+"[^>]*><\/node-reads-in-template>/);
        expect(skipped).toHaveLength(1);
        expect(skipped[0].tag).toBe('node-reads-in-template');
        expect(skipped[0].global).toBe('document');
        expect(skipped[0].at, 'where it read it').toMatch(/render-string-node\.test\.ts:\d+:\d+/);
    });
});
