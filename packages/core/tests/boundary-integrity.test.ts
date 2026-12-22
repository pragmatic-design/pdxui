import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, collectScope, effect, signal, suspendScope, resumeScope, onScopeSuspension } from '../src/reactivity/signal';
import { errorBoundary } from '../src/renderer/error-boundary';
import { eachRow } from '../src/renderer/helpers';

afterEach(() => { vi.useRealTimers(); });

it('cancels the scheduled retry when disposed', () => {
    vi.useFakeTimers();
    const render = vi.fn(() => { throw Error('failed'); });
    const [, stop] = collectDisposers(() => errorBoundary(render, () => document.createTextNode('fallback'),
        { autoRetry: true, retryDelay: 100, maxRetries: 3 }));
    stop();
    vi.advanceTimersByTime(500);
    expect(render).toHaveBeenCalledTimes(1);
});

it.each(['manual', 'reset', 'dispose'])('releases fallback effects on %s and ignores stale retries', mode => {
    const source = signal(0);
    const reset = signal(0);
    const reads = vi.fn();
    let retry!: () => void;
    let count = 0;
    const [dom, stop] = collectDisposers(() => errorBoundary(() => {
        if (++count === 1) throw Error('failed');
        return document.createTextNode('ok');
    }, (_, recover) => {
        retry = recover;
        effect(() => { reads(source()); });
        return document.createTextNode('fallback');
    }, { resetOn: reset }));
    if (mode === 'dispose') stop();
    else {
        if (mode === 'manual') retry();
        else reset.set(1);
        expect(dom.textContent).toBe('ok');
    }
    source.set(1);
    retry();
    stop();
    expect(reads).toHaveBeenCalledTimes(1);
    expect(count).toBe(mode === 'dispose' ? 1 : 2);
});

it.each([1000, 1001])('routes a row error to its boundary for %i rows', async size => {
    const items = Array.from({ length: size }, (_, i) => i + 1);
    let retry!: () => void;
    const caught = vi.fn();
    const [dom, stop] = collectDisposers(() => errorBoundary(() => eachRow(() => items, n => n, get => {
        if (!caught.mock.calls.length && get() === 300) throw Error('row 300');
        return document.createElement('i');
    }), (_, recover) => {
        retry = recover;
        return document.createTextNode('fallback');
    }, { onError: caught }));
    try {
        await vi.waitFor(() => expect(caught).toHaveBeenCalledTimes(1));
        expect(dom.textContent).toBe('fallback');
        expect(dom.querySelectorAll('i')).toHaveLength(0);
        retry();
        await vi.waitFor(() => expect(dom.querySelectorAll('i')).toHaveLength(size));
    } finally { stop(); }
});

it('finishes every suspension hook before reporting the failure', () => {
    const [, stop, scope] = collectScope(() => {});
    const paused = vi.fn();
    const resumed = vi.fn();
    onScopeSuspension(scope, () => { throw Error('pause'); }, () => { throw Error('resume'); });
    onScopeSuspension(scope, paused, resumed);
    expect(() => suspendScope(scope)).toThrow('pause');
    expect(() => resumeScope(scope)).toThrow('resume');
    stop();
    expect(paused).toHaveBeenCalledOnce();
    expect(resumed).toHaveBeenCalledOnce();
});
