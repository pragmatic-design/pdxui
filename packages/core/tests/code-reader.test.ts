import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, createCodeReader } from '../src/index';
import { collectScope, suspendScope, resumeScope } from '../src/reactivity/signal';
import type { CodeDetector, ScannedCode } from '../src/index';

const qr = { format: 'qr_code', rawValue: 'https://example.org/pass' };
const bar = { format: 'code_128', rawValue: 'C-420' };
const file = new Blob(['image'], { type: 'image/png' });

function detector(formats = ['qr_code', 'code_128']) {
    const detect = vi.fn<CodeDetector['detect']>().mockResolvedValue([qr, qr, bar]);
    const supported = vi.fn(async () => formats);
    const open = vi.fn();
    vi.stubGlobal('BarcodeDetector', class {
        static getSupportedFormats = supported;
        constructor(options: unknown) { open(options); }
        detect = detect;
    });
    const close = vi.fn();
    const bitmap = { close };
    const prepare = vi.fn(async () => bitmap);
    vi.stubGlobal('createImageBitmap', prepare);
    return { detect, supported, open, prepare, bitmap, close };
}

function camera() {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
    const acquire = vi.fn(async () => stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: acquire } });
    const video = document.createElement('video');
    Object.defineProperties(video, {
        readyState: { value: 4, configurable: true },
        play: { value: vi.fn(async () => undefined) },
        srcObject: { writable: true, value: null },
    });
    return { video, stream, track, acquire };
}

function deferred<T>() {
    let finish!: (value: T) => void;
    const promise = new Promise<T>(resolve => { finish = resolve; });
    return { promise, finish };
}

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

it('inspects capabilities only on demand, reads an upright photo once and strips extra metadata', async () => {
    const { detect, prepare, supported, bitmap, close, open } = detector();
    const { acquire } = camera();
    const reader = createCodeReader();
    expect(reader.state()).toBe('idle');
    expect(supported).not.toHaveBeenCalled();
    detect.mockResolvedValueOnce([Object.assign({ boundingBox: {} }, qr), qr, bar, { ...qr, rawValue: '' }]);
    expect(await reader.scan(file)).toEqual([qr, bar]);
    expect(prepare).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' });
    expect(detect).toHaveBeenCalledWith(bitmap);
    expect(open).toHaveBeenCalledWith({ formats: expect.arrayContaining(['qr_code', 'code_128']) });
    expect(close).toHaveBeenCalledOnce();
    expect(acquire).not.toHaveBeenCalled();
    expect(reader.state()).toBe('complete');
    expect(reader.error()).toBeNull();
});

it('limits detection and results to the requested format and preserves untrusted text verbatim', async () => {
    const { detect, open } = detector();
    const text = { ...bar, rawValue: '<img src=x>  ' };
    detect.mockResolvedValueOnce([qr, text, text]);
    const result = await createCodeReader().scan(file, { formats: ['code_128', 'code_128'] });
    expect(open).toHaveBeenCalledWith({ formats: ['code_128'] });
    expect(result).toEqual([text]);
});

it('reports unsupported formats before prompting for access', async () => {
    const { video, acquire } = camera();
    detector(['code_128']);
    const reader = createCodeReader();
    expect(await reader.scan(video, { formats: ['qr_code'] })).toBeNull();
    expect(reader.error()).toBe('unsupported');
    expect(acquire).not.toHaveBeenCalled();
    expect(await reader.scan(video, { formats: [] })).toBeNull();
    expect(acquire).not.toHaveBeenCalled();
});

it('loads a fallback only for missing formats, passing it a session lifetime', async () => {
    detector(['qr_code']);
    const reader = createCodeReader();
    const fallback = vi.fn(async (_formats: readonly string[], _signal: AbortSignal) => ({ detect: async () => [bar] }));
    expect(await reader.scan(file, { formats: ['qr_code'], fallback })).toEqual([qr]);
    expect(fallback).not.toHaveBeenCalled();
    expect(await reader.scan(file, { formats: ['qr_code', 'code_128'], fallback })).toEqual([bar]);
    expect(fallback.mock.calls[0][0]).toEqual(['qr_code', 'code_128']);
    expect(fallback.mock.calls[0][1].aborted).toBe(true);
    vi.stubGlobal('BarcodeDetector', undefined);
    expect(await reader.scan(file, { fallback })).toEqual([bar]);
});

