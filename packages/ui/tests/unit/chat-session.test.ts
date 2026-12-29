import { describe, expect, it, vi } from 'vitest';
import { collectDisposers } from '@pdxui/core';
import { createChat } from '../../src/chat/session';

describe('chat session', () => {
    it('replaces one answer on retry or regenerate and keeps stable keys', async () => {
        let attempt = 0;
        const session = createChat(async function* (prompt) {
            yield prompt + ++attempt;
            if (attempt === 1) throw Error('offline');
        });
        expect(await session.retry()).toBe(false);
        expect(await session.send('   ')).toBe(false);
        expect(await session.send('  hello  ')).toBe(true);
        expect(session.state()).toBe('failed');
        expect(session.error()?.message).toBe('offline');
        const ids = session.messages().map(m => m.id);
        expect(session.messages().map(m => m.text)).toEqual(['hello', 'hello1']);
        expect(await session.retry()).toBe(true);
        expect(session.error()).toBeNull();
        expect(session.state()).toBe('complete');
        await session.retry();
        expect(session.messages().map(m => m.id)).toEqual(ids);
        expect(session.messages()[1].text).toBe('hello3');
        await session.send('more');
        expect(session.messages().map(m => m.text)).toEqual(['hello', 'hello3', 'more', 'more4']);
        expect(new Set(session.messages().map(m => m.id)).size).toBe(4);
    });

    it('does not republish history per token, and only accepts a finished offer once', async () => {
        let resume!: () => void;
        const wait = new Promise<void>(r => { resume = r; });
        const session = createChat(async function* () {
            yield 'a';
            yield { proposal: { ticket: 5 } };
            yield 'b';
            await wait;
        });
        const sent = session.send('go');
        const history = session.messages();
        await vi.waitFor(() => expect(session.text()).toBe('ab'));
        expect(session.messages()).toBe(history);
        expect(session.proposal()).toBeNull();
        expect(await session.send('duplicate')).toBe(false);
        expect(await session.retry()).toBe(false);
        resume();
        await sent;
        const save = vi.fn();
        session.confirm(p => p.ticket === 5, save);
        session.confirm(() => true, save);
        expect(save).toHaveBeenCalledExactlyOnceWith({ ticket: 5 });
        expect(session.messages()[1].text).toBe('ab');
    });

    it('stops only when the last view disconnects and ignores a late answer after retry', async () => {
        let finish!: () => void;
        const wait = new Promise<void>(r => { finish = r; });
        let calls = 0;
        const cancelled = vi.fn();
        const session = createChat(async function* (_, signal) {
            if (++calls === 1) {
                signal.addEventListener('abort', cancelled);
                yield 'draft';
                await wait;
                yield 'stale';
            } else yield 'fresh';
        });
        const one = session.attach(), two = session.attach();
        const running = session.send('first');
        await vi.waitFor(() => expect(session.text()).toBe('draft'));
        one();
        one();
        expect(session.state()).toBe('pending');
        two();
        expect(cancelled).toHaveBeenCalledOnce();
        expect(session.state()).toBe('stopped');
        expect(session.messages()[1].text).toBe('draft');
        await session.retry();
        finish();
        await running;
        expect(session.messages().map(m => m.text)).toEqual(['first', 'fresh']);
    });

    it('clears only its own conversation and never accepts a disposed request', async () => {
        const [session, dispose] = collectDisposers(() => createChat(async function* () {
            yield 'ready';
            yield { proposal: 3 };
        }));
        await session.send('start');
        expect(session.proposal()).toBe(3);
        session.clear();
        expect(session.messages()).toEqual([]);
        expect(session.text()).toBe('');
        expect(session.proposal()).toBeNull();
        expect(session.state()).toBe('idle');
        expect(await session.retry()).toBe(false);
        await session.send('new');
        dispose();
        expect(session.proposal()).toBeNull();
        expect(await session.send('after')).toBe(false);
        expect(await session.retry()).toBe(false);
    });

    it('clears an interrupted send synchronously even if the provider never settles', async () => {
        const session = createChat(async function* () {
            yield 'partial';
            await new Promise<void>(() => {});
        });
        const pending = session.send('old');
        session.clear();
        await pending;
        expect(session.state()).toBe('idle');
        expect(session.messages()).toEqual([]);
    });
});
