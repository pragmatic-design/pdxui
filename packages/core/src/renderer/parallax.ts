import type { Attachment } from './attach';
import type { Dispose } from '../utils/types';

/** Vertical scroll through the parent moves a decorative layer along the chosen axis. */
export interface ParallaxOptions {
    /** Total travel in CSS pixels, centred on the resting position. Negative reverses direction. */
    distance: number;
    /** Direction of movement. Defaults to vertical. */
    axis?: 'x' | 'y';
    /** Start and end fractions of the parent's passage through its scrollport, from 0 to 1. */
    start?: number;
    end?: number;
}

type ViewClock = new (options: { subject: Element; axis: 'y'; inset: string }) => AnimationTimeline;
const clocks = new WeakMap<Element, AnimationTimeline>();

// Older engines use paused animations. Share a single read of each visible frame
// across layers and finish all geometry reads before updating any playhead.
interface Scene {
    players: Set<Animation>;
    time: number;
}
const ports = new WeakMap<Element | Window, ReturnType<typeof observePort>>();

function observePort(view: Window & typeof globalThis, root: Element | null) {
    const port = root ?? view;
    const scenes = new Map<Element, Scene>();
    const visible = new Map<Element, Scene>();
    let pending = 0;
    function draw() {
        pending = 0;
        if (!visible.size) return;
        const top = root ? root.getBoundingClientRect().top + root.clientTop : 0;
        const height = root ? root.clientHeight : view.innerHeight;
        for (const [el, scene] of visible) {
            const rect = el.getBoundingClientRect();
            const span = height + rect.height;
            scene.time = span ? 1000 * Math.max(0, Math.min(1, (top + height - rect.top) / span)) : 0;
        }
        for (const scene of visible.values()) {
            for (const player of scene.players) player.currentTime = scene.time;
        }
    }
    function schedule() {
        if (!pending && visible.size) pending = view.requestAnimationFrame(draw);
    }
    const resize = new view.ResizeObserver(schedule);
    const visibility = new view.IntersectionObserver(entries => {
        for (const entry of entries) {
            const scene = scenes.get(entry.target);
            if (!scene) continue;
            if (entry.isIntersecting) visible.set(entry.target, scene);
            else visible.delete(entry.target);
        }
        schedule();
    });
    if (root) resize.observe(root);
    port.addEventListener('scroll', schedule, { passive: true });
    view.addEventListener('resize', schedule);

    return (subject: Element, player: Animation): Dispose => {
        let scene = scenes.get(subject);
        if (!scene) {
            scene = { players: new Set(), time: 0 };
            scenes.set(subject, scene);
            resize.observe(subject);
            visibility.observe(subject);
        }
        const players = scene.players;
        players.add(player);
        schedule();
        return () => {
            players.delete(player);
            if (players.size) return;
            visible.delete(subject);
            scenes.delete(subject);
            resize.unobserve(subject);
            visibility.unobserve(subject);
            if (scenes.size) return;
            if (pending) view.cancelAnimationFrame(pending);
            resize.disconnect();
            visibility.disconnect();
            port.removeEventListener('scroll', schedule);
            view.removeEventListener('resize', schedule);
            ports.delete(port);
        };
    };
}

function play(view: Window & typeof globalThis, subject: Element, layer: Element, frames: Keyframe[]): Dispose | undefined {
    const Timeline = (view as Window & { ViewTimeline?: ViewClock }).ViewTimeline;
    if (Timeline) {
        let timeline = clocks.get(subject);
        if (!timeline) {
            timeline = new Timeline({ subject, axis: 'y', inset: '0px' });
            clocks.set(subject, timeline);
        }
        const player = layer.animate(frames, { timeline, fill: 'both' });
        return () => player.cancel();
    }
    if (!view.IntersectionObserver || !view.ResizeObserver) return;
    let root = subject.parentElement;
    while (root && !/^(auto|scroll|hidden|overlay)$/.test(view.getComputedStyle(root).overflowY)) root = root.parentElement;
    const port = root ?? view;
    let join = ports.get(port);
    if (!join) {
        join = observePort(view, root);
        ports.set(port, join);
    }
    const player = layer.animate(frames, { duration: 1000, fill: 'both' });
    player.pause();
    const leave = join(subject, player);
    return () => {
        leave();
        player.cancel();
    };
}

/** Move a decorative child as its parent passes through view. Dispose to restore the original style. */
export function applyParallax(layer: Element, options: number | ParallaxOptions): Dispose {
    const { distance, axis = 'y', start = 0, end = 1 } = typeof options === 'number' ? { distance: options } : options;
    if (!Number.isFinite(distance) || !(0 <= start && start < end && end <= 1)) {
        throw new RangeError('Parallax needs a finite distance and 0 <= start < end <= 1');
    }
    if (!distance || typeof layer.animate !== 'function') return () => {};
    // Template clones still belong to an inert document while attach() runs.
    // Read the window only after insertion, including for a component in an iframe.
    if (!layer.isConnected) {
        let cancelled = false;
        let release: Dispose | undefined;
        let observer: MutationObserver | undefined;
        function connect() {
            if (cancelled || !layer.isConnected) return;
            observer?.disconnect();
            observer = undefined;
            release = applyParallax(layer, options);
        }
        queueMicrotask(() => {
            if (cancelled) return;
            if (layer.isConnected) return connect();
            // Only deferred layers need observation. A template's inert document
            // has no window, so wait in the live document that will adopt it.
            const doc = layer.ownerDocument.defaultView ? layer.ownerDocument : globalThis.document;
            if (!doc?.defaultView?.MutationObserver) return;
            observer = new doc.defaultView.MutationObserver(connect);
            observer.observe(doc, { childList: true, subtree: true });
        });
        return () => { cancelled = true; observer?.disconnect(); release?.(); };
    }
    const view = layer.ownerDocument.defaultView;
    if (!view) return () => {};
    const position = (px: number) => axis === 'x' ? px + 'px 0' : '0 ' + px + 'px';
    const from = position(-distance / 2), to = position(distance / 2);
    const frames: Keyframe[] = [{ translate: from, offset: 0 }];
    if (start) frames.push({ translate: from, offset: start });
    if (end < 1) frames.push({ translate: to, offset: end });
    frames.push({ translate: to, offset: 1 });
    const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    let stop: Dispose | undefined;
    let disposed = false;
    const sync = () => {
        stop?.();
        stop = undefined;
        if (!disposed && !media?.matches && layer.parentElement) {
            stop = play(view, layer.parentElement, layer, frames);
        }
    };
    sync();
    media?.addEventListener('change', sync);
    return () => {
        if (disposed) return;
        disposed = true;
        media?.removeEventListener('change', sync);
        stop?.();
        stop = undefined;
    };
}

/** Attach to each decorative child. A false or null binding disables its motion. */
export const parallax: Attachment<number | ParallaxOptions | false | null | undefined> = (el, read) => {
    const options = read();
    if (options != null && options !== false) return applyParallax(el, options);
};
