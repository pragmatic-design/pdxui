// pdx-chart's gauge fits its arc to the room it has (#1528).
//
// The arc's radius was 42% of the area's smaller side, whatever else had to fit: the track's width,
// and the min and max labels under the arc's open ends. On the showcase's 192 × 200 gauge it came to
// about a third of the canvas, and the value's label, drawn at the centre, met the title. The radius
// now comes from what must fit: the arc and its track above the centre, the ends and their labels
// below it, the track's width on each side; the label sits in the arc's hollow, under the value, and
// is left out where the hollow is too small for both.
import { describe, it, expect } from 'vitest';
import { gaugeLayout } from '../../src/chart/series/gauge';

const FONT = 12;

describe('the gauge\'s layout', () => {
    it.each([
        [192, 200],
        [400, 240],
        [120, 120],
        [300, 160],
    ])('in a %i × %i area the radius is at least 35% of the smaller side', (w, h) => {
        const g = gaugeLayout({ x: 0, y: 0, width: w, height: h }, FONT);
        expect(g.radius).toBeGreaterThanOrEqual(0.35 * Math.min(w, h));
    });

    it.each([
        [192, 200],
        [400, 240],
        [120, 120],
        [300, 160],
    ])('in a %i × %i area the arc, its track and its end labels stay inside the area', (w, h) => {
        const area = { x: 10, y: 30, width: w, height: h };
        const g = gaugeLayout(area, FONT);
        expect(g.top, 'the arc starts below the area\'s top, where the title is not').toBeGreaterThanOrEqual(area.y);
        expect(g.bottom).toBeLessThanOrEqual(area.y + area.height + 0.5);
        expect(g.left).toBeGreaterThanOrEqual(area.x - 0.5);
        expect(g.right).toBeLessThanOrEqual(area.x + area.width + 0.5);
    });

    it('the label sits in the hollow, under the value, clear of the track', () => {
        const g = gaugeLayout({ x: 0, y: 0, width: 192, height: 200 }, FONT);
        expect(g.labelY).not.toBeNull();
        const inner = g.radius - g.trackWidth / 2;
        expect(g.labelY! - g.cy + FONT / 2).toBeLessThan(inner);
        expect(g.labelY!).toBeGreaterThan(g.valueY + g.valueFont / 2);
    });

    it('below a minimum radius the label is left out and only the value is drawn', () => {
        const g = gaugeLayout({ x: 0, y: 0, width: 60, height: 60 }, FONT);
        expect(g.labelY).toBeNull();
    });
});
