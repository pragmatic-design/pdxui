// PDX's context speaks the Web Components context protocol (#103), checked against a provider and a
// consumer written by hand from the proposal, with plain event listeners and no library:
// https://github.com/webcomponents-cg/community-protocols/blob/main/proposals/context.md
//
// The protocol's `context-request` event carries the context key itself, compared by identity, a
// `callback`, and `subscribe`. PDX used to send `{ name: key }` and to read `.name` of what it
// received, so neither side could find a provider from another library.

import { describe, it, expect, beforeEach } from 'vitest';
import { context, provide, inject, clearProviders } from '../src/component/context';
import { signal } from '../src/reactivity/signal';
import { component } from '../src/component/component';
import { html } from '../src/renderer/template';

type Callback = (value: unknown, unsubscribe?: () => void) => void;

/** A `context-request` as the protocol defines it, built by hand. */
function protocolRequest(context: unknown, callback: Callback, subscribe = false): Event {
    const event = new Event('context-request', { bubbles: true, composed: true });
    Object.assign(event, { context, contextTarget: null, callback, subscribe });
    return event;
}

/** A provider written from the proposal: answers a request whose `context` IS its key. */
function protocolProvider(host: HTMLElement, key: unknown, value: unknown): void {
    host.addEventListener('context-request', (e) => {
        const req = e as Event & { context: unknown; callback: Callback };
        if (req.context !== key) return;
        e.stopPropagation();
        req.callback(value);
    });
}

function tree(): { parent: HTMLElement; child: HTMLElement } {
    const parent = document.createElement('div');
    const child = document.createElement('div');
    parent.appendChild(child);
    document.body.appendChild(parent);
    return { parent, child };
}

beforeEach(() => {
    clearProviders();
    document.body.innerHTML = '';
});

