import { afterEach, expect, it, vi } from 'vitest';
import { createCaptcha, effect, signal, type CaptchaContext, type CaptchaProvider } from '../src/index';
import { collectScope, suspendScope, resumeScope } from '../src/reactivity/signal';

const target = document.createElement('div');
function widget() {
    let events!: CaptchaContext;
    const cleanup = vi.fn();
    const mount = vi.fn((container: HTMLElement, context: CaptchaContext) => {
        container.append('challenge');
        events = context;
        return cleanup;
    });
    return { provider: { label: 'Local', mount }, cleanup, get events() { return events; } };
}

afterEach(() => {
    target.replaceChildren();
    vi.useRealTimers();
});

it('does no work before start and reports state without a token', () => {
    const changed = vi.fn();
    const form = createCaptcha(changed);
    const { provider } = widget();
    expect(form.state()).toBe('idle');
    expect(form.getResponse()).toBeNull();
    expect(provider.mount).not.toHaveBeenCalled();
    form.start(target, provider);
    const { complete, expire, signal } = provider.mount.mock.calls[0]![1];
    complete('proof', 5000);
    complete('duplicate', 6000);
    expect(form.getResponse()).toBe('proof');
    expire();
    expect(signal.aborted).toBe(true);
    expect(changed.mock.calls).toEqual([['pending'], ['ready'], ['expired']]);
    expect(form.getResponse()).toBeNull();
    expect(target.childElementCount).toBe(0);
});

it('publishes the form model and the headless state as one reactive change', () => {
    const model = signal('idle');
    const form = createCaptcha(next => model.set(next)), a = widget();
    const seen: string[] = [];
    const release = effect(() => { seen.push(model() + '/' + form.state()); });
    form.start(target, a.provider);
    a.events.complete('one', 2500);
    form.reset();
    release();
    expect(seen).toEqual(['idle/idle', 'pending/pending', 'ready/ready', 'idle/idle']);
});

it('expires without relying on the provider and reset cancels the next timer', () => {
    vi.useFakeTimers();
    const form = createCaptcha();
    const a = widget();
    form.start(target, a.provider);
    a.events.complete('one', 2500);
    vi.advanceTimersByTime(2499);
    expect(form.getResponse()).toBe('one');
    vi.advanceTimersByTime(1);
    expect(form.state()).toBe('expired');
    expect(a.cleanup).toHaveBeenCalledOnce();
    form.start(target, a.provider);
    a.events.complete('two', 3000);
    form.reset();
    expect(vi.getTimerCount()).toBe(0);
    expect(form.state()).toBe('idle');
    expect(form.getResponse()).toBeNull();
});

it('does not return an expired response even when the timer is throttled', () => {
    vi.useFakeTimers();
    const form = createCaptcha();
    const a = widget();
    form.start(target, a.provider);
    a.events.complete('one', 1000);
    vi.setSystemTime(Date.now() + 1500);
    expect(form.getResponse()).toBeNull();
    form.dispose();
});

it.each([['', 100], ['  ', 100], ['ok', 0], ['ok', NaN], ['ok', Infinity], ['ok', 2147483648]] as const)(
    'rejects invalid proof or TTL (%j, %j)', (token, ttl) => {
        const a = widget(), form = createCaptcha();
        form.start(target, a.provider);
        a.events.complete(token, ttl);
        expect(form.state()).toBe('failed');
        expect(form.getResponse()).toBeNull();
        expect(a.cleanup).toHaveBeenCalledOnce();
    },
);

it('discards late callbacks and late setup without touching another mount or a sibling', async () => {
    const form = createCaptcha();
    let finish!: (dispose: () => void) => void;
    let old!: CaptchaContext;
    let oldTarget!: HTMLElement;
    const pending = new Promise<() => void>(resolve => { finish = resolve; });
    const slow: CaptchaProvider = { label: 'First', mount(element, context) {
        old = context;
        oldTarget = element;
        return pending;
    } };
    target.append('sibling');
    form.start(target, slow);
    const a = widget();
    form.start(target, a.provider);
    expect(old.signal.aborted).toBe(true);
    const cleanup = vi.fn();
    oldTarget.append('late');
    finish(cleanup);
    await pending;
    old.complete('late', 500);
    old.expire();
    old.fail();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(form.state()).toBe('pending');
    expect(target.textContent).toBe('siblingchallenge');
    expect(form.getResponse()).toBeNull();
    a.events.fail();
    expect(form.state()).toBe('failed');
    expect(target.textContent).toBe('sibling');
});

it('revokes the response and reports idle even if SDK cleanup throws', () => {
    const changed = vi.fn();
    const form = createCaptcha(changed);
    form.start(target, { label: 'Broken', mount(_, { complete }) {
        complete('one', 1200);
        return () => { throw new Error('SDK cleanup'); };
    } });
    expect(() => form.reset()).toThrow('SDK cleanup');
    expect(target.childElementCount).toBe(0);
    expect(form.getResponse()).toBeNull();
    expect(form.state()).toBe('idle');
    expect(changed).toHaveBeenLastCalledWith('idle');
});

it('lets the newest request win when a provider starts another challenge on abort', () => {
    const form = createCaptcha(), late = widget(), other = widget();
    form.start(target, { label: 'First', mount(_, { signal }) {
        signal.addEventListener('abort', () => form.start(target, late.provider));
    } });
    form.start(target, other.provider);
    expect(other.provider.mount).not.toHaveBeenCalled();
    late.events.complete('latest', 5000);
    expect(form.getResponse()).toBe('latest');
    form.dispose();
});

it('disposes even when mount aborts synchronously', () => {
    const form = createCaptcha(), cleanup = vi.fn();
    form.start(target, { label: 'First', mount(_, { fail }) { fail(); return cleanup; } });
    expect(cleanup).toHaveBeenCalledOnce();
    expect(form.state()).toBe('failed');
    expect(target.childElementCount).toBe(0);
});

it('handles thrown and rejected SDK loads and permits retry', async () => {
    const form = createCaptcha();
    form.start(target, { label: 'Test', mount() { throw new Error('SDK'); } });
    expect(form.state()).toBe('failed');
    form.start(target, { label: 'Test', mount() { return Promise.reject(new Error('SDK')); } });
    await vi.waitFor(() => expect(form.state()).toBe('failed'));
    expect(target.childElementCount).toBe(0);
    const a = widget();
    form.start(target, a.provider);
    expect(form.state()).toBe('pending');
    form.reset();
});

it('resets on pagehide, keep-alive and disposal, without silently starting another challenge', () => {
    const [form, dispose, scope] = collectScope(() => createCaptcha());
    const a = widget();
    form.start(target, a.provider);
    a.events.complete('one', 1000);
    window.dispatchEvent(new Event('pagehide'));
    expect(a.events.signal.aborted).toBe(true);
    expect(form.getResponse()).toBeNull();
    form.start(target, a.provider);
    suspendScope(scope);
    form.start(target, a.provider);
    resumeScope(scope);
    expect(a.provider.mount).toHaveBeenCalledTimes(2);
    expect(form.state()).toBe('idle');
    form.start(target, a.provider);
    dispose();
    form.start(target, a.provider);
    expect(a.cleanup).toHaveBeenCalledTimes(3);
    expect(a.provider.mount).toHaveBeenCalledTimes(3);
    expect(form.state()).toBe('idle');
});
