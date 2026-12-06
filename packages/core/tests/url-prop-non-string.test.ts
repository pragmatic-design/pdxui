// A component's prop with a URL name, bound to something that is not a string (#1731).
//
// `href`, `src`, `action`, `formaction` and `poster` go through the URL sanitiser, a component's prop
// included (#1346): `<pdx-card :href>` hands its value to an <a>. But `pdx-popconfirm`'s `action` is a
// function and `pdx-button`'s an object, and the sanitiser stringified them: the function arrived null
// (its source has a newline, a control character), the object as "[object Object]". On a custom
// element, a function or an object is assigned as it is — the binding cannot navigate to it, and the
// element that finally loads a URL sanitises it again. A string, and every native element, keep the
// sanitiser.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { bindUrl } from '../src/renderer/bound-attribute';
import { html } from '../src/index';

describe('bindUrl on a custom element', () => {
    it('assigns a function as it is', () => {
        const el = document.createElement('probe-url-fn') as HTMLElement & { action?: unknown };
        const run = () => {
            return Promise.resolve();
        };
        bindUrl(el, 'action', 'action', () => run);
        expect(el.action).toBe(run);
    });

    it('assigns an object as it is', () => {
        const el = document.createElement('probe-url-obj') as HTMLElement & { action?: unknown };
        const command = { name: 'save' };
        bindUrl(el, 'action', 'action', command, 1);
        expect(el.action).toBe(command);
    });

    it('control — still drops a javascript: string', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const el = document.createElement('probe-url-str') as HTMLElement & { href?: unknown };
        bindUrl(el, 'href', 'href', 'javascript:alert(1)', 1);
        expect(el.href).toBeUndefined();
        warn.mockRestore();
    });

    it('control — a native <form> is not given a function', () => {
        const form = document.createElement('form');
        bindUrl(form, 'action', 'action', () => () => 1);
        expect(typeof (form as unknown as { action: unknown }).action).toBe('string');
    });
});

describe('html`` on a custom element', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('a reactive binding assigns a function as it is', () => {
        const run = () => {
            return Promise.resolve();
        };
        document.body.appendChild(html`<probe-url-tpl :action=${() => run}></probe-url-tpl>` as unknown as Node);
        const el = document.querySelector('probe-url-tpl') as HTMLElement & { action?: unknown };
        expect(el.action).toBe(run);
    });

    it('a static binding assigns an object as it is', () => {
        const command = { name: 'save' };
        document.body.appendChild(html`<probe-url-tpl2 :action=${command}></probe-url-tpl2>` as unknown as Node);
        const el = document.querySelector('probe-url-tpl2') as HTMLElement & { action?: unknown };
        expect(el.action).toBe(command);
    });
});
