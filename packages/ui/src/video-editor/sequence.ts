import { batch, createHistory, signal } from '@pdxui/core';
import { validClip, type VideoClip } from '../video-player/playback';

export type VideoEffect = 'original' | 'mono' | 'warm';
export type Segment = VideoClip & { effect: VideoEffect };
export const videoFilters: Record<VideoEffect, string> = { original: 'none', mono: 'grayscale(1)', warm: 'sepia(0.55)' };

/** A single source with a reversible list of cuts. Stores no decoded pixels. */
export function createVideoSequence(duration: number, initial: readonly Segment[]) {
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('video.duration');
    function checked(item: Segment): Segment {
        if (!validClip(item.start, item.end, duration) || !Object.hasOwn(videoFilters, item.effect)) {
            throw new RangeError('video.segment');
        }
        return { start: item.start, end: item.end, effect: item.effect };
    }
    const clips = signal<readonly Segment[]>(initial.map(checked));
    const selected = signal(initial.length ? 0 : -1);
    const history = createHistory({ limit: 50 });
    const copied = signal<Segment | null>(null);
    function select(i: number) {
        if (Number.isInteger(i) && clips.peek()[i]) selected.set(i);
    }
    function apply(list: readonly Segment[], index: number) {
        batch(() => {
            clips.set(list);
            selected.set(Math.min(index, list.length - 1));
        });
    }
    function change(next: Segment[], index: number) {
        const previous = clips.peek(), old = selected.peek();
        apply(next, index);
        history.push({ undo: () => apply(previous, old), redo: () => apply(next, index) });
        return true;
    }
    /** Append a selection without changing the clipboard. */
    function append(item: Segment) {
        const list = clips.peek();
        return change([...list, checked(item)], list.length);
    }
    function replace(item: Segment) {
        const next = [...clips.peek()], i = selected.peek();
        if (!next[i]) return false;
        next[i] = checked(item);
        return change(next, i);
    }
    function split(time: number) {
        const next = [...clips.peek()], i = selected.peek(), item = next[i];
        if (!item || !(time > item.start && time < item.end)) return false;
        next.splice(i, 1, { ...item, end: time }, { ...item, start: time });
        return change(next, i + 1);
    }
    function copy() {
        const item = clips.peek()[selected.peek()];
        if (!item) return false;
        copied.set(item);
        return true;
    }
    function cut() {
        if (!copy()) return false;
        const next = [...clips.peek()], i = selected.peek();
        next.splice(i, 1);
        return change(next, i);
    }
    function paste() {
        const item = copied.peek();
        if (!item) return false;
        const next = [...clips.peek()], i = selected.peek() + 1;
        next.splice(i, 0, { ...item });
        return change(next, i);
    }
    function move(to: number) {
        const next = [...clips.peek()], i = selected.peek();
        if (!Number.isInteger(to) || !next[to] || i === to) return false;
        next.splice(to, 0, ...next.splice(i, 1));
        return change(next, to);
    }
    /** Check encoder capabilities before starting a potentially expensive job. */
    function exportPlan(effects: readonly VideoEffect[] = ['original']) {
        const plan = clips.peek();
        if (!plan.length || plan.some(clip => !effects.includes(clip.effect))) throw new RangeError('video.unsupported');
        return plan.map(checked);
    }
    return { clips, selected, copied, history, select, append, replace, split, copy, cut, paste, move, exportPlan };
}