it('distinguishes no code, an unreadable image and a decoder error, releasing every bitmap', async () => {
    const { detect, prepare, close } = detector();
    const reader = createCodeReader();
    prepare.mockRejectedValueOnce(Error('image'));
    expect(await reader.scan(file)).toBeNull();
    expect(reader.error()).toBe('image');
    detect.mockRejectedValueOnce(Error('decoder'));
    expect(await reader.scan(file)).toBeNull();
    expect(reader.error()).toBe('decode');
    detect.mockResolvedValueOnce([]);
    expect(await reader.scan(file)).toEqual([]);
    expect(reader.error()).toBeNull();
    expect(close).toHaveBeenCalledTimes(2);
});

it('stops video on the first result and never asks for audio', async () => {
    const { video, track, acquire } = camera();
    const { detect } = detector();
    expect(await createCodeReader().scan(video, { formats: ['qr_code'], facingMode: 'user' })).toEqual([qr]);
    expect(acquire).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'user' } }, audio: false });
    expect(detect).toHaveBeenCalledWith(video);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull();
});

it('returns immediately on cancellation and releases a late grant without touching the next session', async () => {
    const { video, track, acquire, stream } = camera();
    detector();
    const reader = createCodeReader();
    const grant = deferred<typeof stream>();
    acquire.mockReturnValueOnce(grant.promise);
    const first = reader.scan(video);
    await vi.waitFor(() => expect(acquire).toHaveBeenCalledOnce());
    reader.cancel();
    expect(await first).toBeNull();
    expect(await reader.scan(file)).toEqual([qr, bar]);
    grant.finish(stream);
    await vi.waitFor(() => expect(track.stop).toHaveBeenCalledOnce());
    expect(video.play).not.toHaveBeenCalled();
    expect(reader.state()).toBe('complete');
});

it('stops a busy camera when a file replaces it and discards late results', async () => {
    const { video, track } = camera();
    const { detect } = detector();
    const reader = createCodeReader();
    const frame = deferred<ScannedCode[]>();
    detect.mockReturnValueOnce(frame.promise);
    const first = reader.scan(video);
    await vi.waitFor(() => expect(detect).toHaveBeenCalledOnce());
    const next = reader.scan(file);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(await first).toBeNull();
    expect(await next).toEqual([qr, bar]);
    frame.finish([]);
    await frame.promise;
    expect(reader.state()).toBe('complete');
});

it('closes a bitmap even if its decoding finishes after cancellation', async () => {
    const { prepare, bitmap, close, detect } = detector();
    const pending = deferred<typeof bitmap>();
    prepare.mockReturnValueOnce(pending.promise);
    const reader = createCodeReader();
    const turn = reader.scan(file);
    await vi.waitFor(() => expect(prepare).toHaveBeenCalledOnce());
    reader.cancel();
    expect(await turn).toBeNull();
    pending.finish(bitmap);
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(detect).not.toHaveBeenCalled();
});

it('recovers after permission denial without leaking a browser error', async () => {
    const { video, acquire } = camera();
    detector();
    acquire.mockRejectedValueOnce(new DOMException('private device name', 'NotAllowedError'));
    const reader = createCodeReader();
    expect(await reader.scan(video)).toBeNull();
    expect(reader.error()).toBe('denied');
    expect(await reader.scan(file)).toEqual([qr, bar]);
    expect(reader.error()).toBeNull();
});

it.each(['ended', 'pagehide', 'hidden', 'dispose'])('releases pending playback on %s', async mode => {
    const { video, track } = camera();
    const { detect } = detector();
    const pending = deferred<void>();
    vi.mocked(video.play).mockReturnValueOnce(pending.promise);
    const reader = createCodeReader();
    const turn = reader.scan(video);
    await vi.waitFor(() => expect(video.play).toHaveBeenCalledOnce());
    if (mode === 'ended') track.dispatchEvent(new Event('ended'));
    if (mode === 'pagehide') window.dispatchEvent(new Event('pagehide'));
    if (mode === 'hidden') {
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
    }
    if (mode === 'dispose') reader.dispose();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(await turn).toBeNull();
    expect(video.srcObject).toBeNull();
    expect(reader.error()).toBe(mode === 'ended' ? 'camera' : null);
    pending.finish();
    await pending.promise;
    expect(detect).not.toHaveBeenCalled();
});

