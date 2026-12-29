import { afterEach, expect, it, vi } from 'vitest';
import { devSerialise, devtoolsApi, devInstanceId, devUnmountId, recordDevtoolsNavigation, devSetupBegin, devSetupEnd, devOwnedNode } from '../src/debug/devtools-api';
import { __pdx_debug, emitDevTools, registerStore, unregisterStores } from '../src/debug/inspector';
import { signal } from '../src/reactivity/signal';

const level = __pdx_debug.level;
afterEach(() => {
    unregisterStores();
    __pdx_debug.setLevel(level);
    document.body.replaceChildren();
});

it('inspects data descriptors, never getters, array accessors or user conversions', () => {
    const read = vi.fn(() => 'leaked');
    const arr = [0];
    Object.defineProperty(arr, '0', { get: read });
    const data = Object.defineProperty({ arr, items: new Map([[{ toString: read }, 3]]) }, 'price', { enumerable: true, get: read });
    const snapshot = devSerialise(data);
    expect(read).not.toHaveBeenCalled();
    expect(snapshot).toMatchObject({ price: '[Accessor]', arr: ['[Accessor]'] });
    expect(devSerialise(new Date(NaN))).toBe('Invalid Date');
    const tricky = devSerialise(JSON.parse('{"__proto__":{"unsafe":true}}')) as Record<string, unknown>;
    expect(tricky.unsafe).toBeUndefined();
    expect(Object.hasOwn(tricky, '__proto__')).toBe(true);
});

it('bounds iteration, including collections that override their iterators', () => {
    const items = new Set(Array.from({ length: 10_000 }, (_, i) => i));
    const overridden = vi.spyOn(items, Symbol.iterator);
    expect(devSerialise(items)).toHaveLength(51);
    expect(overridden).not.toHaveBeenCalled();
});

it('masks props, named state, nested credentials and password inputs before reading', () => {
    const host = document.createElement('x-snap');
    document.body.appendChild(host);
    const peek = vi.fn(() => 'leaked');
    devInstanceId(host);
    devSetupBegin(host, { apiKey: { peek }, data: { peek: () => [{ authorization: 'leaked', safe: 1 }] } });
    devOwnedNode('state', 'app:access_token', { peek });
    devSetupEnd();
    const snapshot = devtoolsApi.inspect(host)!;
    devUnmountId(host);
    expect(snapshot.props).toEqual({ apiKey: '***', data: [{ authorization: '***', safe: 1 }] });
    expect(snapshot.state).toEqual({ access_token: '***' });
    expect(peek).not.toHaveBeenCalled();
    expect(devSerialise(new Map([['clientSecret', 'leaked']]))).toEqual({ clientSecret: '***' });
});

it('does not execute store getters or custom peek methods and records safe event snapshots', () => {
    __pdx_debug.setLevel(2);
    const read = vi.fn(() => 'leaked');
    registerStore('sessionData', { get computed() { return read(); }, command: Object.assign(() => 1, { peek: read }),
        profile: signal({ name: 'Ada', password: 'leaked' }) });
    const stores = devtoolsApi.stores();
    expect(read).not.toHaveBeenCalled();
    expect(JSON.stringify(stores)).not.toContain('leaked');
    expect(JSON.stringify(stores)).toContain('Ada');
    const events: unknown[] = [];
    const stop = devtoolsApi.connect({ emit: (_event, data) => events.push(data) });
    try {
        emitDevTools('signal:change', { name: 'login:refreshToken', oldValue: 'leaked', newValue: 'leaked' });
        const cart = { total: 3, details: { password: 'leaked' } };
        emitDevTools('signal:change', { name: 'cart', newValue: cart });
        cart.total = 6;
        expect(events).toEqual([{ name: 'login:refreshToken', oldValue: '***', newValue: '***' },
            { name: 'cart', newValue: { total: 3, details: { password: '***' } } }]);
    } finally { stop(); }
});

it('masks unnamed value channels on password controls, including trace and navigation', () => {
    const host = document.createElement('pdx-password-input');
    const peek = vi.fn(() => 'leaked');
    devInstanceId(host);
    devSetupBegin(host, { value: { peek } });
    devOwnedNode('state', 'password-input:draft', { peek });
    devSetupEnd();
    const snapshot = devtoolsApi.inspect(host)!;
    devUnmountId(host);
    expect(snapshot.props.value).toBe('***');
    expect(snapshot.state.draft).toBe('***');
    expect(peek).not.toHaveBeenCalled();
    recordDevtoolsNavigation({ from: '/?access_token=leaked', to: '/?page=2&apiKey=leaked', matched: null, error: null });
    expect(devtoolsApi.navigations().at(-1)).toMatchObject({ from: '/?access_token=***', to: '/?page=2&apiKey=***' });
});

it('previews only props while browsing and still masks password values', () => {
    const host = document.createElement('x-snap');
    document.body.appendChild(host);
    const peek = vi.fn(() => 123);
    const id = devInstanceId(host);
    devSetupBegin(host, { label: { peek: () => 'Save' }, token: { peek } });
    devOwnedNode('derived', 'app:heavy', { peek });
    devSetupEnd();
    try {
        expect(devtoolsApi.props(id)).toEqual({ label: 'Save', token: '***' });
        host.setAttribute('type', 'password');
        expect(devtoolsApi.props(id)).toEqual({ label: '***', token: '***' });
        expect(peek).not.toHaveBeenCalled();
    } finally { devUnmountId(host); }
    expect(devtoolsApi.props(id)).toBeNull();
});
