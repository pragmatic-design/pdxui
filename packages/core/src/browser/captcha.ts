import { batch, currentScope, onDispose, onScopeSuspension, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

export type CaptchaState = 'idle' | 'pending' | 'ready' | 'expired' | 'failed';

export interface CaptchaContext {
    /** Aborted when your provider is replaced, cancelled or past its validity period. */
    readonly signal: AbortSignal;
    /** Report a response for server verification, with its remaining lifetime in milliseconds. */
    complete(response: string, ttlMs: number): void;
    expire(): void;
    fail(): void;
}

type Cleanup = void | (() => void);

export interface CaptchaProvider {
    /** Identify the service before the user chooses to contact it. */
    label: string;
    /** Load on demand. Disable automatic form fields in the widget. Return the SDK cleanup. */
    mount(container: HTMLElement, context: CaptchaContext): Cleanup | Promise<Cleanup>;
}

export interface Captcha {
    /** Ready only means the provider has produced a response. The server decides whether to accept it. */
    readonly state: ReadonlySignal<CaptchaState>;
    /** Start a new challenge from a user action, revoking any previous response. */
    start(container: HTMLElement, provider: CaptchaProvider): void;
    /** Return the current response for the receiving endpoint, or null if unavailable. */
    getResponse(): string | null;
    /** Release the widget and discard the response after any submission attempt. */
    reset(): void;
    /** Permanently stop this instance. Automatic in a component scope. */
    dispose(): void;
}

/** Manage one optional form challenge. No provider, network request or document access at creation. */
export function createCaptcha(onState?: (next: CaptchaState) => void): Captcha {
    const state = signal<CaptchaState>('idle');
    let session: { close(): void; response(): string | null } | undefined;
    let generation = 0;
    let disposed = false;
    let suspended = false;
    const owner = currentScope();
    const unbind = owner && onScopeSuspension(owner, () => {
        suspended = true;
        reset();
    }, () => { suspended = false; });

    function publish(next: CaptchaState) {
        if (state.peek() === next) return;
        // A form reset watches both signals. It must never see a half-published response.
        batch(() => {
            state.set(next);
            onState?.(next);
        });
    }

    function end(next: CaptchaState) {
        const previous = session;
        session = undefined;
        const turn = ++generation;
        try { previous?.close(); }
        finally {
            // A provider's abort handler can start another challenge.
            if (turn === generation) publish(next);
        }
    }

    function reset() { end('idle'); }

    function start(container: HTMLElement, provider: CaptchaProvider) {
        if (disposed || suspended) return;
        const turn = generation + 1;
        reset();
        if (generation !== turn || disposed || suspended) return;
        const target = container.ownerDocument.createElement('div');
        const page = container.ownerDocument.defaultView;
        const controller = new AbortController();
        const { signal: lifetime } = controller;
        let cleanup: Cleanup;
        let proof: string | null = null;
        let deadline = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        function expire() { if (turn === generation) end('expired'); }
        function fail() { if (turn === generation) end('failed'); }
        function complete(response: string, ttlMs: number) {
            if (turn !== generation || proof !== null) return;
            if (typeof response !== 'string' || !response.trim()
                || !Number.isInteger(ttlMs) || ttlMs < 1 || ttlMs > 2147483647) return fail();
            deadline = Date.now() + ttlMs;
            proof = response;
            timer = setTimeout(expire, ttlMs);
            publish('ready');
        }
        session = {
            response: () => Date.now() < deadline ? proof : null,
            close() {
                proof = null;
                clearTimeout(timer);
                page?.removeEventListener('pagehide', reset);
                controller.abort();
                try { cleanup?.(); }
                finally { target.remove(); }
            },
        };
        container.append(target);
        page?.addEventListener('pagehide', reset);
        publish('pending');
        if (lifetime.aborted) return;

        function mounted(release: Cleanup) {
            if (lifetime.aborted) release?.();
            else cleanup = release;
        }
        let result: Cleanup | Promise<Cleanup>;
        try { result = provider.mount(target, { signal: lifetime, complete, fail, expire }); }
        catch { return fail(); }
        if (result && typeof result !== 'function') void result.then(mounted, fail);
        else mounted(result);
    }

    function dispose() {
        disposed = true;
        unbind?.();
        reset();
    }
    onDispose(dispose);
    return { state, start, getResponse: () => session?.response() ?? null, reset, dispose };
}
