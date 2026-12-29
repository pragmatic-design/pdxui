import type { Point } from '../drawing/geometry';

export type MapView = Point & { zoom: number };
export type MapSize = { width: number; height: number };
type Tile = { z: number; x: number; y: number; left: number; top: number; size: number };
type Group = Point & { id: string; count: number };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const wrap = (n: number) => n - Math.floor(n);
const pixels = (zoom: number) => 256 * 2 ** zoom;

/** One world in [0, 1] with its origin at the north-west corner. */
export function project({ lat, lng }: { lat: number; lng: number }): Point {
    return { x: (lng + 180) / 360, y: clamp((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2) };
}

/** Remove the largest unoccupied arc, so a route crossing 180° stays local. */
export function fitMap(points: readonly Point[], size: MapSize, maxZoom: number): MapView {
    if (!points.length) return { x: 0.5, y: 0.5, zoom: 0 };
    const xs = points.map(p => p.x).sort((a, b) => a - b);
    let top = 1, bottom = 0, left = xs[0], right = xs[xs.length - 1];
    let gap = 1 + left - right;
    for (let i = 0; i < points.length; i++) {
        top = Math.min(top, points[i].y);
        bottom = Math.max(bottom, points[i].y);
        if (i && xs[i] - xs[i - 1] > gap) {
            gap = xs[i] - xs[i - 1];
            left = xs[i];
            right = xs[i - 1] + 1;
        }
    }
    const scale = Math.min(Math.max(1, size.width - 80) / (right - left), Math.max(1, size.height - 80) / (bottom - top));
    const fit = Number.isFinite(scale) ? Math.floor(Math.log2(scale / 256)) : 15;
    return { x: wrap((left + right) / 2), y: (top + bottom) / 2, zoom: Math.min(maxZoom, Math.max(0, fit)) };
}

export function screenPoint(point: Point, view: MapView, size: MapSize) {
    const scale = pixels(view.zoom);
    const dx = point.x - view.x;
    return { x: size.width / 2 + (dx - Math.round(dx)) * scale, y: size.height / 2 + (point.y - view.y) * scale };
}

export function panBy(view: MapView, dx: number, dy: number): MapView {
    const scale = pixels(view.zoom);
    return { x: wrap(view.x - dx / scale), y: clamp(view.y - dy / scale), zoom: view.zoom };
}

export function zoomAt(view: MapView, size: MapSize, factor: number, anchor: Point, maxZoom: number): MapView {
    if (!(factor > 0) || !Number.isFinite(factor)) return view;
    const zoom = Math.max(0, Math.min(maxZoom, view.zoom + Math.log2(factor)));
    const shift = 1 / pixels(view.zoom) - 1 / pixels(zoom);
    return {
        x: wrap(view.x + (anchor.x - size.width / 2) * shift),
        y: clamp(view.y + (anchor.y - size.height / 2) * shift), zoom,
    };
}

/** Just the intersecting XYZ tiles. Never wrap rows or ask for a neighbouring screen. */
export function mapTiles(view: MapView, { width, height }: MapSize): Tile[] {
    const result: Tile[] = [];
    if (!(width > 0 && height > 0)) return result;
    const z = Math.round(view.zoom), n = 2 ** z;
    const size = pixels(view.zoom) / n;
    const left = width / 2 - view.x * n * size;
    const top = height / 2 - view.y * n * size;
    const first = Math.floor(-left / size);
    for (let y = Math.max(0, Math.floor(-top / size)); y < n && top + y * size < height; y++) {
        for (let x = first; left + x * size < width; x++) {
            result.push({ x: (x % n + n) % n, y, z, left: left + x * size, top: top + y * size, size });
        }
    }
    return result;
}

/** One interactive target per occupied cell, favouring the selected location. */
export function pinGroups(points: readonly (Point & { id: string })[], view: MapView, size: MapSize, selected: string) {
    const groups = new Map<number, Group>();
    const scale = pixels(view.zoom), columns = Math.ceil(size.width / 48) + 1;
    // Anchor the selection first so it never displaces a cluster into an adjacent target.
    const active = selected ? points.findIndex(p => p.id === selected) : -1;
    for (let i = active < 0 ? 0 : -1; i < points.length; i++) {
        if (i === active) continue;
        const p = points[i < 0 ? active : i];
        const dx = p.x - view.x;
        const x = size.width / 2 + (dx - Math.round(dx)) * scale;
        const y = size.height / 2 + (p.y - view.y) * scale;
        if (x < 0 || x >= size.width || y < 0 || y >= size.height) continue;
        const key = Math.floor(y / 48) * columns + Math.floor(x / 48);
        let group = groups.get(key);
        // Two pins on either side of a cell edge can still overlap. Check at most eight neighbours.
        for (let row = -1; !group && row <= 1; row++) {
            for (let col = -1; col <= 1; col++) {
                const near = groups.get(key + row * columns + col);
                if (near && Math.abs(near.x - x) < 48 && Math.abs(near.y - y) < 48) {
                    group = near;
                    break;
                }
            }
        }
        if (group) group.count++;
        else groups.set(key, { id: p.id, x, y, count: 1 });
    }
    return [...groups.values()];
}
