import type { VideoProvider } from './playback';
export type { VideoProvider, VideoSession, VideoObserver } from './playback';

/** Build the iframe URL only when the visitor asks to load it. No network or SDK at import. */
export function youtubeSource(id: string, start = 0) {
    if (!/^[\w-]{11}$/.test(id) || !Number.isSafeInteger(start) || start < 0) throw new RangeError('youtube.source');
    return {
        url: 'https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1&start=' + start,
        capabilities: { playback: true, seek: 'provider', frames: false, trim: false, export: false } as const,
    };
}

interface YouTubePlayer {
    playVideo(): void;
    pauseVideo(): void;
    seekTo(seconds: number, allowSeekAhead: boolean): void;
    getCurrentTime(): number;
    getDuration(): number;
    getAvailablePlaybackRates(): number[];
    setPlaybackRate(rate: number): void;
    mute(): void;
    unMute(): void;
    setVolume(level: number): void;
    destroy(): void;
}

type PlayerConstructor = new (frame: HTMLIFrameElement, options: {
    events: {
        onReady(event: { target: YouTubePlayer }): void;
        onStateChange(event: { data: number }): void;
        onPlaybackRateChange(event: { data: number }): void;
        onAutoplayBlocked(): void;
        onError(): void;
    };
}) => YouTubePlayer;
type ApiWindow = Window & { YT?: { Player?: PlayerConstructor }; onYouTubeIframeAPIReady?: () => void };
const pending = new WeakMap<Window, Promise<PlayerConstructor>>();

// Multiple embeds can share the host page's loader and its existing readiness callback.
function api(win: ApiWindow) {
    if (win.YT?.Player) return Promise.resolve(win.YT.Player);
    const loading = pending.get(win);
    if (loading) return loading;
    const promise = new Promise<PlayerConstructor>((resolve, reject) => {
        const url = 'https://www.youtube.com/iframe_api';
        const found = Array.from(win.document.scripts).find(script => script.src === url);
        const script = found ?? win.document.createElement('script');
        const prior = win.onYouTubeIframeAPIReady;
        const timer = win.setTimeout(failed, 15000);
        function finish() {
            win.clearTimeout(timer);
            script.removeEventListener('error', failed);
            if (win.onYouTubeIframeAPIReady === ready) win.onYouTubeIframeAPIReady = prior;
            pending.delete(win);
        }
        function failed() {
            finish();
            if (!found) script.remove();
            reject(new Error('youtube.api'));
        }
        function ready() {
            if (win.YT?.Player) {
                finish();
                resolve(win.YT.Player);
            } else failed();
            prior?.call(win);
        }
        win.onYouTubeIframeAPIReady = ready;
        script.addEventListener('error', failed);
        if (!found) {
            script.async = true;
            script.src = url;
            win.document.head.appendChild(script);
        }
    });
    pending.set(win, promise);
    return promise;
}

/**
 * After consent, embed youtube-nocookie.com with its own controls. An already
 * loaded IFrame API also enables integrated controls. Only loadSdk: true
 * authorises downloading YouTube's SDK into the host page with full DOM access.
 */
export function youtubePlayer(id: string, start = 0, options: { loadSdk?: boolean } = {}): VideoProvider {
    const { url } = youtubeSource(id, start);
    const source: VideoProvider = {
        connect(root, observer) {
            const doc = root.ownerDocument;
            const win = doc.defaultView;
            if (!win) return null;
            const frame = doc.createElement('iframe');
            const address = new URL(url);
            const integrated = options.loadSdk === true || !!(win as ApiWindow).YT?.Player;
            if (integrated) {
                address.searchParams.set('enablejsapi', '1');
                address.searchParams.set('origin', win.location.origin);
            }
            frame.src = address.href;
            frame.referrerPolicy = 'strict-origin-when-cross-origin';
            // The first playVideo() crosses origins even when the visitor clicked
            // our Play button. Delegate playback only to this consented frame.
            frame.allow = 'autoplay; fullscreen; picture-in-picture';
            frame.allowFullscreen = true;
            // The player supplies its localised accessible label through sync() on connection.
            root.appendChild(frame);

            let closed = false, playing = false, playRequested = false;
            let instance: YouTubePlayer | undefined, player: YouTubePlayer | undefined;
            let timer: number | undefined, pendingSeek: number | undefined;
            let duration = -1;
            let quiet = false, gain = 1, speed = 1;
            let rates: number[] = [];
            function sample() {
                if (!player || closed) return;
                const length = player.getDuration();
                if (length !== duration) {
                    duration = length;
                    rates = player.getAvailablePlaybackRates();
                    observer.ready(duration, rates.length ? rates : [1]);
                }
                observer.time(player.getCurrentTime());
            }
            function watch() {
                win?.clearInterval(timer);
                if (closed || doc.hidden) return;
                sample();
                if (playing) timer = win?.setInterval(sample, 250);
            }
            function seek(time: number) {
                if (!Number.isFinite(time)) return;
                const target = Math.max(0, duration > 0 ? Math.min(duration, time) : time);
                if (!player) pendingSeek = target;
                else {
                    player.seekTo(target, true);
                    observer.time(target);
                }
            }
            function sync(label: string, muted: boolean, volume: number, rate: number) {
                frame.title = label;
                if (player) {
                    if (muted !== quiet) {
                        if (muted) player.mute();
                        else player.unMute();
                    }
                    if (gain !== volume) player.setVolume(Math.round(volume * 100));
                    if (rate !== speed && rates.includes(rate)) player.setPlaybackRate(rate);
                }
                quiet = muted;
                gain = volume;
                speed = rate;
            }
            function failure() {
                if (closed) return;
                playing = false;
                win?.clearInterval(timer);
                observer.playing(false);
                observer.failed('source');
            }
            if (integrated) doc.addEventListener('visibilitychange', watch);
            if (integrated) void api(win).then(Player => {
                if (closed) return;
                instance = new Player(frame, { events: {
                    onReady({ target }) {
                        if (closed) return;
                        player = target;
                        sample();
                        if (quiet) player.mute();
                        if (gain !== 1) player.setVolume(Math.round(gain * 100));
                        if (speed !== 1 && rates.includes(speed)) player.setPlaybackRate(speed);
                        if (pendingSeek !== undefined) seek(pendingSeek);
                        if (playRequested) player.playVideo();
                    },
                    onStateChange({ data }) {
                        if (closed) return;
                        playing = data === 1;
                        observer.playing(playing);
                        watch();
                        if (data === 0) observer.ended(null);
                    },
                    onPlaybackRateChange({ data }) {
                        if (!closed) observer.rate?.(speed = data);
                    },
                    onAutoplayBlocked() {
                        if (closed) return;
                        playRequested = playing = false;
                        win.clearInterval(timer);
                        observer.playing(false);
                        observer.failed('play');
                    },
                    onError: failure,
                } });
            }).catch(failure);
            return {
                source, seek, sync,
                async play() {
                    playRequested = true;
                    player?.playVideo();
                },
                pause() {
                    playRequested = false;
                    player?.pauseVideo();
                },
                close() {
                    if (closed) return;
                    closed = true;
                    win.clearInterval(timer);
                    doc.removeEventListener('visibilitychange', watch);
                    instance?.destroy();
                    frame.remove();
                },
            };
        },
    };
    return source;
}
