import { onDispose } from '../reactivity/signal';

/** One optional sound owned by a component or application scope. */
export interface AudioCue {
    /** Opt in, or stop playback and release the media on opt-out. */
    setEnabled(enabled: boolean): void;
    /** Restart the cue. Resolves to true when playback starts, false if unavailable, blocked or superseded. */
    play(): Promise<boolean>;
    /** Interrupt the cue without revoking consent. */
    stop(): void;
    /** Stop and release permanently. Automatic inside a component scope. */
    dispose(): void;
}

/**
 * Create a silent-by-default cue from an app URL or a local file. No media is
 * requested until the first enabled play. Call play directly in the gesture
 * handler where possible and always keep a visible alternative.
 */
export function createAudioCue(source: string | Blob): AudioCue {
    let enabled = false;
    let disposed = false;
    let generation = 0;
    let player: HTMLAudioElement | undefined;
    let url: string | undefined;

    function stop(): void {
        generation++;
        player?.pause();
    }

    function release(): void {
        stop();
        if (player) {
            player.removeAttribute('src');
            player.load();
            player = undefined;
        }
        if (url) {
            URL.revokeObjectURL(url);
            url = undefined;
        }
    }

    function dispose(): void {
        disposed = true;
        release();
    }

    onDispose(dispose);
    return {
        setEnabled(value) {
            enabled = value;
            if (!enabled) release();
        },
        async play() {
            if (!enabled || disposed || !source || typeof Audio === 'undefined') return false;
            const turn = ++generation;
            try {
                if (!player) {
                    const src = typeof source === 'string' ? source : (url = URL.createObjectURL(source));
                    player = new Audio(src);
                }
                player.currentTime = 0;
                await player.play();
                return turn === generation;
            } catch {
                // Refused autoplay or unsupported media must leave the visual notification intact.
                if (turn === generation) release();
                return false;
            }
        },
        stop,
        dispose,
    };
}
