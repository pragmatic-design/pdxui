// An annotation of pdx-image-editor (#1858) as an item of core's createTransformable, and back: its box on
// the stage from its place in the edit frame, and its place in the edit frame from a box the pointer or a
// key gave it. Pure arithmetic over a frame-to-stage transform (zoom, pan and `editTransform`).
//
// - a shape, a text, an image: its rect, turned by its rotation, is the box;
// - a line, an arrow: the box is the segment — as long as it, HIT_HEIGHT tall, turned to its angle — so
//   moving moves both ends, the east and west handles change its length, a turn turns it. What the
//   box's height became is dropped: the next box has HIT_HEIGHT again;
// - a pen: the box is its points' bounding box; a move, resize or turn of it carries the points.

import type { TransformRect } from '@pdxui/core';
import type { ImageAnnotation } from './image-editor-edits';
import { applyTransform, invertTransform, type Transform } from './image-editor-geometry';

/** A line's hit area across, in stage pixels. */
export const HIT_HEIGHT = 16;

/** Hundredths: what a round trip through the stage keeps. */
const round = (v: number): number => Math.round(v * 100) / 100;
const normal = (deg: number): number => round(((deg % 360) + 360) % 360);
const linear = (t: Transform, x: number, y: number): [number, number] => [t[0] * x + t[2] * y, t[1] * x + t[3] * y];

export interface Turned { x: number; y: number; width: number; height: number; rotation: number }

/** A turned rect mapped through `t`: its centre moved, its sides scaled along their own axes. */
function mapTurned(r: Turned, t: Transform): Turned {
    const [cx, cy] = applyTransform(t, r.x + r.width / 2, r.y + r.height / 2);
    const rad = (r.rotation * Math.PI) / 180;
    const u = linear(t, Math.cos(rad), Math.sin(rad));
    const v = linear(t, -Math.sin(rad), Math.cos(rad));
    const width = r.width * Math.hypot(u[0], u[1]);
    const height = r.height * Math.hypot(v[0], v[1]);
    return { x: cx - width / 2, y: cy - height / 2, width, height, rotation: normal((Math.atan2(u[1], u[0]) * 180) / Math.PI) };
}

function pointsBox(pts: readonly number[]): TransformRect {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
        minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i]);
        minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1]);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, rotation: 0 };
}

function mapPoints(pts: readonly number[], t: Transform): number[] {
    const out: number[] = [];
    for (let i = 0; i < pts.length; i += 2) out.push(...applyTransform(t, pts[i], pts[i + 1]));
    return out;
}

/** The annotation's box on the stage, `toStage` taking the edit frame there. */
export function annotationBox(a: ImageAnnotation, toStage: Transform): TransformRect {
    switch (a.kind) {
        case 'line':
        case 'arrow': {
            const [x1, y1] = applyTransform(toStage, a.x1, a.y1);
            const [x2, y2] = applyTransform(toStage, a.x2, a.y2);
            const length = Math.hypot(x2 - x1, y2 - y1);
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            return { x: mx - length / 2, y: my - HIT_HEIGHT / 2, width: length, height: HIT_HEIGHT, rotation: normal((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI) };
        }
        case 'pen':
            return pointsBox(mapPoints(a.points, toStage));
        default:
            return mapTurned(a, toStage);
    }
}

/** A point of the box `from`, as a share of its sides, placed in the box `to`, turned. */
function carried(px: number, py: number, from: TransformRect, to: TransformRect): [number, number] {
    const u = from.width ? (px - from.x) / from.width - 0.5 : 0;
    const v = from.height ? (py - from.y) / from.height - 0.5 : 0;
    const lx = u * to.width, ly = v * to.height;
    const rad = ((to.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    return [to.x + to.width / 2 + lx * cos - ly * sin, to.y + to.height / 2 + lx * sin + ly * cos];
}

/** A box of the stage in the edit frame: its rect there, and its rotation. */
export function boxInFrame(box: TransformRect, toStage: Transform): Turned {
    const r = mapTurned({ ...box, rotation: box.rotation ?? 0 }, invertTransform(toStage));
    return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height), rotation: r.rotation };
}

/** The annotation `a` once its box on the stage became `box`. */
export function annotationFromBox(a: ImageAnnotation, box: TransformRect, toStage: Transform): ImageAnnotation {
    const back = invertTransform(toStage);
    switch (a.kind) {
        case 'line':
        case 'arrow': {
            const rad = ((box.rotation ?? 0) * Math.PI) / 180;
            let cx = box.x + box.width / 2, cy = box.y + box.height / 2;
            if (box.height !== HIT_HEIGHT) {
                // A north or south handle changed only the hit area, which moved its centre across the
                // segment: what moved across is taken back, so the line stays where it was.
                const was = annotationBox(a, toStage);
                const nx = -Math.sin(rad), ny = Math.cos(rad);
                const across = (cx - was.x - was.width / 2) * nx + (cy - was.y - was.height / 2) * ny;
                cx -= across * nx;
                cy -= across * ny;
            }
            const dx = (Math.cos(rad) * box.width) / 2, dy = (Math.sin(rad) * box.width) / 2;
            const [x1, y1] = applyTransform(back, cx - dx, cy - dy);
            const [x2, y2] = applyTransform(back, cx + dx, cy + dy);
            return { ...a, x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2) };
        }
        case 'pen': {
            const stage = mapPoints(a.points, toStage);
            const from = pointsBox(stage);
            const moved: number[] = [];
            for (let i = 0; i < stage.length; i += 2) moved.push(...carried(stage[i], stage[i + 1], from, box));
            return { ...a, points: mapPoints(moved, back).map(round) };
        }
        default: {
            const r = boxInFrame(box, toStage);
            const scaled = a.kind === 'text' && a.height > 0 ? { fontSize: Math.max(1, round((a.fontSize * r.height) / a.height)) } : {};
            return { ...a, ...scaled, ...r };
        }
    }
}

/** How many stage pixels one pixel of the edit frame spans, along its x axis. */
export function stageScale(toStage: Transform): number {
    return Math.hypot(toStage[0], toStage[1]);
}