it('uses one decoder at a time and suppresses repeated sightings in continuous mode', async () => {
    vi.useFakeTimers();
    const { video, track } = camera();
    const { detect } = detector();
    const reader = createCodeReader();
    const pending = deferred<ScannedCode[]>();
    detect.mockReturnValueOnce(pending.promise);
    const continuous = vi.fn();
    const turn = reader.scan(video, { continuous });
    await vi.advanceTimersByTimeAsync(2000);
    expect(detect).toHaveBeenCalledOnce();
    pending.finish([qr]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(continuous.mock.calls).toEqual([[[qr]], [[bar]]]);
    expect(detect.mock.calls.length).toBeLessThanOrEqual(21);
    reader.cancel();
    expect(await turn).toBeNull();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
});

it('ties cancellation to the owning scope and never restarts after disposal', async () => {
    const { video, acquire } = camera();
    const { supported } = detector();
    const [reader, release] = collectDisposers(() => createCodeReader());
    const turn = reader.scan(video);
    release();
    expect(await turn).toBeNull();
    expect(await reader.scan(file)).toBeNull();
    expect(supported).toHaveBeenCalledOnce();
    expect(acquire).not.toHaveBeenCalled();
});

it('does not orphan a newer request started by the previous decoder during cleanup', async () => {
    const { video } = camera();
    const { detect } = detector();
    vi.stubGlobal('BarcodeDetector', undefined);
    const reader = createCodeReader();
    const pending = deferred<ScannedCode[]>();
    detect.mockReturnValueOnce(pending.promise);
    let next: Promise<ScannedCode[] | null> | undefined;
    const fallback = (_: readonly string[], signal: AbortSignal) => {
        signal.addEventListener('abort', () => { next = reader.scan(file, { fallback: () => ({ detect }) }); });
        return { detect };
    };
    const first = reader.scan(video, { fallback });
    await vi.waitFor(() => expect(detect).toHaveBeenCalledOnce());
    const replaced = reader.scan(file, { fallback: () => ({ detect }) });
    expect(await first).toBeNull();
    pending.finish([]);
    expect(await replaced).toBeNull();
    expect(await next).toEqual([qr, bar]);
    expect(detect).toHaveBeenCalledTimes(2);
});

it('allows a new sighting after an absence but tolerates short gaps', async () => {
    vi.useFakeTimers();
    const { video } = camera();
    const { detect } = detector();
    const reader = createCodeReader();
    let visible = true;
    detect.mockImplementation(async () => visible ? [qr] : []);
    const continuous = vi.fn();
    const turn = reader.scan(video, { continuous });
    await vi.advanceTimersByTimeAsync(1);
    visible = false;
    await vi.advanceTimersByTimeAsync(250);
    visible = true;
    await vi.advanceTimersByTimeAsync(150);
    expect(continuous).toHaveBeenCalledOnce();
    visible = false;
    await vi.advanceTimersByTimeAsync(1000);
    visible = true;
    await vi.advanceTimersByTimeAsync(150);
    expect(continuous).toHaveBeenCalledTimes(2);
    reader.cancel();
    expect(await turn).toBeNull();
});

it('stops on keep-alive suspension and needs a fresh action after resume', async () => {
    const { video, track, acquire } = camera();
    detector();
    const [reader, dispose, scope] = collectScope(() => createCodeReader());
    const turn = reader.scan(video, { continuous: vi.fn() });
    await vi.waitFor(() => expect(reader.state()).toBe('reading'));
    try {
        suspendScope(scope);
        expect(track.stop).toHaveBeenCalledOnce();
        expect(await turn).toBeNull();
        expect(await reader.scan(video)).toBeNull();
        resumeScope(scope);
        expect(acquire).toHaveBeenCalledOnce();
        expect(reader.state()).toBe('idle');
        expect(await reader.scan(file)).toEqual([qr, bar]);
    } finally {
        dispose();
    }
});
