import type { Rect } from '../drawing/geometry';

// A live resize substitutes a temporary shape. Keep optional overlays anchored
// to the same box without making either tool import the other one.
export const previewBounds = new WeakMap<SVGGElement, (box: Rect) => void>();