describe('the Web Components context protocol', () => {
    // `requestContext` left @pdxui/core (#495): `inject` asks the protocol when no PDX provider has the token.
    it('a protocol provider answers PDX inject, for the token it holds', () => {
        const { parent, child } = tree();
        const Theme = context<string>('theme');
        protocolProvider(parent, Theme, 'dark');
        expect(inject(Theme, child)).toBe('dark');
    });

    it('control — a protocol provider of another token of the same name does not answer it', () => {
        const { parent, child } = tree();
        protocolProvider(parent, context<string>('theme'), 'dark');
        expect(inject(context<string>('theme'), child, 'none')).toBe('none');
    });

    it('PDX provide answers a protocol request', () => {
        const { parent, child } = tree();
        const User = context<{ name: string }>('user');
        provide(User, { name: 'Ada' }, parent);
        let got: unknown;
        child.dispatchEvent(protocolRequest(User, (v) => { got = v; }));
        expect(got).toEqual({ name: 'Ada' });
    });

    it('PDX provide stops the request it answers, and ignores one for another key', () => {
        const { parent, child } = tree();
        const A = context<number>('a');
        provide(A, 1, parent);
        let reachedDocument = 0;
        const count = () => { reachedDocument++; };
        document.addEventListener('context-request', count);
        try {
            child.dispatchEvent(protocolRequest(A, () => {}));
            child.dispatchEvent(protocolRequest(context<number>('b'), () => {}));
        } finally {
            document.removeEventListener('context-request', count);
        }
        expect(reachedDocument, 'only the unanswered request reaches the document').toBe(1);
    });

    it('a subscribing request to a provided signal is called again on each change, until unsubscribe', () => {
        const { parent, child } = tree();
        const theme = signal('light');
        const Theme = context<typeof theme>('theme');
        provide(Theme, theme, parent);
        const seen: unknown[] = [];
        let unsubscribe: (() => void) | undefined;
        child.dispatchEvent(protocolRequest(Theme, (v, u) => { seen.push(v); unsubscribe = u; }, true));
        expect(seen).toEqual(['light']);
        expect(typeof unsubscribe).toBe('function');
        theme.set('dark');
        expect(seen).toEqual(['light', 'dark']);
        unsubscribe!();
        theme.set('blue');
        expect(seen, 'called after unsubscribe').toEqual(['light', 'dark']);
    });

    it('a consumer may unsubscribe inside the first answer', () => {
        const { parent, child } = tree();
        const theme = signal('light');
        const Theme = context<typeof theme>('theme');
        provide(Theme, theme, parent);
        const seen: unknown[] = [];
        child.dispatchEvent(protocolRequest(Theme, (v, u) => { seen.push(v); u?.(); }, true));
        theme.set('dark');
        expect(seen).toEqual(['light']);
    });

    it('the subscription ends when the providing component is destroyed', async () => {
        const theme = signal('light');
        const Theme = context<typeof theme>('theme');
        const seen: unknown[] = [];
        component('pdx-ctx-protocol-host', {
            setup(ctx) { provide(Theme, theme, ctx.el); return {}; },
            render: () => html`<span></span>`,
        });
        const host = document.createElement('pdx-ctx-protocol-host');
        document.body.appendChild(host);
        await Promise.resolve();
        host.querySelector('span')!.dispatchEvent(protocolRequest(Theme, (v) => { seen.push(v); }, true));
        theme.set('dark');
        host.remove();
        theme.set('blue');
        expect(seen).toEqual(['light', 'dark']);
    });

    it('a subscribing request to a plain value is answered once', () => {
        const { parent, child } = tree();
        const Size = context<string>('size');
        provide(Size, 'md', parent);
        const seen: unknown[] = [];
        child.dispatchEvent(protocolRequest(Size, (v) => { seen.push(v); }, true));
        expect(seen).toEqual(['md']);
    });

    it('withdrawal and replacement end only the subscriptions to that registration', () => {
        const { parent, child } = tree();
        const first = signal(1);
        const next = signal(2);
        const key = context<typeof first>('counter');
        const other = context<typeof first>('other');
        const withdraw = provide(key, first, parent);
        const releaseOther = provide(other, first, parent);
        const seen: unknown[] = [];
        const independent: unknown[] = [];
        child.dispatchEvent(protocolRequest(key, v => seen.push(v), true));
        child.dispatchEvent(protocolRequest(other, v => independent.push(v), true));
        const release = provide(key, next, parent);
        child.dispatchEvent(protocolRequest(key, v => seen.push(v), true));
        withdraw();
        first.set(3);
        next.set(4);
        release();
        next.set(5);
        expect(seen).toEqual([1, 2, 4]);
        expect(independent).toEqual([1, 3]);
        releaseOther();
    });

    it('drops global signal subscriptions on replacement and registry reset', () => {
        const { child } = tree();
        const first = signal('old');
        const second = signal('current');
        const key = context<typeof first>('session');
        const seen: unknown[] = [];
        provide(key, first);
        child.dispatchEvent(protocolRequest(key, v => seen.push(v), true));
        provide(key, second);
        child.dispatchEvent(protocolRequest(key, v => seen.push(v), true));
        first.set('late');
        clearProviders();
        second.set('after reset');
        expect(seen).toEqual(['old', 'current']);
    });

    it('shares one destruction hook across concurrent subscriptions and removes it on release', () => {
        const { parent, child } = tree();
        const hooks: (() => void)[] = [];
        Object.assign(parent, { _destroyCallbacks: hooks });
        const value = signal('a');
        const key = context<typeof value>('ticket');
        const release = provide(key, value, parent);
        let answers = 0;
        for (let i = 0; i < 50; i++) {
            child.dispatchEvent(protocolRequest(key, () => { answers++; }, true));
        }
        expect(hooks).toHaveLength(1);
        hooks[0]();
        value.set('b');
        expect(answers).toBe(50);
        release();
        expect(hooks).toHaveLength(0);
    });

    it('a long-lived host retains no destroy callbacks for departed subscribers', () => {
        const { parent, child } = tree();
        const callbacks: (() => void)[] = [];
        Object.assign(parent, { _destroyCallbacks: callbacks });
        const counter = signal(1);
        const key = context<typeof counter>('counter');
        const release = provide(key, counter, parent);
        const before = callbacks.length;
        for (let i = 0; i < 50; i++) {
            child.dispatchEvent(protocolRequest(key, (_, unsubscribe) => unsubscribe?.(), true));
        }
        expect(callbacks).toHaveLength(before);
        release();
    });

    it('a provider withdrawn during the initial response cannot emit again', () => {
        const { parent, child } = tree();
        const value = signal('initial');
        const key = context<typeof value>('ticket');
        const release = provide(key, value, parent);
        const seen: unknown[] = [];
        child.dispatchEvent(protocolRequest(key, v => { seen.push(v); release(); }, true));
        value.set('late');
        expect(seen).toEqual(['initial']);
    });
});
