// @vitest-environment node
import { getEventListeners } from 'node:events';
import { expect, it, vi } from 'vitest';
import { collectDisposers, createAssistant } from '../src/index';

function gate() {
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    return { wait, release };
}

it('streams text, ignores a replaced provider and never exposes partial proposals', async () => {
    const started = gate();
    const held = gate();
    const signals: AbortSignal[] = [];
    const chat = createAssistant(async function* (prompt, signal) {
        signals.push(signal);
        yield prompt;
        yield { proposal: prompt };
        if (prompt === 'old') {
            started.release();
            await held.wait;
        }
        yield ' done';
    });
    const first = chat.send('old');
    await started.wait;
    expect(chat.pending()).toBe(true);
    expect(chat.text()).toBe('old');
    expect(chat.proposal()).toBeNull();
    await chat.send('new');
    expect(signals[0].aborted).toBe(true);
    held.release();
    await first;
    expect(chat.text()).toBe('new done');
    expect(chat.proposal()).toBe('new');
    expect(chat.pending()).toBe(false);
});

it('retries the last request, keeps a failure inert and consumes a decision once', async () => {
    let calls = 0;
    const chat = createAssistant(async function* (prompt) {
        yield 'Check ' + prompt;
        yield { proposal: { id: 4 } };
        if (++calls === 1) throw new Error('Offline');
    });
    const run = vi.fn();
    await chat.retry();
    expect(calls).toBe(0);
    await chat.send('ticket');
    expect(chat.error()).toMatchObject({ message: 'Offline' });
    expect(chat.proposal()).toBeNull();
    await chat.retry();
    expect(chat.text()).toBe('Check ticket');
    expect(chat.error()).toBeNull();
    chat.confirm(() => false, run);
    chat.confirm(() => true, run);
    expect(run).not.toHaveBeenCalled();
    await chat.send('ticket');
    chat.dismiss();
    chat.confirm(() => true, run);
    expect(run).not.toHaveBeenCalled();
    await chat.send('ticket');
    chat.confirm(action => action.id === 4, run);
    chat.confirm(() => true, run);
    expect(run).toHaveBeenCalledExactlyOnceWith({ id: 4 });
});

it('releases work on unmount and isolates concurrent owners', async () => {
    const held = gate();
    const started = gate();
    const signals: AbortSignal[] = [];
    const provider = vi.fn(async function* (prompt: string, signal: AbortSignal) {
        signals.push(signal);
        yield prompt;
        if (prompt === 'first') {
            started.release();
            await held.wait;
            yield ' stale';
        }
    });
    const [chat, dispose] = collectDisposers(() => createAssistant(provider));
    const other = createAssistant(provider);
    const first = chat.send('first');
    await started.wait;
    dispose();
    expect(signals[0].aborted).toBe(true);
    await other.send('second');
    held.release();
    await first;
    await chat.retry();
    expect(provider).toHaveBeenCalledTimes(2);
    expect(chat.pending()).toBe(false);
    expect(chat.text()).toBe('first');
    expect(other.text()).toBe('second');
});

it('settles send immediately on stop even while a provider ignores its signal', async () => {
    const held = gate();
    const started = gate();
    const answer = createAssistant(async function* () {
        yield 'partial';
        started.release();
        await held.wait;
        yield ' late';
    });
    let settled = false;
    const sending = answer.send('prompt').then(() => { settled = true; });
    await started.wait;
    answer.stop();
    try {
        await new Promise<void>(resolve => setImmediate(resolve));
        expect(settled).toBe(true);
    } finally { held.release(); await sending; }
    expect(answer.text()).toBe('partial');
});

it('requires explicit synchronous approval even from a JavaScript caller', async () => {
    const chat = createAssistant(async function* () { yield { proposal: 42 }; });
    const run = vi.fn();
    await chat.send('archive');
    Reflect.apply(chat.confirm, chat, [async () => false, run]);
    expect(run).not.toHaveBeenCalled();
});

it('does not execute an offer if the owner closes during approval', async () => {
    const chat = createAssistant(async function* () { yield { proposal: 42 }; });
    const run = vi.fn();
    await chat.send('archive');
    chat.confirm(() => { chat.dispose(); return true; }, run);
    expect(run).not.toHaveBeenCalled();
});

it('removes its abort listener when a request completes', async () => {
    let owner!: AbortSignal;
    const reply = createAssistant(async function* (_, signal) {
        owner = signal;
        yield 'done';
    });
    await reply.send('prompt');
    expect(getEventListeners(owner, 'abort')).toHaveLength(0);
});
