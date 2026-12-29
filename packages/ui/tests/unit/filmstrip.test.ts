import { afterEach, expect, it, vi } from 'vitest';
import { filmstrip } from '../../src/video-editor/filmstrip';

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('reports a stalled seek once and cancels the watchdog on teardown', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    host.append(document.createElement('canvas'));
    const context = new Proxy({}, { get: () => vi.fn() });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as CanvasRenderingContext2D);
    const create = vi.spyOn(document, 'createElement');
    const failed = vi.fn();
    const mount = () => filmstrip(host, '/movie.mp4', 10, {
        clip: () => ({ start: 0, end: 5 }), canSelect: () => true,
        commit: vi.fn(), preview: vi.fn(), cancel: vi.fn(), failed,
    });
    const dispose = mount();
    const video = create.mock.results.find(r => r.value instanceof HTMLVideoElement)!.value;
    // A remote file can continue downloading before metadata is available.
    for (let i = 0; i < 3; i++) {
        vi.advanceTimersByTime(8_000);
        video.dispatchEvent(new Event('progress'));
    }
    expect(failed).not.toHaveBeenCalled();
    video.dispatchEvent(new Event('loadedmetadata'));
    vi.advanceTimersByTime(100);
    expect(failed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(8_000);
    video.dispatchEvent(new Event('progress'));
    vi.advanceTimersByTime(7_000);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(video.hasAttribute('src')).toBe(false);
    dispose();
    mount()();
    vi.advanceTimersByTime(15_000);
    expect(failed).toHaveBeenCalledTimes(1);
});
