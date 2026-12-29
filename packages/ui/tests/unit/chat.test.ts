import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { createChat, type ChatSession, type ChatMessage } from '../../src/chat/session';
import { cleanup, tick } from './helpers';
import '../../src/chat/pdx-chat.pdx';

async function open(props: object = {}) {
    const host = Object.assign(document.createElement('pdx-chat'), props) as HTMLElement & {
        messages: ChatMessage[];
        draft: string;
        session: ChatSession | null;
        send(value?: string): boolean;
    };
    document.body.append(host);
    await tick();
    return host;
}

afterEach(cleanup);

describe('chat', () => {
    it('keeps the first non-empty array quiet and announces a later reply', async () => {
        const host = await open();
        host.messages = [{ id: 'm', role: 'agent', text: 'past' }];
        await tick();
        const log = host.querySelector('[role=log]')!;
        expect(host.textContent).toContain('past');
        expect(log.textContent).toBe('');
        host.messages = [...host.messages, { id: 'new', role: 'agent', text: 'live' }];
        await vi.waitFor(() => expect(log.textContent).toBe('live'));
    });

    it('announces new replies from polling without repeating loaded history', async () => {
        const data: ChatMessage[] = [{ id: 'm', role: 'agent', text: 'past' }];
        const source = createDataSource<ChatMessage>({ autoLoad: false, pageSize: 0,
            transport: { read: async () => ({ data: data.map(row => ({ ...row })), total: data.length }) } });
        const host = await open({ source });
        try {
            const log = host.querySelector('[role=log]')!;
            for (let i = 0; i < 2; i++) {
                await source.refresh();
                await tick();
                expect(host.textContent).toContain('past');
                expect(log.textContent).toBe('');
            }
            data.push({ id: 'n', role: 'agent', text: 'fresh' });
            await source.refresh();
            await vi.waitFor(() => expect(log.textContent).toBe('fresh'));
        } finally { host.remove(); source.dispose(); }
    });

    it('announces the first reply of a conversation whose source loaded empty', async () => {
        const data: ChatMessage[] = [];
        let release: () => void = () => {};
        const source = createDataSource<ChatMessage>({ autoLoad: false, pageSize: 0, transport: { read: async () => {
            await new Promise<void>(resolve => { release = resolve; });
            return { data: data.map(row => ({ ...row })), total: data.length };
        } } });
        const host = await open({ source });
        try {
            const log = host.querySelector('[role=log]')!;
            const loaded = source.refresh();
            await tick();
            expect(source.isLoading()).toBe(true);
            release();
            await loaded;
            await tick();
            expect(log.textContent).toBe('');
            data.push({ id: 'q', role: 'user', text: 'hi' }, { id: 'a', role: 'agent', text: 'hello' });
            const next = source.refresh();
            await tick();
            release();
            await next;
            await vi.waitFor(() => expect(log.textContent).toBe('hello'));
        } finally { host.remove(); source.dispose(); }
    });

    it('does not drop the draft on rejection or send during composition', async () => {
        const host = await open({ draft: ' Ship it ' });
        const input = host.querySelector('textarea')!;
        const veto = vi.fn((e: Event) => e.preventDefault());
        host.addEventListener('pdx-send', veto);
        for (const key of [{ shiftKey: true }, { isComposing: true }, { keyCode: 229 }]) {
            const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', ...key });
            if (key.isComposing) Object.defineProperty(event, 'isComposing', { value: true });
            if (key.keyCode) Object.defineProperty(event, 'keyCode', { value: 229 });
            input.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(veto).not.toHaveBeenCalled();
        expect(host.send()).toBe(false);
        expect(veto).toHaveBeenCalledOnce();
        expect(host.draft).toBe(' Ship it ');
        expect(host.messages).toEqual([]);
        host.removeEventListener('pdx-send', veto);
        expect(host.send()).toBe(true);
        expect(host.draft).toBe('');
        expect(host.messages).toMatchObject([{ role: 'user', text: 'Ship it' }]);
        expect(host.send('  ')).toBe(false);
    });

    it('keeps a draft when the owner cannot take the message or a listener starts another turn', async () => {
        const session = createChat(async function* () { yield 'okay'; });
        const host = await open({ session, draft: 'unfinished' });
        host.addEventListener('pdx-send', () => { void session.send('already sent'); }, { once: true });
        expect(host.send()).toBe(false);
        expect(host.draft).toBe('unfinished');
        await tick();
        session.dispose();
        expect(host.send()).toBe(false);
        expect(host.draft).toBe('unfinished');
    });

    it('keeps assistant text inert and regenerates one reply without resending the question', async () => {
        let n = 0;
        const session = createChat(async function* () { yield '<img src=x>' + ++n; });
        const host = await open({ session });
        const sent = vi.fn();
        host.addEventListener('pdx-send', sent);
        expect(host.send('go')).toBe(true);
        expect(host.send('again')).toBe(false);
        await vi.waitFor(() => expect(host.querySelector('[data-command=retry]')).toBeTruthy());
        expect(host.querySelector('[role=log]')?.textContent).toContain('<img src=x>1');
        expect(host.querySelector('img')).toBeNull();
        host.querySelector<HTMLButtonElement>('[data-command=retry]')!.click();
        await vi.waitFor(() => expect(host.querySelector('[role=log]')?.textContent).toContain('<img src=x>2'));
        expect(sent).toHaveBeenCalledOnce();
        expect(session.messages()).toHaveLength(2);
    });

    it('releases the old stream on a switch and the current one on disconnect', async () => {
        const provider = async function* () { yield 'partial'; await new Promise<void>(() => {}); };
        const first = createChat(provider), second = createChat(provider);
        const host = await open({ session: first });
        host.send('hello');
        host.session = second;
        await tick();
        expect(first.state()).toBe('stopped');
        expect(host.querySelector('[role=log]')?.textContent).not.toContain('partial');
        host.send('world');
        expect(second.state()).toBe('pending');
        host.remove();
        await tick();
        expect(second.state()).toBe('stopped');
    });

    it('keeps the initial history quiet and announces a subsequent live reply', async () => {
        const messages: ChatMessage[] = [{ id: 'm', role: 'agent', text: 'past' }];
        const source = createDataSource<ChatMessage>({ data: messages, autoLoad: false, pageSize: 0 });
        const host = await open({ source });
        try {
            await source.refresh();
            await vi.waitFor(() => expect(host.querySelector('[data-message=m]')?.textContent).toContain('past'));
            expect(host.querySelector('[role=log]')?.textContent).toBe('');
            source.applyServerChange({ type: 'created', item: { id: 'n', role: 'agent', text: 'live' } });
            await vi.waitFor(() => expect(host.querySelector('[role=log]')?.textContent).toBe('live'));
        } finally { host.remove(); source.dispose(); }
    });

    it('reads the loaded page and leaves remote writes to the application', async () => {
        const history: ChatMessage[] = [{ id: 'm', role: 'agent', text: 'remote' }];
        const source = createDataSource<ChatMessage>({ data: history, pageSize: 0 });
        const host = await open({ source, messages: [{ id: 'x', role: 'system', text: 'local' }] });
        const sent = vi.fn();
        host.addEventListener('pdx-send', sent);
        host.send('hello');
        expect(sent).toHaveBeenCalledOnce();
        expect(source.data().map(m => m.text)).toEqual(['remote']);
        expect(host.messages.map(m => m.text)).toEqual(['local']);
        host.remove();
        await tick();
        expect(source.data()[0].text).toBe('remote');
    });
});
