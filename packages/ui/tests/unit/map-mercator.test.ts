import { describe, expect, it } from 'vitest';
import { places } from '../../src/map/places';
import { fitMap, mapTiles, pinGroups, project, screenPoint, zoomAt } from '../../src/map/mercator';

const paris = { id: 'fr', label: 'Paris', lat: 48.8566, lng: 2.3522 };
const origin = { id: 'zero', label: 'Origin', lat: 0, lng: 0 };
const centre = { x: 0.5, y: 0.5, zoom: 2 };
const size = { width: 512, height: 512 };

describe('map data and Web Mercator camera', () => {
    it('keeps the first unique id, preserves list-only addresses and does not coerce missing coordinates to zero', () => {
        const rows = places([origin, { ...paris, id: 'zero' }, { ...paris, id: '' }, paris,
            { id: 'pending', label: 'By appointment' }, { ...paris, id: 'nan', lat: NaN },
            { ...paris, id: 'out', lng: 181 }, { ...paris, id: 'pole', lat: -91 }]);
        expect(rows.map(p => p.item.id)).toEqual(['zero', 'fr', 'pending', 'nan', 'out', 'pole']);
        expect(rows.filter(p => p.located).map(p => p.item)).toEqual([origin, paris]);
        expect(rows[1].item).toBe(paris);
    });

    it('projects the equator and the poles without infinities and puts Paris in its XYZ tile', () => {
        expect(project(origin)).toMatchObject({ x: 0.5, y: 0.5 });
        expect(project({ ...origin, lat: -90 }).y).toBeCloseTo(1);
        expect(project({ ...origin, lat: 90 }).y).toBeCloseTo(0);
        const point = project(paris);
        expect(Math.floor(point.x * 1024)).toBe(518);
        expect(Math.floor(point.y * 1024)).toBe(352);
    });

    it('frames both sides of the date line together in portrait and landscape', () => {
        const pins = [179.95, -179.9, -179.95].map(lng => project({ ...origin, lng }));
        for (const box of [size, { width: 180, height: 380 }, { width: 1024, height: 166 }]) {
            const view = fitMap(pins, box, 19);
            expect(view.zoom).toBeGreaterThan(7);
            for (const marker of pins) {
                const { x, y } = screenPoint(marker, view, box);
                expect(x).toBeGreaterThanOrEqual(24);
                expect(x).toBeLessThanOrEqual(box.width - 24);
                expect(y).toBeCloseTo(box.height / 2);
            }
        }
    });

    it('bounds a single marker, duplicate coordinates, an empty extent and tiny panels', () => {
        const point = project(paris);
        expect(fitMap([point], size, 12)).toEqual({ ...point, zoom: 12 });
        expect(fitMap([point, point], size, 19).zoom).toBe(15);
        expect(fitMap([], size, 19)).toEqual({ ...centre, zoom: 0 });
        const world = fitMap([point, project(origin)], { width: 1, height: 1 }, 19);
        expect(world.zoom).toBe(0);
        expect(Number.isFinite(world.x + world.y)).toBe(true);
    });

    it('anchors fractional zoom at the cursor and respects the provider ceiling', () => {
        const at = { x: 145, y: 75 };
        const target = { x: centre.x + (at.x - 256) / 1024, y: centre.y + (at.y - 256) / 1024 };
        const view = zoomAt(centre, size, 1.25, at, 19);
        expect(view.zoom).toBeCloseTo(2 + Math.log2(1.25));
        expect(screenPoint(target, view, size).x).toBeCloseTo(at.x);
        expect(screenPoint(target, view, size).y).toBeCloseTo(at.y);
        expect(zoomAt(view, size, 50, at, 5).zoom).toBe(5);
        expect(zoomAt(view, size, 0, at, 5)).toEqual(view);
    });

    it('requests only visible tiles, wraps x at the date line and never wraps y across a pole', () => {
        const visible = mapTiles(centre, size);
        expect(visible.map(t => [t.z, t.x, t.y])).toEqual([[2,1,1],[2,2,1],[2,1,2],[2,2,2]]);
        expect(visible.map(t => [t.left, t.top])).toEqual([[0,0],[256,0],[0,256],[256,256]]);
        const edge = mapTiles({ ...centre, x: 1, y: 0 }, size);
        expect(edge.map(t => [t.x, t.y])).toEqual([[3,0],[0,0]]);
        expect(mapTiles(centre, { width: 0, height: 200 })).toHaveLength(0);
    });

    it('keeps touch targets distinct across cell boundaries and keeps the selected pin in front', () => {
        const points = [191, 239, 241, 290].map(x => ({
            id: String(x), x: centre.x + (x - 256) / 1024, y: centre.y,
        }));
        const visible = pinGroups(points, centre, size, '241');
        expect(visible.some(pin => pin.id === '241')).toBe(true);
        expect(visible.reduce((sum, pin) => sum + pin.count, 0)).toBe(points.length);
        for (const a of visible) for (const b of visible) {
            if (a !== b) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(44);
        }
    });

    it('bounds a dense neighbourhood, keeps the selected pin identifiable and omits offscreen points', () => {
        const points = Array.from({ length: 10000 }, (_, i) => ({ ...project(origin), id: String(i) }));
        points.push({ ...project({ ...origin, lng: 172 }), id: 'far' });
        const buckets = pinGroups(points, centre, size, '481');
        expect(buckets).toHaveLength(1);
        expect(buckets[0]).toMatchObject({ id: '481', count: 10000, x: 256, y: 256 });
        expect(pinGroups(points, centre, size, '')[0].id).toBe('0');
    });
});
