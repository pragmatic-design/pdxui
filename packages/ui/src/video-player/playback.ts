import { sanitizeMediaUrl } from '@pdxui/core';

export interface VideoCue {
    /** Seconds from the beginning of the media. */
    start: number;
    end: number;
    text: string;
}

export interface VideoClip {
    start: number;
    end: number;
}

export type VideoFailure = 'source' | 'decode' | 'play' | 'fullscreen';

export const validClip = (start: number, end: number, duration: number) =>
    Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < end && end <= duration;

export function videoClock(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor(seconds / 60) % 60;
    const s = Math.floor(seconds) % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
}

export interface VideoProvider {
    connect(root: HTMLElement, observer: VideoObserver): VideoSession | null;
}

export interface VideoSession {
    source: string | Blob | VideoProvider;
    play(range?: VideoClip): Promise<void>;
    pause(): void;
    seek(time: number): void;
    close(): void;
    sync(label: string, muted: boolean, volume: number, speed: number): void;
    captions?(cues: readonly VideoCue[], enabled: boolean, label: string): void;
}

export interface VideoObserver {
    ready(duration: number, rates?: number[]): void;
    rate?(value: number): void;
    time(seconds: number): void;
    playing(value: boolean): void;
    failed(reason: VideoFailure): void;
    ended(clip: VideoClip | null): void;
}

/** One element per resource. Detached decoders cannot publish events to their replacement. */
export function openVideo(root: HTMLElement, source: Blob | string, observer: VideoObserver) {
    const owned = typeof source !== 'string';
    const url = owned ? URL.createObjectURL(source) : sanitizeMediaUrl(source);
    if (!url || /^(?:mailto|tel|ftp|data):/i.test(url)) return null;

    const video = root.ownerDocument.createElement('video');
    const events = new AbortController();
    const { signal } = events;
    let revision = 0;
    let clip: VideoClip | null = null;
    let pendingTime: number | undefined;
    let duration = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let track: TextTrack | undefined;
    let currentCues: readonly VideoCue[] | undefined;

    function clearDeadline() {
        clearTimeout(timer);
        timer = undefined;
    }

    function pause() {
        revision++;
        clearDeadline();
        video.pause();
        observer.playing(false);
    }

    // timeupdate alone can miss the out point by hundreds of milliseconds. Only
    // arm a timer for excerpts, recomputing from media time after stalls or speed changes.
    function deadline() {
        clearDeadline();
        if (!clip || pendingTime !== undefined || video.seeking) return;
        const remaining = clip.end - video.currentTime;
        if (remaining <= 0 || video.ended) {
            const finished = clip;
            clip = null;
            pause();
            video.currentTime = finished.end;
            observer.time(finished.end);
            observer.ended(finished);
        } else if (!video.paused && video.playbackRate > 0) {
            timer = setTimeout(deadline, Math.min(2147483647, Math.max(16, 1000 * remaining / video.playbackRate)));
        }
    }

    function seek(seconds: number) {
        if (!Number.isFinite(seconds)) return;
        clip = null;
        clearDeadline();
        pendingTime = Math.max(0, seconds);
        flushSeek();
    }

    // Rapid edits can leave a decoder waiting forever when the target changes
    // during a seek. Keep only the latest target until the current seek completes.
    function flushSeek() {
        if (!duration || pendingTime === undefined || video.seeking) return;
        const target = Math.min(duration, pendingTime);
        pendingTime = undefined;
        if (video.currentTime !== target) video.currentTime = target;
        observer.time(video.currentTime);
    }

    async function play(range?: VideoClip) {
        if (range) {
            seek(range.start);
            clip = range;
        } else if (video.ended || (duration && video.currentTime >= duration)) seek(0);
        const turn = ++revision;
        try {
            await video.play();
            if (turn === revision) deadline();
        } catch {
            // A pause, a new play command and disposal each supersede the pending request.
            if (turn === revision) {
                pause();
                observer.failed('play');
            }
        }
    }

    function captions(cues: readonly VideoCue[], enabled: boolean, label: string) {
        if (typeof VTTCue !== 'function' || !video.addTextTrack || (!track && !cues.length)) return;
        track ??= video.addTextTrack('captions', label);
        if (cues !== currentCues) {
            track.mode = 'hidden';
            while (track.cues?.length) track.removeCue(track.cues[0]);
            for (const cue of cues) {
                const plain = cue.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                track.addCue(new VTTCue(cue.start, cue.end, plain));
            }
            currentCues = cues;
        }
        track.mode = enabled ? 'showing' : 'disabled';
    }

    video.addEventListener('loadedmetadata', () => {
        duration = Number.isFinite(video.duration) ? video.duration : 0;
        flushSeek();
        observer.ready(duration);
    }, { signal });
    video.addEventListener('error', () => observer.failed('decode'), { signal });
    video.addEventListener('play', () => observer.playing(true), { signal });
    video.addEventListener('pause', () => {
        clearDeadline();
        observer.playing(false);
    }, { signal });
    video.addEventListener('timeupdate', () => {
        if (pendingTime !== undefined) return;
        observer.time(video.currentTime);
        if (clip && video.currentTime >= clip.end) deadline();
    }, { signal });
    video.addEventListener('seeked', () => {
        flushSeek();
        deadline();
    }, { signal });
    for (const name of ['playing', 'ratechange']) video.addEventListener(name, deadline, { signal });
    for (const name of ['waiting', 'seeking']) video.addEventListener(name, clearDeadline, { signal });
    video.addEventListener('ended', () => {
        if (clip) deadline();
        else if (video.ended) observer.ended(null);
    }, { signal });
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = url;
    root.appendChild(video);

    const close = () => {
        if (signal.aborted) return;
        events.abort();
        revision++;
        clearDeadline();
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        if (owned) URL.revokeObjectURL(url);
    };

    function sync(label: string, muted: boolean, volume: number, speed: number) {
        video.setAttribute('aria-label', label);
        video.muted = muted;
        if (video.volume !== volume) video.volume = volume;
        if (video.playbackRate !== speed) video.playbackRate = speed;
    }

    return { source, video, play, pause, seek, close, captions, sync };
}
