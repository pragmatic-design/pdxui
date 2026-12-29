import { batch, onDispose, signal } from './signal';
import type { ReadonlySignal } from '../utils/types';

/** Yield plain text fragments and, optionally, a validated command for the user to review. */
export type AssistantProvider<T> = (prompt: string, signal: AbortSignal) => AsyncIterable<string | { proposal: T }>;

export interface Assistant<T> {
    readonly text: ReadonlySignal<string>;
    readonly pending: ReadonlySignal<boolean>;
    readonly error: ReadonlySignal<Error | null>;
    readonly proposal: ReadonlySignal<T | null>;
    send(prompt: string): Promise<void>;
    retry(): Promise<void>;
    stop(): void;
    dismiss(): void;
    /** Consume the offer once, checking current permissions before invoking the application command. */
    confirm(allowed: (proposal: T) => boolean, run: (proposal: T) => void): void;
    dispose(): void;
}

/**
 * Own a single streamed reply. A newer prompt cancels the previous one. Only the last
 * proposal of a completed reply is available for confirmation. Validate provider data
 * in your adapter and authorize writes on the server. No transcript is persisted.
 */
export function createAssistant<T = never>(provider: AssistantProvider<T>): Assistant<T> {
    const text = signal('');
    const pending = signal(false);
    const error = signal<Error | null>(null);
    const proposal = signal<T | null>(null);
    let active: AbortController | undefined;
    let last: string | undefined;
    let disposed = false;
    let revision = 0;

    function dismiss(): void { proposal.setRaw(null); }

    function stop(): void {
        revision++;
        const previous = active;
        active = undefined;
        batch(() => { pending.set(false); dismiss(); });
        previous?.abort();
    }

    async function send(prompt: string): Promise<void> {
        if (disposed) return;
        const previous = active;
        const task = active = new AbortController();
        revision++;
        last = prompt;
        batch(() => {
            pending.set(true);
            error.setRaw(null);
            text.set('');
            dismiss();
        });
        previous?.abort();
        if (active !== task) return;
        // Settle the caller even if a custom iterator never finishes its pending read.
        let finish!: () => void;
        const stopped = new Promise<void>(resolve => { finish = resolve; });
        const cancel = () => finish();
        task.signal.addEventListener('abort', cancel);
        try { await Promise.race([consume(prompt, task), stopped]); }
        finally { task.signal.removeEventListener('abort', cancel); }
    }

    async function consume(prompt: string, task: AbortController): Promise<void> {
        let offer: T | null = null;
        try {
            for await (const part of provider(prompt, task.signal)) {
                if (active !== task) return;
                if (typeof part === 'string') text.set(value => value + part);
                else offer = part.proposal;
                if (active !== task) return;
            }
        } catch (reason) {
            if (active !== task) return;
            offer = null;
            error.setRaw(reason instanceof Error ? reason : new Error(String(reason)));
        }
        if (active !== task) return;
        active = undefined;
        batch(() => { pending.set(false); proposal.setRaw(offer); });
    }

    function dispose(): void {
        disposed = true;
        last = undefined;
        stop();
    }
    onDispose(dispose);
    return {
        text, pending, error, proposal, send, stop, dismiss, dispose,
        retry: () => last === undefined ? Promise.resolve() : send(last),
        confirm(allowed, run) {
            const action = proposal.peek();
            if (action === null) return;
            const requested = revision;
            dismiss();
            if (revision === requested && allowed(action) === true && revision === requested) run(action);
        },
    };
}
