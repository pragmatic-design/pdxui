import { describe, expect, it } from 'vitest';
import { createVideoSequence, type Segment } from '../../src/video-editor/sequence';

describe('non-destructive video edits', () => {
    it('does not alter the imported or exported plan and preserves the selected cut on undo', () => {
        const original: Segment = { start: 0, end: 8, effect: 'mono' };
        const edit = createVideoSequence(8, [original]);
        original.end = 6;
        expect(edit.split(0)).toBe(false);
        expect(edit.split(8)).toBe(false);
        expect(edit.split(3)).toBe(true);
        expect(edit.selected()).toBe(1);
        expect(edit.move(0)).toBe(true);
        expect(edit.selected()).toBe(0);
        const plan = edit.exportPlan(['mono']);
        expect(plan.map(s => [s.start, s.end])).toEqual([[3, 8], [0, 3]]);
        plan[0].effect = 'original';
        expect(() => edit.exportPlan()).toThrow('video.unsupported');
        edit.history.undo();
        expect(edit.selected()).toBe(1);
        expect(edit.clips()[1]).toEqual({ start: 3, end: 8, effect: 'mono' });
        edit.history.redo();
        expect(edit.clips()[0].start).toBe(3);
    });

    it('appends a validated source cut without replacing the clipboard and undoes back to the original selection', () => {
        const edit = createVideoSequence(12, [{ start: 0, end: 3, effect: 'original' }]);
        edit.copy();
        expect(() => edit.append({ start: 1, end: 13, effect: 'mono' })).toThrow('video.segment');
        edit.append({ start: 6, end: 8, effect: 'warm' });
        expect(edit.selected()).toBe(1);
        expect(edit.copied()?.start).toBe(0);
        edit.history.undo();
        expect(edit.selected()).toBe(0);
        expect(edit.clips()).toHaveLength(1);
    });

    it('allows pasting back the last segment and rejects out-of-range replacements atomically', () => {
        const segment: Segment = { start: 1, end: 3, effect: 'original' };
        const edit = createVideoSequence(4, [segment]);
        expect(edit.paste()).toBe(false);
        expect(edit.cut()).toBe(true);
        expect(edit.selected()).toBe(-1);
        expect(() => edit.exportPlan()).toThrow('video.unsupported');
        expect(edit.paste()).toBe(true);
        expect(() => edit.replace({ ...segment, end: 5 })).toThrow('video.segment');
        expect(edit.exportPlan()).toEqual([segment]);
        edit.history.undo();
        expect(edit.clips()).toEqual([]);
    });
});
