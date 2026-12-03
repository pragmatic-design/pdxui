// The hydration a compiled app installs (#1595): `installCompiledHydration()` registers no block's
// adoption, and each module compiled to hydrate registers the kinds its template calls. A block whose kind
// nothing registered is not taken over: its component renders afresh, as on any mismatch.

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';
import { renderToString } from '../src/server/render-string';
import { installCompiledHydration } from '../src/hydrate/host';
import * as hydrateEntry from '../src/hydrate/index';
import { children } from './string-parity';

let seq = 0;

/** A module compiled as a production build compiles it, run, its component defined under `app-<name>`. */
function define(template: string, script: string, name: string, options: { ssr?: boolean; hydrate?: boolean }): string {
    const src = `<template>${template}</template>\n<script>\n${script}\n</script>\n`;
    const { code } = compile(src, `${name}.pdx`, [], undefined, { production: true, ...options });
    // Its imports from core and from core's hydrate entry, read off the modules here.
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core(?:\/hydrate)?';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)({ ...core, ...hydrateEntry });
    return `app-${name}`;
}

const boxes: HTMLElement[] = [];
afterEach(() => { for (const b of boxes.splice(0)) b.remove(); vi.restoreAllMocks(); });

async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
}

/** `markup` parsed detached, then put in the document: its hosts connect with their subtrees. */
function page(markup: string): { box: HTMLElement; written: Element[] } {
    const box = document.createElement('div');
    box.innerHTML = markup;
    const written = Array.from(box.querySelectorAll('*'));
    document.body.appendChild(box);
    boxes.push(box);
    return { box, written };
}

beforeAll(() => {
    installCompiledHydration();
});

const TEMPLATE = '<div>@if (open) { <p>open {{ n }}</p> } @else { <p>closed</p> }</div>'
    + '<ul>@for (rows as r; track r.id) { <li>{{ r.name }}</li> }</ul><button @click="open = !open">t</button>';
const SCRIPT = "let open = $signal(true); let n = $signal(1); let rows = $signal([{ id: 1, name: 'a' }, { id: 2, name: 'b' }]);";

describe('the hydration a compiled app installs', () => {
    it('takes over the blocks a module compiled to hydrate registers itself', async () => {
        const n = ++seq;
        const serverTag = define(TEMPLATE, SCRIPT, `cs${n}`, { ssr: true });
        const clientTag = define(TEMPLATE, SCRIPT, `cc${n}`, { hydrate: true });
        const markup = renderToString(() => new Function('html', `return html\`<${serverTag}></${serverTag}>\``)(core.html))
            .split(serverTag).join(clientTag);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { box, written } = page(markup);
        await settle();
        expect(warn, 'the host adopted its markup instead of rendering afresh').not.toHaveBeenCalled();
        const host = box.firstElementChild as HTMLElement;
        for (const el of written) if (el !== host) expect(host.contains(el), `<${el.localName}> was replaced`).toBe(true);
        host.querySelector('button')!.click();
        await settle();
        expect(host.textContent).toContain('closed');
    });

    it('renders afresh a component whose block nothing registered, and ends as a mount does', async () => {
        const n = ++seq;
        // An html`` component: no module registered the adoption of its `match()` — no test in this file
        // compiles a `@switch`, and a registration lasts as long as the page.
        const tag = `hy-unregistered-${n}`;
        const state = core.signal<'open' | 'closed'>('open');
        core.component(tag, { render: () => core.html`<div>${core.match(() => state(), { open: () => core.html`<p>open</p>`, closed: () => core.html`<p>closed</p>` })}</div>` });
        const markup = renderToString(() => new Function('html', `return html\`<${tag}></${tag}>\``)(core.html));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { box } = page(markup);
        await settle();
        expect(warn.mock.calls.flat().join(' ')).toContain('adoption is not registered');
        const host = box.firstElementChild as HTMLElement;
        expect(host.textContent).toBe('open');
        state.set('closed');
        await settle();
        expect(host.textContent).toBe('closed');
    });

    it('a module compiled without hydrate, as a package dist is, renders afresh and ends as a mount does', async () => {
        const n = ++seq;
        const mounted = page('').box;
        mounted.appendChild(document.createElement(define(TEMPLATE, SCRIPT, `cm${n}`, {})));
        await settle();
        const serverTag = define(TEMPLATE, SCRIPT, `ps${n}`, { ssr: true });
        const clientTag = define(TEMPLATE, SCRIPT, `pc${n}`, {});
        const markup = renderToString(() => new Function('html', `return html\`<${serverTag}></${serverTag}>\``)(core.html))
            .split(serverTag).join(clientTag);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { box } = page(markup);
        await settle();
        // It renders afresh at its first element, before any block: its render builds new nodes, and
        // the registered adoptions have no part in it — it did the same when every kind was registered.
        expect(warn.mock.calls.flat().join(' ')).toContain('markup left after the render');
        const host = box.firstElementChild as HTMLElement;
        expect(children(host)).toBe(children(mounted.firstElementChild as HTMLElement));
    });
});
