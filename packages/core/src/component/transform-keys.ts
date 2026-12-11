// What a key does to the focused item of createTransformable (#1708), without the DOM: the arrows move
// it (Shift: 10 px, or to the next line of the grid), Alt+arrows resize it from its east or south
// edge, Delete and Backspace ask to remove, Escape clears the selection. Ctrl and Meta are the page's.
// On a rotatable item the bracket keys turn it 1° (Shift: to the next multiple of 15°), the
// keyboard's alternative to the rotation handle (WCAG 2.5.7).

import { boundingBox, type TransformRect, type TransformHandle } from './transform-geometry';

export type KeyAction =
    | { kind: 'clear' }
    | { kind: 'remove' }
    | { kind: 'move'; dx: number; dy: number }
    | { kind: 'resize'; handle: TransformHandle; dx: number; dy: number }
    /** Turn by `by` degrees; with `snap`, `by` is ±1 and the turn goes to the next multiple of 15°. */
    | { kind: 'rotate'; by: number; snap: boolean };

export interface KeyContext {
    /** The focused item's rect: Shift steps it to the next grid line from its own edge. */
    rect: TransformRect;
    resizable: boolean;
    /** The bracket keys turn the item; without it they are the page's. */
    rotatable?: boolean;
    grid?: number;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// By `code`, the physical key: Shift turns `]` into `}` on most layouts, and other layouts put other
// characters there, but the key stays the one beside P.
const BRACKETS: Record<string, number> = { BracketRight: 1, BracketLeft: -1 };

type Keys = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>;

/** The angle after a rotate action, normalised to 0..359. */
export function rotateBy(rotation: number, by: number, snap: boolean): number {
    let deg = rotation;
    // The next multiple of 15 in that direction, as Shift steps a move to the next grid line.
    if (snap) deg = by > 0 ? (Math.floor(deg / 15) + 1) * 15 : (Math.ceil(deg / 15) - 1) * 15;
    else deg += by;
    return ((deg % 360) + 360) % 360;
}

/** The action of a key on the focused item, or null for a key that is not the primitive's. */
export function keyAction(e: Keys, c: KeyContext): KeyAction | null {
    if (e.ctrlKey || e.metaKey) return null;
    const turn = BRACKETS[e.code];
    if (turn) return c.rotatable && !e.altKey ? { kind: 'rotate', by: turn, snap: e.shiftKey } : null;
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
