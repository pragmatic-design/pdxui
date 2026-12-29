import { describe, expect, it } from 'vitest';
import { createHierarchy } from '@pdxui/core';
import { layoutHierarchy } from '../../src/shared/hierarchy-layout';

type Person = { id: string; manager?: string };
function staff(people: Person[]) {
    return createHierarchy(people, { id: r => r.id, label: r => r.id, parent: r => r.manager });
}

const people = staff([
    { id: 'ops', manager: 'ceo' }, { id: 'ceo' }, { id: 'cto' },
    { id: 'sales', manager: 'ceo' }, { id: 'emea', manager: 'sales' },
    { id: 'apac', manager: 'sales' }, { id: 'support', manager: 'cto' },
]);
const size = { width: 120, height: 60, gap: 20, levelGap: 40 };

describe('hierarchy layout', () => {
    it('centres each manager above direct reports and separates independent trees', () => {
        const chart = layoutHierarchy(people, size);
        const box = (id: string) => chart.get(id)!;
        expect(chart.width).toBe(540);
        expect(chart.height).toBe(260);
        expect(box('sales').x).toBe((box('emea').x + box('apac').x) / 2);
        expect(box('ceo').x).toBe((box('ops').x + box('sales').x) / 2);
        expect(box('cto').x).toBeGreaterThanOrEqual(box('apac').x + 140);
        expect(box('support')).toMatchObject({ y: 100, depth: 1, parent: 'cto' });
        expect(chart.window(0, 0, chart.width, chart.height).edges).toHaveLength(5);
    });

    it.each(['vertical', 'horizontal'] as const)('mirrors %s connectors and keeps visible crossings', direction => {
        const layout = (rtl: boolean) => layoutHierarchy(people, { ...size, direction, rtl });
        const ltr = layout(false), rtl = layout(true);
        for (const id of ['ceo', 'emea', 'sales', 'support']) {
            const box = ltr.get(id)!;
            expect(rtl.get(id)).toMatchObject({ x: ltr.width - box.x - size.width, y: box.y });
            const view = rtl.window(ltr.width - box.x - 65, box.y + 25, 10, 10);
            expect(view.nodes.map(n => n.node.id)).toEqual([id]);
        }
        const { x, y } = ltr.get('ceo')!;
        const crossing = direction === 'vertical' ? ltr.window(x + 59, y + 66, 2, 4) : ltr.window(x + 126, y + 29, 4, 2);
        expect(crossing.nodes).toEqual([]);
        expect(crossing.branches.map(edge => edge.id)).toEqual(['ceo']);
        expect(crossing.edges).toEqual([]);
        const all = ltr.window(0, 0, ltr.width, ltr.height);
        expect(all.edges.map(e => e.id).sort()).toEqual(['apac', 'emea', 'ops', 'sales', 'support']);
        expect(rtl.window(0, 0, rtl.width, rtl.height).edges).toHaveLength(5);
    });

    it('excludes folded descendants from geometry without mutating directory or selection paths', () => {
        const chart = layoutHierarchy(people, { ...size, collapsed: ['sales'] });
        expect(chart.get('apac')).toBeUndefined();
        expect(chart.width).toBe(400);
        expect(chart.height).toBe(160);
        expect(chart.window(0, 0, chart.width, chart.height).edges).toHaveLength(3);
        expect(people.path('apac').map(n => n.id)).toEqual(['ceo', 'sales', 'apac']);
        expect(layoutHierarchy(people, size).get('apac')?.depth).toBe(2);
    });

    it('handles deep and wide structures with a bounded visible slice', () => {
        const count = 10000;
        const build = (chain: boolean) => layoutHierarchy(staff(Array.from({ length: count }, (_, i) =>
            ({ id: String(i), manager: i ? String(chain ? i - 1 : 0) : undefined }))), size);
        const deep = build(true);
        expect(deep.height).toBe(999960);
        const wide = build(false);
        for (const chart of [wide, deep]) {
            const view = chart.window(chart.width - 360, chart.height - 160, 360, 160);
            expect(view.nodes.map(n => n.node.id)).toContain('9999');
            expect(view.nodes.length).toBeLessThan(6);
            expect(view.edges.length).toBeLessThan(6);
            expect(view.branches.length).toBeLessThan(6);
        }
    });

    it('keeps a depth-first outline with sibling position and excludes closed descendants', () => {
        const scene = layoutHierarchy(people, { ...size, collapsed: ['sales'] });
        expect(scene.outline.map(c => c.node.id)).toEqual(['ceo', 'ops', 'sales', 'cto', 'support']);
        expect(scene.get('sales')).toMatchObject({ index: 2, position: 2, siblings: 2 });
        expect(scene.get('support')).toMatchObject({ index: 4, position: 1, siblings: 1 });
    });

    it('accepts empty input and refuses invalid dimensions', () => {
        const empty = layoutHierarchy(staff([]), size);
        expect(empty).toMatchObject({ width: 0, height: 0 });
        expect(empty.window(0, 0, 100, 100)).toEqual({ nodes: [], edges: [], branches: [] });
        for (const invalid of [{ width: 0 }, { height: Infinity }, { gap: -1 }, { levelGap: NaN }]) {
            expect(() => layoutHierarchy(people, { ...size, ...invalid })).toThrow(RangeError);
        }
    });
});
