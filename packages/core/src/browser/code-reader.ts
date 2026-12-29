import { batch, currentScope, onDispose, onScopeSuspension, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

/** Decoded data only. Treat rawValue as untrusted text, even when it resembles a URL. */
export interface ScannedCode {
    format: string;
    rawValue: string;
}

/** The source is borrowed for this call. Do not retain video frames or bitmaps. */
export interface CodeDetector {
    detect(source: ImageBitmap | HTMLVideoElement): Promise<readonly ScannedCode[]>;
}

/** Load a decoder only if the browser lacks a requested format. Release it on abort. */
export type CodeFallback = (formats: readonly string[], signal: AbortSignal) => CodeDetector | Promise<CodeDetector>;

export interface CodeScanOptions {
    /** BarcodeDetector format names. Omit for all formats available on this device. */
    formats?: readonly string[];
    /** Optional app-owned decoder. An empty format list here means all formats. */
    fallback?: CodeFallback;
    /** Prefer the rear camera by default. */
    facingMode?: 'environment' | 'user';
    /** Camera only. Report newly visible codes until cancel() instead of stopping on the first frame with results. */
    continuous?: (codes: ScannedCode[]) => void;
}

export type CodeScanError = 'unsupported' | 'camera' | 'denied' | 'image' | 'decode';

export interface CodeReader {
    readonly state: ReadonlySignal<'idle' | 'opening' | 'reading' | 'complete' | 'failed'>;
    readonly error: ReadonlySignal<CodeScanError | null>;
    /** Read a photo or start a camera preview after a user gesture. Replaces any prior scan.
     * Returns unique codes, [] for an empty photo, or null on cancellation or failure. */
    scan(source: Blob | HTMLVideoElement, options?: CodeScanOptions): Promise<ScannedCode[] | null>;
    /** Stop all tracks immediately, including while permission or playback is pending. */
    cancel(): void;
    /** Cancel and prevent reuse. Automatic inside a component scope. */
    dispose(): void;
}

interface NativeDetector {
    new(options: { formats: string[] }): CodeDetector;
    getSupportedFormats(): Promise<string[]>;
}

async function detectorFor(formats: string[] | undefined, fallback: CodeFallback | undefined, lifetime: AbortSignal) {
    if (formats && !formats.length) return;
    const Native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
    if (Native) {
        try {
            const available = await Native.getSupportedFormats();
            if (lifetime.aborted) return;
            if (available.length && (!formats || formats.every(f => available.includes(f)))) {
                return new Native({ formats: formats ?? available });
            }
        } catch {
            // Some browser builds expose the API without an available detection backend.
            if (lifetime.aborted) return;
        }
    }
    return fallback?.(formats ?? [], lifetime);
}

function stopTracks(stream: MediaStream) {
    for (const track of stream.getTracks()) track.stop();
}

/** One camera or file at a time. No media access or feature detection until scan(). */
export function createCodeReader(): CodeReader {
    const state = signal<ReturnType<CodeReader['state']>>('idle');
    const error = signal<CodeScanError | null>(null);
    let cancelActive: (() => void) | undefined;
    let disposed = false;
    let generation = 0;
    let suspended = false;
    const owner = currentScope();
    const unbind = owner && onScopeSuspension(owner, () => {
        suspended = true;
        cancelActive?.();
    }, () => { suspended = false; });

    function scan(source: Blob | HTMLVideoElement, options: CodeScanOptions = {}) {
        // Cleanup can start a newer request from a decoder's abort listener.
        const request = ++generation;
        cancelActive?.();
        if (disposed || suspended || request !== generation) return Promise.resolve(null);
        const video = 'play' in source ? source : null;
        const { fallback, continuous, facingMode = 'environment' } = options;
        const formats = options.formats && [...new Set(options.formats)];
        const lifetime = new AbortController();
        const doc = video?.ownerDocument;
        return new Promise<ScannedCode[] | null>(resolve => {
            let stream: MediaStream | undefined;
            let bitmap: ImageBitmap | undefined;
            let timer: ReturnType<typeof setTimeout> | undefined;
            let failure: CodeScanError = 'unsupported';
            const cancel = () => finish(null);
            const ended = () => finish(null, 'camera');
            const hidden = () => { if (doc?.hidden) cancel(); };
            function finish(result: ScannedCode[] | null, code: CodeScanError | null = null) {
                if (cancelActive !== cancel) return;
                cancelActive = undefined;
                if (timer !== undefined) clearTimeout(timer);
                doc?.removeEventListener('visibilitychange', hidden);
                doc?.defaultView?.removeEventListener('pagehide', cancel);
                if (stream) {
                    for (const track of stream.getVideoTracks()) track.removeEventListener('ended', ended);
                    stopTracks(stream);
                    if (video?.srcObject === stream) video.srcObject = null;
                }
                bitmap?.close();
                batch(() => {
                    error.set(code);
                    state.set(code ? 'failed' : result ? 'complete' : 'idle');
                    lifetime.abort();
                });
                resolve(result);
            }

            async function open() {
                const decoder = await detectorFor(formats, fallback, lifetime.signal);
                if (lifetime.signal.aborted) return;
                if (!decoder) return finish(null, 'unsupported');
                if ('play' in source) {
                    failure = 'camera';
                    const devices = doc?.defaultView?.navigator.mediaDevices;
                    if (!devices?.getUserMedia) return finish(null, 'camera');
                    const granted = await devices.getUserMedia({ audio: false, video: { facingMode: { ideal: facingMode } } });
                    if (lifetime.signal.aborted) return stopTracks(granted);
                    stream = granted;
                    const tracks = stream.getVideoTracks();
                    if (!tracks.length || tracks.some(track => track.readyState === 'ended')) return ended();
                    for (const track of tracks) track.addEventListener('ended', ended);
                    source.muted = true;
                    source.playsInline = true;
                    source.srcObject = stream;
                    await source.play();
                } else {
                    failure = 'image';
                    const image = await createImageBitmap(source, { imageOrientation: 'from-image' });
                    if (lifetime.signal.aborted) return image.close();
                    bitmap = image;
                }
                if (lifetime.signal.aborted) return;
                failure = 'decode';
                state.set('reading');
                const detector = decoder;
                const frame = video ?? bitmap!;
                const previous = new Map<string, number>();
                async function read() {
                    if (lifetime.signal.aborted) return;
                    if (!video || video.readyState >= 2) {
                        const codes = await detector.detect(frame);
                        if (lifetime.signal.aborted) return;
                        const now = performance.now();
                        const fresh: ScannedCode[] = [];
                        for (const { format, rawValue } of codes) {
                            if (!format || typeof format !== 'string' || typeof rawValue !== 'string' || !rawValue) continue;
                            if (formats && !formats.includes(format)) continue;
                            const key = format + '\0' + rawValue;
                            if (!previous.has(key)) fresh.push({ format, rawValue });
                            previous.set(key, now);
                        }
                        if (!video || (fresh.length && !continuous)) return finish(fresh);
                        if (fresh.length) continuous?.(fresh);
                        // Ignore a short detection gap without retaining the session's entire history.
                        for (const [key, at] of previous) if (now - at >= 750) previous.delete(key);
                    }
                    // Delay *after* detection to avoid accumulating work on slower devices.
                    if (!lifetime.signal.aborted) timer = setTimeout(() => read().catch(fail), 120);
                }
                await read();
            }

            function fail(reason: unknown) {
                const denied = failure === 'camera' && (reason as { name?: string } | null)?.name === 'NotAllowedError';
                finish(null, denied ? 'denied' : failure);
            }

            cancelActive = cancel;
            doc?.addEventListener('visibilitychange', hidden);
            doc?.defaultView?.addEventListener('pagehide', cancel);
            batch(() => { error.set(null); state.set('opening'); });
            if (doc?.hidden) cancel();
            if (!lifetime.signal.aborted) void open().catch(fail);
        });
    }

    function dispose() {
        disposed = true;
        unbind?.();
        cancelActive?.();
    }
    onDispose(dispose);
    return { state, error, scan, cancel: () => cancelActive?.(), dispose };
}
