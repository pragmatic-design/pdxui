import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/video-editor/pdx-video-editor.pdx';

type Clip = { start: number; end: number };
type Editor = HTMLElement & {
    src: string;
    value: Clip | null;
    setClip(start: number, end: number): boolean;
    getClip(): Clip | null;
    undo(): boolean;
    redo(): boolean;
    resetClip(): void;
    preview(): Promise<void>;
    exportClip(): Promise<void>;
    cancelExport(): void;
};

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

async function setup(props = {}) {
    const host = Object.assign(document.createElement('pdx-video-editor'), { src: '/test.webm', ...props }) as Editor;
    document.body.appendChild(host);
    await tick(8);
    const child = host.querySelector('pdx-video-player') as HTMLElement & { load(): void };
    expect(child.querySelector('video[src]')).toBeNull();
    child.load();
    const video = child.querySelector('video')!;
    Object.defineProperty(video, 'duration', { value: 12, configurable: true });
    video.dispatchEvent(new Event('loadedmetadata'));
    await tick(5);
    return { host, video };
}

it('does not undo a source trim into a different cut selected by the application', async () => {
    const { host } = await setup({ value: { start: 2, end: 6 } });
    host.setClip(3, 5);
    await tick(3);
    host.value = { start: 3, end: 5 };
    await tick(3);
    expect(host.undo()).toBe(true);
    expect(host.redo()).toBe(true);
    host.value = { start: 8, end: 11 };
    await tick(3);
    expect(host.undo()).toBe(false);
    expect(host.getClip()).toEqual({ start: 8, end: 11 });
});

it('announces ready on the editor after resolving the selection and forwards playback failures', async () => {
    const { host, video } = await setup({ value: { start: 2, end: 6 } });
    const ready = vi.fn((event: Event) => ({ detail: (event as CustomEvent).detail, clip: host.getClip() }));
    const failed = vi.fn((event: Event) => ({ detail: (event as CustomEvent).detail, clip: host.getClip() }));
    host.addEventListener('pdx-video-ready', ready);
    host.addEventListener('pdx-video-error', failed);
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(ready).toHaveBeenCalledOnce();
    expect(ready.mock.results[0].value).toEqual({ detail: { duration: 12 }, clip: { start: 2, end: 6 } });
    video.dispatchEvent(new Event('error'));
    expect(failed).toHaveBeenCalledOnce();
    expect(failed.mock.results[0].value).toEqual({ detail: { reason: 'decode' }, clip: null });
});

it('restores a saved interval, rejects invalid bounds and keeps reset undoable', async () => {
    const { host } = await setup({ value: { start: 2, end: 5 } });
    expect(host.getClip()).toEqual({ start: 2, end: 5 });
    for (const [a, b] of [[-1, 4], [3, 3], [5, 3], [0, 13], [NaN, 6], [1, Infinity]]) {
        expect(host.setClip(a, b)).toBe(false);
    }
    expect(host.undo()).toBe(false);
    expect(host.setClip(1.25, 4.5)).toBe(true);
    expect(host.value).toEqual({ start: 1.25, end: 4.5 });
    host.resetClip();
    expect(host.getClip()).toEqual({ start: 0, end: 12 });
    expect(host.undo()).toBe(true);
    expect(host.getClip()).toEqual({ start: 1.25, end: 4.5 });
    expect(host.undo()).toBe(true);
    expect(host.getClip()).toEqual({ start: 2, end: 5 });
    expect(host.redo()).toBe(true);
    expect(host.getClip()).toEqual({ start: 1.25, end: 4.5 });
});

it('previews only the selected interval, and clears stale edits on a source switch', async () => {
    const { host, video } = await setup();
    vi.spyOn(video, 'play').mockResolvedValue();
    host.setClip(0.75, 3.25);
    await host.preview();
    expect(video.currentTime).toBe(0.75);
    video.currentTime = 3.4;
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.currentTime).toBe(3.25);
    host.src = '/new.webm';
    await tick(6);
    expect(host.getClip()).toBeNull();
    expect(host.value).toBeNull();
    expect(host.undo()).toBe(false);
    expect(host.querySelector('video[src]')).toBeNull();
});

it('publishes the selected clip only through an explicit exporter', async () => {
    const file = new Blob(['media'], { type: 'video/webm' });
    const blob = new Blob(['clip'], { type: 'video/webm' });
    const exporter = vi.fn(async () => blob);
    const { host } = await setup({ file, exporter });
    const output = vi.fn();
    host.addEventListener('pdx-clip-export', e => output((e as CustomEvent).detail));
    host.setClip(2, 3);
    await host.exportClip();
    expect(exporter).toHaveBeenCalledWith({ source: file, start: 2, end: 3 }, expect.any(AbortSignal));
    expect(output).toHaveBeenCalledWith({ blob, start: 2, end: 3 });
});

it.each(['edit', 'cancel', 'disconnect', 'source'])('discards late provider output after %s', async mode => {
    let finish!: (value: Blob) => void;
    let active!: AbortSignal;
    const exporter = vi.fn((_: unknown, signal: AbortSignal) => {
        active = signal;
        return new Promise<Blob>(resolve => { finish = resolve; });
    });
    const { host } = await setup({ exporter });
    const output = vi.fn();
    host.addEventListener('pdx-clip-export', output);
    const pending = host.exportClip();
    if (mode === 'edit') host.setClip(1, 5);
    if (mode === 'cancel') host.cancelExport();
    if (mode === 'disconnect') host.remove();
    if (mode === 'source') host.src = '/next.webm';
    await tick(6);
    expect(active.aborted).toBe(true);
    finish(new Blob(['old']));
    await pending;
    expect(output).not.toHaveBeenCalled();
});

it('allows retry after an exporter failure', async () => {
    const exporter = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Blob(['ok']));
    const { host } = await setup({ exporter });
    const failed = vi.fn(), output = vi.fn();
    host.addEventListener('pdx-clip-error', failed);
    host.addEventListener('pdx-clip-export', output);
    await host.exportClip();
    await host.exportClip();
    expect(failed).toHaveBeenCalledOnce();
    expect(output).toHaveBeenCalledOnce();
});
