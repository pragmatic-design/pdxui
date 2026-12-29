import { batch, onDispose, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

export interface DictationOptions {
    /** BCP 47 language tag. Defaults to the recognizer's language. */
    language?: string;
    /** Keep listening across pauses when supported. */
    continuous?: boolean;
}

export interface DictationRequest extends DictationOptions {
    /** Cancel recognition immediately and release any resources. */
    readonly signal: AbortSignal;
    /** Replace the current transcript and tentative suffix, without appending duplicates. */
    result(text: string, interim?: string): void;
    /** Recognition has ended and no more results will arrive. */
    end(): void;
    /** Report a short error code, never the recording or transcript. */
    fail(code: string): void;
}

/** Start on demand. Return a function that requests a final result before ending. */
export type DictationProvider = (request: DictationRequest) => () => void;

export interface Dictation {
    readonly state: ReadonlySignal<'idle' | 'listening' | 'stopping' | 'complete' | 'failed'>;
    readonly text: ReadonlySignal<string>;
    readonly interim: ReadonlySignal<string>;
    readonly error: ReadonlySignal<string | null>;
    /** Start from a user gesture. Returns only confirmed text, or null on cancellation, failure or a busy session. */
    start(options?: DictationOptions): Promise<string | null>;
    /** Ask the provider for its last result. */
    stop(): void;
    /** Discard the active transcript without waiting for a final result. */
    cancel(): void;
    /** Release the recognizer permanently. Automatic inside a component scope. */
    dispose(): void;
}

// SpeechRecognition is still missing from some DOM type libraries.
interface Recognition {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
}

function recognize(request: DictationRequest) {
    const browser = globalThis as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
        request.fail('unsupported');
        return () => {};
    }
    const engine = new Engine();
    if (request.language) engine.lang = request.language;
    engine.continuous = !!request.continuous;
    engine.interimResults = true;
    let confirmed = '', offset = 0;
    engine.onresult = ({ results }) => {
        // Final segments never change. The remaining suffix can be rewritten or removed.
        let interim = '';
        for (let i = offset; i < results.length; i++) {
            const segment = results[i];
            if (segment.isFinal) {
                confirmed += segment[0].transcript;
                offset++;
            } else interim += segment[0].transcript;
        }
        request.result(confirmed, interim);
    };
    function release() {
        engine.onresult = engine.onerror = engine.onend = null;
        request.signal.removeEventListener('abort', abort);
    }
    function abort() {
        release();
        engine.abort();
    }
    engine.onerror = event => request.fail(event.error);
    engine.onend = () => {
        release();
        request.end();
    };
    request.signal.addEventListener('abort', abort, { once: true });
    engine.start();
    return () => engine.stop();
}

/**
 * Optional speech input. Nothing listens until start() is called. The browser
 * may use a remote service. Explain this before starting and keep typing available.
 */
export function createDictation(provider?: DictationProvider): Dictation {
    const state = signal<ReturnType<Dictation['state']>>('idle');
    const text = signal('');
    const interim = signal('');
    const error = signal<string | null>(null);
    let active: { stop(): void; cancel(): void } | undefined;
    let disposed = false;

    function start(options: DictationOptions = {}): Promise<string | null> {
        if (active || disposed) return Promise.resolve(null);
        return new Promise(resolve => {
            const controller = new AbortController();
            let finish: (() => void) | undefined;
            function settle(value: string | null, code: string | null) {
                if (active !== turn) return;
                active = undefined;
                batch(() => {
                    text.set(value ?? '');
                    interim.set('');
                    error.set(code);
                    state.set(code ? 'failed' : value === null ? 'idle' : 'complete');
                    if (value === null) controller.abort();
                });
                resolve(value);
            }
            function fail(code: string) { settle(null, code || 'failed'); }
            const turn = active = {
                stop() {
                    if (state.peek() !== 'listening') return;
                    state.set('stopping');
                    if (active !== turn) return;
                    try { finish?.(); }
                    catch { fail('failed'); }
                },
                cancel() { settle(null, null); },
            };
            batch(() => {
                text.set('');
                interim.set('');
                error.set(null);
                state.set('listening');
            });
            if (active !== turn) return;
            try {
                finish = (provider ?? recognize)({
                    ...options,
                    signal: controller.signal,
                    result(confirmed, partial = '') {
                        if (active !== turn) return;
                        batch(() => { text.set(confirmed); interim.set(partial); });
                    },
                    end() {
                        const value = text.peek().trim();
                        if (value) settle(value, null);
                        else fail('no-speech');
                    },
                    fail,
                });
                if (active === turn && state.peek() === 'stopping') finish();
            } catch (reason) {
                fail(reason instanceof Error && reason.name === 'NotAllowedError' ? 'not-allowed' : 'failed');
            }
        });
    }

    function dispose() {
        disposed = true;
        active?.cancel();
    }
    onDispose(dispose);
    return { state, text, interim, error, start, stop: () => active?.stop(), cancel: () => active?.cancel(), dispose };
}
