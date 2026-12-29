import { sanitizeMediaUrl } from '@pdxui/core';
import type { VideoClip } from '../video-player/playback';

interface Options {
    canSelect(): boolean;
    clip(): VideoClip;
    preview(time: number, draft?: VideoClip): void;
    commit(start: number, end: number): void;
    cancel(): void;
    failed(): void;
}

/** One muted decoder, at most 16 samples. Never seek the playback decoder to generate thumbnails. */
export function filmstrip(host: HTMLElement, source: Blob | string, duration: number, options: Options) {
    const canvas = host.querySelector('canvas')!;
    const ctx = canvas.getContext('2d');
    const video = host.ownerDocument.createElement('video');
    const controller = new AbortController();
    const listen = { signal: controller.signal };
    const owned = typeof source !== 'string';
    const url = owned ? URL.createObjectURL(source) : sanitizeMediaUrl(source);
    let frame = 0;
    let released = false;
    let watchdog: ReturnType<typeof setTimeout>;
    // Time out inactivity. A remote file can still be downloading its metadata
    // after ten seconds, while an unsupported seek may never fire an error.
    function waitForDecoder() {
        clearTimeout(watchdog);
        watchdog = setTimeout(failed, 10_000);
    }
    function release() {
        if (released) return;
        released = true;
        video.onprogress = null;
        clearTimeout(watchdog);
        video.removeAttribute('src');
        video.load();
        if (owned && url) URL.revokeObjectURL(url);
    }
    function failed() {
        if (released) return;
        options.failed();
        release();
    }
    // Keep a small, fixed contact sheet. Drawing it stretched into a narrow
    // timeline distorts every frame. Recompose only on finish and resize.
    const count = 16;
    const samples = host.ownerDocument.createElement('canvas');
    const sample = samples.getContext('2d');
    samples.width = count * 128;
    samples.height = 72;
    let observer: ResizeObserver | undefined;
    function paint() {
        if (!ctx || !frame) return;
        const width = Math.min(4096, canvas.clientWidth);
        if (!width) return;
        const height = canvas.clientHeight || 72;
        canvas.width = width;
        canvas.height = height;
        const cells = Math.min(count, Math.max(1, Math.ceil(width / (height * 16 / 9))));
        for (let i = 0; i < cells; i++) {
            const index = Math.floor((i + 0.5) * count / cells);
            if (index >= frame) break;
            const x = Math.round(i * width / cells);
            const w = Math.round((i + 1) * width / cells) - x;
            const scale = Math.max(w / 128, height / 72);
            const sw = w / scale, sh = height / scale;
            ctx.drawImage(samples, index * 128 + (128 - sw) / 2, (72 - sh) / 2, sw, sh, x, 0, w, height);
        }
    }
    // Yield between decoder seeks. A playing source and input take priority
    // over the remaining thumbnails, even on a slow phone.
    let pending = 0;
    const seek = () => {
        video.onprogress = null;
        clearTimeout(watchdog);
        pending = requestAnimationFrame(() => {
            if (released) return;
            waitForDecoder();
            video.currentTime = duration * (frame + 0.5) / count;
        });
    };
    if (ctx && sample && url && !/^(?:mailto|tel|ftp|data):/i.test(url)) {
        video.muted = video.playsInline = true;
        if (!owned) video.onprogress = waitForDecoder;
        video.addEventListener('loadedmetadata', seek, listen);
        video.addEventListener('error', failed, listen);
        video.addEventListener('seeked', () => {
            if (released) return;
            const scale = Math.max(128 / video.videoWidth, 72 / video.videoHeight);
            const w = 128 / scale, h = 72 / scale;
            try {
                sample.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, frame * 128, 0, 128, 72);
            } catch { failed(); return; }
            canvas.dataset.samples = String(++frame);
            if (frame < count) {
                if (frame % 4 === 0) paint();
                seek();
            } else {
                release();
                paint();
                if (typeof ResizeObserver !== 'undefined') {
                    observer = new ResizeObserver(paint);
                    observer.observe(canvas);
                }
            }
        }, listen);
        waitForDecoder();
        video.src = url;
    } else failed();

    let drag: { id: number; anchor: number; x: number; create: boolean; clip?: VideoClip; next?: VideoClip } | undefined;
    function time(e: PointerEvent) {
        const rect = host.getBoundingClientRect();
        return Math.max(0, Math.min(duration, duration * (e.clientX - rect.left) / rect.width));
    }
    function move(e: PointerEvent) {
        if (!drag || drag.id !== e.pointerId) return;
        const t = time(e);
        if (drag.create) {
            if (!drag.next && Math.abs(e.clientX - drag.x) < 4) return;
            const start = Math.round(Math.min(t, drag.anchor) * 100) / 100;
            const end = Math.min(duration, Math.round(Math.max(t, drag.anchor) * 100) / 100);
            if (start >= end) return;
            drag.next = { start, end };
            options.preview(t, drag.next);
            return;
        }
        if (!drag.clip) { options.preview(t); return; }
        if (!drag.next && Math.abs(e.clientX - drag.x) < 4) return;
        const span = drag.clip.end - drag.clip.start;
        const start = Math.min(duration - span, Math.max(0, Math.round((drag.clip.start + t - drag.anchor) * 100) / 100));
        drag.next = { start, end: Math.min(duration, start + span) };
        options.preview(start, drag.next);
    }
    function cancel() {
        if (!drag) return;
        const id = drag.id;
        drag = undefined;
        if (host.hasPointerCapture(id)) host.releasePointerCapture(id);
        options.cancel();
    }
    host.addEventListener('pointerdown', e => {
        if (drag || e.button || !e.isPrimary) return;
        // Claim the gesture before the outlet interprets a right swipe as Back.
        if (e.pointerType === 'touch') e.preventDefault();
        const anchor = time(e);
        const clip = options.clip();
        const inside = anchor >= clip.start && anchor <= clip.end && clip.end - clip.start < duration;
        const create = !e.shiftKey && options.canSelect() && clip.start === 0 && clip.end === duration;
        drag = { id: e.pointerId, anchor, x: e.clientX, create, clip: inside && !e.shiftKey ? clip : undefined };
        host.setPointerCapture(e.pointerId);
        host.focus({ preventScroll: true });
        if (!drag.clip) options.preview(anchor);
    }, listen);
    host.addEventListener('pointermove', move, listen);
    host.addEventListener('pointerup', e => {
        if (drag?.id !== e.pointerId) return;
        const { next, clip } = drag;
        drag = undefined;
        if (next) options.commit(next.start, next.end);
        else if (clip) options.preview(time(e));
    }, listen);
    host.addEventListener('pointercancel', cancel, listen);
    host.addEventListener('lostpointercapture', cancel, listen);
    host.addEventListener('keydown', e => {
        if (drag && e.key === 'Escape') { e.preventDefault(); cancel(); return; }
    }, listen);
    return () => { controller.abort(); cancelAnimationFrame(pending); observer?.disconnect(); release(); };
}
