import { batch, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

/** One writer per record. Pass immutable snapshots and dispose before changing records. */
export interface DraftSaver<T> {
    readonly saved: ReadonlySignal<T>;
    readonly saving: ReadonlySignal<boolean>;
    readonly error: ReadonlySignal<unknown>;
    /** True when this request is the latest and its value is confirmed. */
    save(snapshot: T): Promise<boolean>;
    /** Abort the active request and settle pending callers with false. */
    dispose(): void;
}

/**
 * Serialize whole-record writes across fields. Only the latest waiting snapshot is sent.
 * A failed write stops the queue. Read error() and explicitly retry the current draft.
 * The application owns validation, persistence and server revision checks.
 */
export function createDraftSaver<T>(
    initial: T,
    write: (snapshot: T, signal: AbortSignal) => Promise<void>,
    equals: (a: T, b: T) => boolean = Object.is,
): DraftSaver<T> {
    type Job = { value: T; resolve: (accepted: boolean) => void };
    const saved = signal<T>(initial);
    const saving = signal(false);
    const error = signal<unknown>(undefined);
    let active: Job | undefined;
    let waiting: Job | undefined;
    let controller: AbortController | undefined;
    let disposed = false;

    async function run(job: Job): Promise<void> {
        active = job;
        try {
            if (!equals(saved.peek(), job.value)) {
                const request = controller = new AbortController();
                batch(() => { saving.set(true); error.set(undefined); });
                if (disposed) return;
                await write(job.value, request.signal);
                if (disposed) return;
                saved.setRaw(job.value);
            }
        } catch (reason) {
            if (disposed) return;
            waiting?.resolve(false);
            waiting = undefined;
            job.resolve(false);
            active = controller = undefined;
            batch(() => { error.setRaw(reason); saving.set(false); });
            return;
        }
        const next = waiting;
        active = waiting = controller = undefined;
        job.resolve(!next);
        if (next) void run(next);
        else batch(() => { error.set(undefined); saving.set(false); });
    }

    return {
        saved, saving, error,
        save(value) {
            if (disposed) return Promise.resolve(false);
            return new Promise<boolean>(resolve => {
                if (!active) void run({ value, resolve });
                else {
                    waiting?.resolve(false);
                    waiting = { value, resolve };
                }
            });
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            controller?.abort();
            active?.resolve(false);
            waiting?.resolve(false);
            active = waiting = controller = undefined;
            saving.set(false);
        },
    };
}
