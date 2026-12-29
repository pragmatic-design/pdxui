import { afterEach, expect, it, vi } from 'vitest';
import { youtubePlayer } from '../../src/video-player/providers';
import { cleanup, tick } from './helpers';
import '../../src/video-player/pdx-video-player.pdx';

type Player = HTMLElement & {
    src: string;
    file: Blob | null;
    load(): void;
    play(): Promise<void>;
    pause(): void;
    seek(time: number): void;
    playClip(start: number, end: number): Promise<void>;
};

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

async function player(props: Record<string, unknown> = {}) {
    const host = Object.assign(document.createElement('pdx-video-player'), { src: '/first.webm', ...props }) as Player;
    document.body.appendChild(host);
    await tick(8);
    return host;
}

function metadata(host: Player) {
    const video = host.querySelector('video')!;
    Object.defineProperty(video, 'duration', { value: 12, configurable: true });
    video.dispatchEvent(new Event('loadedmetadata'));
    return video;
}

it('does not request the video until activation and exposes a keyboard play button', async () => {
    const host = await player();
    expect(host.querySelector('video[src],source')).toBeNull();
    expect(host.querySelector('button[data-part=playButton]')?.getAttribute('aria-label')).toBe('Play');
    host.load();
    expect(host.querySelector('video')?.getAttribute('src')).toBe('/first.webm');
    const v = metadata(host);
    host.seek(18);
    expect(v.currentTime).toBe(12);
    host.seek(-1);
    expect(v.currentTime).toBe(0);
});

it('coalesces overlapping seeks and never ends a preview on a superseded frame', async () => {
    const host = await player();
    const ended = vi.fn();
    host.addEventListener('pdx-clip-end', ended);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    host.load();
    const video = metadata(host);
    host.seek(9);
    Object.defineProperty(video, 'seeking', { value: true, configurable: true });
    host.seek(2);
    await host.playClip(1, 3);
    expect(video.currentTime).toBe(9);
    video.dispatchEvent(new Event('timeupdate'));
    expect(ended).not.toHaveBeenCalled();
    Object.defineProperty(video, 'seeking', { value: false });
    video.dispatchEvent(new Event('seeked'));
    expect(video.currentTime).toBe(1);
    video.currentTime = 3.1;
    video.dispatchEvent(new Event('timeupdate'));
    expect(ended).toHaveBeenCalledOnce();
});

it('rejects unsafe video and poster addresses and can retry with a valid source', async () => {
    const host = await player({ src: 'javascript:bad()', poster: 'javascript:bad()' });
    const error = vi.fn();
    host.addEventListener('pdx-video-error', error);
    host.load();
    expect(host.querySelector('[src],[poster]')).toBeNull();
    expect(error).toHaveBeenCalledOnce();
    host.src = '/second.webm';
    await tick(6);
    host.load();
    expect(host.querySelector('video')?.getAttribute('src')).toBe('/second.webm');
});

it('seeks to transcript entries before metadata and renders user text literally', async () => {
    const host = await player({ cues: [{ start: 4, end: 6, text: '<img src=x>' }] });
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const jump = host.querySelector<HTMLButtonElement>('details button')!;
    expect(jump.textContent).toContain('<img src=x>');
    expect(jump.querySelector('img')).toBeNull();
    jump.click();
    const video = metadata(host);
    expect(video.currentTime).toBe(4);
    expect(play).toHaveBeenCalledOnce();
});

it('ends an excerpt exactly once and makes an ordinary seek leave clip mode', async () => {
    const host = await player();
    host.load();
    const v = metadata(host);
    vi.spyOn(v, 'play').mockResolvedValue();
    const ended = vi.fn();
    host.addEventListener('pdx-clip-end', ended);
    await host.playClip(2, 4);
    expect(v.currentTime).toBe(2);
    v.currentTime = 4.12;
    v.dispatchEvent(new Event('timeupdate'));
    v.dispatchEvent(new Event('timeupdate'));
    expect(v.currentTime).toBe(4);
    expect(ended).toHaveBeenCalledOnce();
    await host.playClip(1, 3);
    host.seek(9);
    v.dispatchEvent(new Event('timeupdate'));
    expect(v.currentTime).toBe(9);
    await expect(host.playClip(-1, 2)).rejects.toThrow(RangeError);
    await expect(host.playClip(8, 7)).rejects.toThrow(RangeError);
    await expect(host.playClip(8, 13)).rejects.toThrow(RangeError);
    await expect(host.playClip(0, NaN)).rejects.toThrow(RangeError);
});

