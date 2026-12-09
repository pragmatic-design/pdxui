// The safe triangle of a hover menu: the pointer leaves the open item's trigger heading for its panel,
// and on the way crosses the next item. Switching there would take the panel from under it. The
// triangle runs from where the pointer left the trigger to the panel's two top corners; a pointer
// inside it is still on its way, and the switch waits for it to stop.

export interface Point { x: number; y: number }
export interface PanelEdge { left: number; right: number; top: number }

/** Twice the signed area of (a, b, c): its sign says which side of a→b the point c is on. */
function cross(a: Point, b: Point, c: Point): number {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/**
 * Whether `point` lies in the triangle from `apex` (where the pointer left the open trigger) to the
 * top corners of the open panel. Points on an edge count as inside; a degenerate triangle, the apex
 * on the panel's top edge, holds nothing. Nor does a point no lower than the apex: the panel is below,
 * and Chromium reports the pointer leaving a trigger where it already is over the next one, so a
 * pointer moving along the bar starts its way at the apex itself.
 */
export function inSafeTriangle(apex: Point, point: Point, panel: PanelEdge): boolean {
    if (point.y <= apex.y) return false;
    const a: Point = { x: panel.left, y: panel.top };
    const b: Point = { x: panel.right, y: panel.top };
    const d1 = cross(apex, a, point);
    const d2 = cross(a, b, point);
    const d3 = cross(b, apex, point);
    if (cross(apex, a, b) === 0) return false;
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
}
