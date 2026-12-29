import { afterEach, expect, it, vi } from 'vitest';
import type { CodeFallback } from '@pdxui/core';
import { tick, cleanup } from './helpers';
import '../../src/code-scanner/pdx-code-scanner.pdx';

const data = { format: 'qr_code', rawValue: '<img src=x>' };
const file = new File(['x'], 'ticket.png', { type: 'image/png' });

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

async function setup() {
    vi.stubGlobal('BarcodeDetector', undefined);
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ close })));
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    const acquire = vi.fn(async () => ({ getVideoTracks: () => [track], getTracks: () => [track] }));
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: acquire } });
    const detect = vi.fn(async () => [data, data]);
    const fallback = vi.fn<CodeFallback>(() => ({ detect }));
    const el = Object.assign(document.createElement('pdx-code-scanner'), {
        formats: 'qr_code', continuous: false, disabled: false, fallback, source: 'both',
    });
    const scan = vi.fn(), error = vi.fn();
    el.addEventListener('pdx-scan', event => scan((event as CustomEvent).detail));
    el.addEventListener('pdx-scan-error', event => error((event as CustomEvent).detail));
    document.body.append(el);
    await tick(8);
    const video = el.querySelector('video')!;
    Object.defineProperties(video, {
        readyState: { value: 4 },
        play: { value: vi.fn(async () => undefined) },
        srcObject: { writable: true, value: null },
    });
    const camera = el.querySelector<HTMLButtonElement>('[data-part=camera]')!;
    const input = el.querySelector('input')!;
    const upload = () => {
        Object.defineProperty(input, 'files', { configurable: true, value: [file] });
        input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    return { el, scan, error, camera, upload, fallback, acquire, track, input, video, detect, close };
}

it('does no work on mount and treats two separate photo selections as distinct gestures', async () => {
    const { el, upload, scan, input, acquire, fallback, close } = await setup();
    expect(fallback).not.toHaveBeenCalled();
    for (let i = 1; i <= 2; i++) {
        upload();
        await tick(12);
        expect(scan).toHaveBeenCalledTimes(i);
        expect(scan).toHaveBeenLastCalledWith({ source: 'file', codes: [data] });
        expect(input.value).toBe('');
        expect(close).toHaveBeenCalledTimes(i);
    }
    expect(fallback.mock.calls[0][0]).toEqual(['qr_code']);
    expect(acquire).not.toHaveBeenCalled();
    expect(el.querySelector('img,a')).toBeNull();
    expect(el.textContent).not.toContain(data.rawValue);
    expect(el.querySelector('[role=status]')!.textContent).toContain('Code read');
});

it('stops the camera before delivering the result', async () => {
    const { el, camera, scan, video, track } = await setup();
    el.addEventListener('pdx-scan', () => expect(track.stop).toHaveBeenCalledOnce());
    camera.click();
    await tick(15);
    expect(scan).toHaveBeenCalledWith({ source: 'camera', codes: [data] });
    expect(video.hidden).toBe(true);
    expect(video.srcObject).toBeNull();
});

it('explains unavailable detection before requesting a video stream', async () => {
    const { el, camera, scan, error, acquire } = await setup();
    Reflect.set(el, 'fallback', null);
    camera.click();
    await tick(12);
    expect(acquire).not.toHaveBeenCalled();
    expect(scan).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith({ source: 'camera', code: 'unsupported' });
    expect(el.querySelector('[role=status]')!.textContent).toContain('unavailable');
});

it.each(['escape', 'click', 'disabled', 'formats', 'mode', 'removed'])('releases continuous capture on %s', async mode => {
    const { el, camera, scan, video, track } = await setup();
    el.continuous = true;
    camera.click();
    await tick(15);
    expect(video.hidden).toBe(false);
    expect(camera.textContent).toContain('Stop');
    expect(scan).toHaveBeenCalledOnce();
    if (mode === 'escape') camera.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (mode === 'click') camera.click();
    if (mode === 'disabled') el.disabled = true;
    if (mode === 'formats') el.formats = 'ean_8';
    if (mode === 'mode') el.source = 'file';
    if (mode === 'removed') el.remove();
    await tick(10);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull();
    if (mode !== 'removed') expect(video.hidden).toBe(true);
});

it('allows a file after a denied camera and distinguishes a photo without a matching code', async () => {
    const { el, camera, scan, error, upload, acquire, detect } = await setup();
    acquire.mockRejectedValueOnce(new DOMException('private reason', 'NotAllowedError'));
    camera.click();
    await tick(12);
    expect(error).toHaveBeenCalledWith({ source: 'camera', code: 'denied' });
    expect(el.textContent).not.toContain('private reason');
    detect.mockResolvedValueOnce([]);
    upload();
    await tick(12);
    expect(scan).not.toHaveBeenCalled();
    expect(el.textContent).toContain('No matching code');
    upload();
    await tick(12);
    expect(scan).toHaveBeenCalledOnce();
    expect(el.textContent).not.toContain('No matching code');
});