it('ignores a stale play rejection and old media events after changing sources', async () => {
    const host = await player();
    const error = vi.fn(), ready = vi.fn();
    host.addEventListener('pdx-video-error', error);
    host.addEventListener('pdx-video-ready', ready);
    host.load();
    const old = host.querySelector('video')!;
    let reject!: (reason: Error) => void;
    vi.spyOn(old, 'play').mockReturnValue(new Promise((_, no) => { reject = no; }));
    const playing = host.play();
    host.src = '/next.webm';
    await tick(6);
    reject(new Error('old'));
    await playing;
    old.dispatchEvent(new Event('loadedmetadata'));
    old.dispatchEvent(new Event('error'));
    expect(ready).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(host.querySelector('video[src]')).toBeNull();
    host.load();
    metadata(host);
    expect(ready).toHaveBeenCalledOnce();
});

it('handles blocked playback and keeps a retry available', async () => {
    const host = await player();
    const error = vi.fn();
    host.addEventListener('pdx-video-error', e => error((e as CustomEvent).detail));
    host.load();
    const v = metadata(host);
    const play = vi.spyOn(v, 'play').mockRejectedValueOnce(new Error('blocked')).mockResolvedValue();
    await host.play();
    expect(error).toHaveBeenCalledWith({ reason: 'play' });
    await host.play();
    expect(play).toHaveBeenCalledTimes(2);
});

it('revokes only player-owned URLs after replacement, decode error or disconnect', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:one').mockReturnValueOnce('blob:two');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const host = await player({ src: 'blob:external', file: new Blob(['a']) });
    expect(create).not.toHaveBeenCalled();
    host.load();
    host.load();
    expect(create).toHaveBeenCalledOnce();
    host.querySelector('video')!.dispatchEvent(new Event('error'));
    expect(revoke).toHaveBeenCalledWith('blob:one');
    host.file = null;
    await tick(6);
    host.load();
    host.file = new Blob(['b']);
    await tick(6);
    host.load();
    host.remove();
    expect(revoke.mock.calls).toEqual([['blob:one'], ['blob:two']]);
});

it('loads only the privacy-enhanced iframe when the app has not requested the SDK', async () => {
    const host = await player({ provider: youtubePlayer('fixture1234') });
    const insert = vi.spyOn(document.head, 'appendChild');
    host.load();
    const frame = host.querySelector('iframe')!;
    expect(new URL(frame.src).origin).toBe('https://www.youtube-nocookie.com');
    expect(insert.mock.calls.some(([el]) => el instanceof HTMLScriptElement)).toBe(false);
    expect(new URL(frame.src).searchParams.has('enablejsapi')).toBe(false);
    host.remove();
    expect(frame.isConnected).toBe(false);
});

it('lets a visitor start a provider from the surface, then stops sampling on pause, hide and disposal', async () => {
    const host = await player({ provider: youtubePlayer('fixture1234') });
    expect(host.querySelector('iframe')).toBeNull();
    const start = host.querySelector<HTMLButtonElement>('[data-part=surface]');
    expect(start).toBeTruthy();
    const read = vi.fn(() => 4);
    const destroy = vi.fn();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    vi.stubGlobal('YT', { Player: class {
        constructor(_frame: HTMLIFrameElement, private options: { events: {
            onReady(e: {target: unknown}): void;
            onStateChange(e: {data: number}): void;
        } }) {
            options.events.onReady({ target: this });
        }
        getCurrentTime = read;
        getDuration = () => 10;
        getAvailablePlaybackRates = () => [1];
        playVideo() { this.options.events.onStateChange({ data: 1 }); }
        pauseVideo() { this.options.events.onStateChange({ data: 2 }); }
        destroy = destroy;
    } });
    vi.useFakeTimers();
    try {
        start!.click();
        expect(host.querySelector('iframe')?.getAttribute('allow')).toMatch(/\bautoplay\b/);
        await Promise.resolve();
        await Promise.resolve();
        read.mockClear();
        vi.advanceTimersByTime(1000);
        expect(read).toHaveBeenCalledTimes(4);
        hidden.mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        vi.advanceTimersByTime(1000);
        expect(read).toHaveBeenCalledTimes(4);
        hidden.mockReturnValue(false);
        document.dispatchEvent(new Event('visibilitychange'));
        host.pause();
        read.mockClear();
        vi.advanceTimersByTime(1000);
        expect(read).not.toHaveBeenCalled();
        await host.play();
        host.remove();
        await Promise.resolve();
        expect(destroy).toHaveBeenCalledOnce();
        read.mockClear();
        document.dispatchEvent(new Event('visibilitychange'));
        vi.advanceTimersByTime(1000);
        expect(read).not.toHaveBeenCalled();
    } finally {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    }
});
