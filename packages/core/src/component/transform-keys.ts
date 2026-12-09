// What a key does to the focused item of createTransformable (#1708), without the DOM: the arrows move
// it (Shift: 10 px, or to the next line of the grid), Alt+arrows resize it from its east or south
// edge, Delete and Backspace ask to remove, Escape clears the selection. Ctrl and Meta are the page's.

import { boundingBox, type TransformRect, type TransformHandle } from './transform-geometry';

export type KeyAction =
    | { kind: 'clear' }
    | { kind: 'remove' }
    | { kind: 'move'; dx: number; dy: number }
    | { kind: 'resize'; handle: TransformHandle; dx: number; dy: number };

export interface KeyContext {
    /** The focused item's rect: Shift steps it to the next grid line from its own edge. */
    rect: TransformRect;
    resizable: boolean;
    grid?: number;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

type Keys = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>;

/** The action of a key on the focused item, or null for a key that is not the primitive's. */
export function keyAction(e: Keys, c: KeyContext): KeyAction | null {
    if (e.ctrlKey || e.metaKey) return null;
    if (e.key === 'Escape') return { kind: 'clear' };
    if (e.key === 'Delete' || e.key === 'Backspace') return { kind: 'remove' };
    const dir = ARROWS[e.key];
    if (!dir) return null;
    if (e.altKey) {
        if (!c.resizable) return null;
        const step = e.shiftKey ? c.grid || 10 : 1;
        return { kind: 'resize', handle: dir[0] !== 0 ? 'e' : 's', dx: dir[0] * step, dy: dir[1] * step };
    }
    if (!e.shiftKey) return { kind: 'move', dx: dir[0], dy: dir[1] };
    const lead = boundingBox(c.rect);
    const g = c.grid;
    // Shift steps 10 px, or to the next line of the grid in that direction.
    const toLine = (v: number, d: number) => g ? (d > 0 ? (Math.floor(v / g) + 1) * g : (Math.ceil(v / g) - 1) * g) - v : d * 10;
    return { kind: 'move', dx: dir[0] ? toLine(lead.left, dir[0]) : 0, dy: dir[1] ? toLine(lead.top, dir[1]) : 0 };
}
