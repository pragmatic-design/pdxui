import { batch, computed, createAssistant, generatedId, onDispose, signal } from '@pdxui/core';
import type { Assistant, AssistantProvider, ReadonlySignal } from '@pdxui/core';

/** A stable key and plain text are sufficient for both a local and a remote history. */
export type ChatMessage = {
    readonly id: string | number;
    readonly role: 'user' | 'assistant' | 'agent' | 'system';
    readonly text: string;
    readonly author?: string;
};

export type ChatState = 'idle' | 'pending' | 'complete' | 'stopped' | 'failed';

export interface ChatSession<T = unknown> extends Pick<Assistant<T>, 'proposal' | 'confirm' | 'dismiss' | 'dispose'> {
    readonly messages: ReadonlySignal<ChatMessage[]>;
    readonly state: ReadonlySignal<ChatState>;
    readonly canSend: ReadonlySignal<boolean>;
    /** A live answer changes without copying the conversation for each token. */
    readonly text: ReadonlySignal<string>;
    readonly error: ReadonlySignal<Error | null>;
    /** Returns false for an empty prompt, a busy conversation or a disposed session. */
    send(prompt: string): Promise<boolean>;
    retry(): Promise<boolean>;
    stop(): void;
    clear(): void;
    /** Release the returned subscription when a view goes away. The final release stops pending work. */
    attach(): () => void;
}

/** An optional assistant conversation. The caller owns persistence and the authorization of writes. */
export function createChat<T = never>(provider: AssistantProvider<T>): ChatSession<T> {
    const reply = createAssistant(provider);
    const messages = signal<ChatMessage[]>([]);
    const state = signal<ChatState>('idle');
    let revision = 0;
    const prefix = generatedId('pdx-chat') + '-';
    let next = 0;
    let views = 0;
    const disposed = signal(false);
    const canSend = computed(() => !disposed() && state() !== 'pending');

    function finish(status: ChatState) {
        const rows = messages.peek().slice();
        const index = rows.length - 1;
        rows[index] = { ...rows[index], text: reply.text.peek() };
        messages.set(rows);
        state.set(status);
    }

    async function run(prompt?: string) {
        if (!canSend.peek()) return false;
        const rows = messages.peek();
        const retry = prompt === undefined;
        if (retry ? !rows.length : !prompt.trim()) return false;
        const ticket = ++revision;
        let result!: Promise<void>;
        batch(() => {
            const answer: ChatMessage = { id: retry ? rows[rows.length - 1].id : prefix + (next + 1), role: 'assistant', text: '' };
            if (retry) {
                messages.set([...rows.slice(0, -1), answer]);
            } else {
                messages.set([...rows, { id: prefix + next, role: 'user', text: prompt.trim() }, answer]);
                next += 2;
            }
            state.set('pending');
            result = retry ? reply.retry() : reply.send(prompt.trim());
        });
        await result;
        if (ticket === revision) batch(() => finish(reply.error.peek() ? 'failed' : 'complete'));
        return true;
    }

    function stop() {
        if (state.peek() !== 'pending') return;
        revision++;
        batch(() => {
            finish('stopped');
            reply.stop();
        });
    }

    function dispose() {
        if (disposed.peek()) return;
        disposed.set(true);
        stop();
        reply.dispose();
    }
    onDispose(dispose);
    return {
        messages, state, canSend,
        text: computed(() => state() === 'idle' ? '' : reply.text()),
        error: computed(() => state() === 'failed' ? reply.error() : null),
        proposal: reply.proposal, confirm: reply.confirm, dismiss: reply.dismiss,
        send: prompt => run(prompt), retry: () => run(), stop, dispose,
        clear() {
            revision++;
            batch(() => {
                messages.set([]);
                state.set('idle');
                reply.stop();
            });
        },
        attach() {
            views++;
            let live = true;
            return () => {
                if (!live) return;
                live = false;
                if (!--views) stop();
            };
        },
    };
}
