import type { Attachment } from './attach';
import type { AnimationConfig } from './keyframes';

export { applyParallax, parallax } from './parallax';
export type { ParallaxOptions } from './parallax';

/** Feedback on existing content. Use a keyframes() definition for a custom effect. */
export type Motion = 'rise' | 'pulse' | 'shake' | AnimationConfig;

const frames: Record<string, Keyframe[]> = {
    rise: [{ translate: '0 .75rem', opacity: .2 }, { translate: '0 0', opacity: 1 }],
    pulse: [{ scale: '1' }, { scale: '1.08' }, { scale: '1' }],
    shake: [{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '3px' }, { translate: '0' }],
};

/**
 * Play a transient effect. The content already holds its final state. A reduced
 * motion preference skips playback or cancels an active animation, even if paused.
 * Returns a native playback handle or null when no animation was started.
 */
export function animateContent(el: Element, value: Motion): Animation | null {
    if (typeof el.animate !== 'function') return null;
    const media = el.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (media?.matches) return null;
    const animation = typeof value === 'string'
        ? el.animate(frames[value], { duration: 300, easing: 'ease-out', fill: 'none' })
        : el.animate(value.keyframes, { ...value.options, fill: 'none' });
    if (media) {
        const cancel = () => { if (media.matches) animation.cancel(); };
        const release = () => {
            media.removeEventListener('change', cancel);
            animation.removeEventListener('cancel', release);
            animation.removeEventListener('finish', release);
        };
        media.addEventListener('change', cancel);
        animation.addEventListener('finish', release);
        animation.addEventListener('cancel', release);
    }
    return animation;
}

/** Attach to any element with attach:motion. A new value or unmount interrupts playback. */
export const motion: Attachment<Motion | false | null | undefined> = (el, read) => {
    const value = read();
    const animation = value && animateContent(el, value);
    if (animation) return () => animation.cancel();
};

/** A clip in milliseconds. By default it follows the previous clip. */
export interface MotionClip {
    target: Element;
    frames: Keyframe[];
    duration: number;
    /** Absolute starting point. Use zero for parallel playback. */
    at?: number;
    /** Signed offset from the chosen starting point. Negative offsets overlap clips. */
    delay?: number;
    easing?: string;
    /** Number of passes, including a possible fractional last pass. Must be finite. */
    iterations?: number;
    direction?: PlaybackDirection;
}

export interface MotionSequence {
    readonly duration: number;
    /** Read on demand, in milliseconds. Null after release. */
    readonly currentTime: number | null;
    readonly finished: Promise<'finished' | 'cancelled' | 'reduced'>;
    play(): void;
    pause(): void;
    reverse(): void;
    seek(milliseconds: number): void;
    cancel(): void;
}

/**
 * Synchronise a group of native animations without a frame loop. The caller owns
 * the final DOM state and cancels the group on replacement or unmount. Returns
 * null for an empty sequence, unsupported animation or reduced motion.
 */
export function animateSequence(clips: readonly MotionClip[], options?: { reverse?: boolean }): MotionSequence | null {
    if (!clips.length || clips.some(clip => typeof clip.target.animate !== 'function')) return null;
    const media = clips[0].target.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (media?.matches) return null;
    let end = 0;
    let duration = 0;
    const timings = clips.map(clip => {
        const start = (clip.at ?? end) + (clip.delay ?? 0);
        const iterations = clip.iterations ?? 1;
        end = start + clip.duration * iterations;
        if (start < 0 || clip.duration < 0 || iterations < 0 || !Number.isFinite(end)) throw new RangeError('Invalid motion timing');
        duration = Math.max(duration, end);
        return { delay: start, end, iterations };
    });
    if (!duration) return null;

    type Result = 'finished' | 'cancelled' | 'reduced';
    let resolve!: (value: Result) => void;
    const finished = new Promise<Result>(done => { resolve = done; });
    const players: Animation[] = [];
    const ended = new Set<EventTarget>();
    function release(result: Result): void {
        media?.removeEventListener('change', reduce);
        for (const player of players) {
            player.removeEventListener('cancel', cancel);
            player.removeEventListener('finish', finish);
            player.cancel();
        }
        players.length = 0;
        ended.clear();
        resolve(result);
    }
    function cancel(): void { release('cancelled'); }
    function reduce(): void { if (media?.matches) release('reduced'); }
    function finish(event: Event): void {
        if (event.currentTarget) ended.add(event.currentTarget);
        if (ended.size === players.length) release('finished');
    }
    try {
        for (const [i, clip] of clips.entries()) {
            // Give each player the same end time, including those finishing early.
            const { delay, end, iterations } = timings[i];
            const player = clip.target.animate(clip.frames, {
                delay, duration: clip.duration, endDelay: duration - end, iterations, direction: clip.direction,
                easing: clip.easing ?? 'ease-out', fill: 'both',
            });
            players.push(player);
            if (options?.reverse) {
                player.currentTime = duration;
                player.playbackRate = -1;
            }
            player.addEventListener('cancel', cancel);
            player.addEventListener('finish', finish);
        }
        media?.addEventListener('change', reduce);
    } catch (error) {
        cancel();
        throw error;
    }
    return {
        duration, finished, cancel,
        get currentTime() {
            const time = players[0]?.currentTime;
            return typeof time === 'number' ? time : null;
        },
        play() { for (const player of players) player.play(); },
        pause() { for (const player of players) player.pause(); },
        reverse() {
            ended.clear();
            for (const player of players) player.reverse();
        },
        seek(milliseconds) {
            if (!Number.isFinite(milliseconds)) throw new RangeError('Invalid motion position');
            ended.clear();
            const time = Math.max(0, Math.min(milliseconds, duration));
            for (const player of players) player.currentTime = time;
        },
    };
}
