import { beforeAll, expect, it, vi } from 'vitest';
import { navigate } from '../src/runtime';
import '../src/outlet';

const connections: string[] = [];
customElements.define('pdx-title-parent', class extends HTMLElement {
    static observedAttributes = ['id'];
    attributeChangedCallback() {
        if (this.isConnected) document.title = 'Parent ' + this.id;
    }
    connectedCallback() {
        connections.push(this.id);
        document.title = 'Parent ' + this.id;
        this.appendChild(document.createElement('pdx-router-outlet'));
    }
});
customElements.define('pdx-title-child', class extends HTMLElement {
    connectedCallback() {
        document.title = 'Child ' + this.getAttribute('n');
    }
});

let resume!: () => void;
const held = new Promise<void>(resolve => { resume = resolve; });
(globalThis as Record<string, unknown>).__pdx_route_table = {
    routes: [
        { path: '/', tag: 'pdx-title-home', title: 'Home' },
        { path: '/p/:id', tag: 'pdx-title-parent', hasOutlet: true },
        { path: '/p/:id/c/:n', tag: 'pdx-title-child' },
        { path: '/p/:id/lazy', tag: 'pdx-title-lazy', lazy: true },
    ],
    pageModules: {
        '/p/:id/lazy': async () => {
            await held;
            customElements.define('pdx-title-lazy', class extends HTMLElement {
                connectedCallback() { document.title = 'Late child'; }
            });
        },
    },
};

const live = () => document.querySelector('[aria-live]')?.textContent;

beforeAll(async () => {
    history.replaceState(null, '', '/');
    document.body.appendChild(document.createElement('pdx-router-outlet'));
    await vi.waitFor(() => expect(live()).toBe('Home'));
});

it('passes the parameters before either level mounts and keeps the child title', async () => {
    navigate('/p/42/c/7');
    await vi.waitFor(() => expect(document.querySelector('pdx-title-child')).not.toBeNull());
    expect(connections).toEqual(['42']);
    expect(document.title).toBe('Child 7');
    await vi.waitFor(() => expect(live()).toBe('Child 7'));
});

it('waits for the lazy child to announce the destination while focus stays at the root', async () => {
    navigate('/');
    await vi.waitFor(() => expect(live()).toBe('Home'));
    navigate('/p/93/lazy');
    await vi.waitFor(() => expect(document.querySelector('.pdx-route-loading')).not.toBeNull());
    const before = live();
    resume();
    await vi.waitFor(() => expect(document.title).toBe('Late child'));
    expect(before).not.toBe('Parent 93');
    expect(document.activeElement?.localName).toBe('pdx-title-parent');
    await vi.waitFor(() => expect(live()).toBe('Late child'));
});
