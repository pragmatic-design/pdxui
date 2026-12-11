// What an item of createTransformable (#1708) says about itself: it is focusable, it is called a
// "movable item", the instructions tell how the keyboard moves it, and a description says where it
// is, kept current as it moves. The words are the caller's to change, since core has no dictionary.

import { offscreenInstructions, describedBy } from '../a11y/instructions';
import type { TransformRect } from './transform-geometry';

export interface TransformableA11yOptions {
    /** `aria-roledescription` on each item. `false` to set none. Default: 'movable item'. */
    roleDescription?: string | false;
    /**
     * The sentence that says where an item is. Default: 'x 12, y 34, 56 by 78' (and its rotation).
     * `false` to say nothing of it, for an item with a role of its own, as a window (#1709).
     */
    describe?: ((rect: TransformRect) => string) | false;
    /** Off-screen instructions, pointed at by `aria-describedby`. `false` to set none. */
    instructions?: string | false;
}

/** What `mark` wrote on an item, so `unmark` takes back only that. */
export interface ItemMark {
    descId: string | null;
    addedTabIndex: boolean;
}

export interface ItemVoice {
    /** The sentence for a rect; null when the caller asked for none. */
    describe(rect: TransformRect): string | null;
    /** Make an item focusable and named, with a description of `rect`. */
    mark(item: HTMLElement, rect: TransformRect): ItemMark;
    /** Say where the item is now. */
    update(mark: ItemMark, rect: TransformRect): void;
    /** Take back what `mark` wrote, leaving the caller's own attributes. */
    unmark(item: HTMLElement, mark: ItemMark): void;
}

const DEFAULT_INSTRUCTIONS = 'Arrow keys move the item; with Shift, further. Alt with the arrow keys resizes it. Delete removes it, Escape clears the selection.';
const ROTATE_INSTRUCTIONS = ' The square bracket keys rotate it; with Shift, by 15 degrees.';

/** The default sentence for a rect: rounded, as a screen reader should say it. */
function describeRect(r: TransformRect): string {
    const n = (v: number) => Math.round(v);
    const base = `x ${n(r.x)}, y ${n(r.y)}, ${n(r.width)} by ${n(r.height)}`;
    return r.rotation ? `${base}, rotated ${n(r.rotation)} degrees` : base;
}

let nextId = 0;

/**
 * The voice of the items of one transformable surface. `rotatable` adds the rotation keys to the
 * default instructions; instructions of the caller's own are left as written.
 */
export function createItemVoice(a11y: TransformableA11yOptions = {}, rotatable = false): ItemVoice {
    const describe = a11y.describe === false ? null : a11y.describe ?? describeRect;
    // The two defaults are two elements: a page with a rotatable surface and a plain one needs both.
    const instructionsId = a11y.instructions === false
        ? null
        : a11y.instructions !== undefined
            ? offscreenInstructions('pdx-transformable-instructions', a11y.instructions)
            : rotatable
                ? offscreenInstructions('pdx-transformable-instructions-rotate', DEFAULT_INSTRUCTIONS + ROTATE_INSTRUCTIONS)
                : offscreenInstructions('pdx-transformable-instructions', DEFAULT_INSTRUCTIONS);
    return {
        describe: (rect) => describe ? describe(rect) : null,
        mark(item, rect) {
            const addedTabIndex = !item.hasAttribute('tabindex');
            if (addedTabIndex) item.tabIndex = 0;
            if (a11y.roleDescription !== false) item.setAttribute('aria-roledescription', a11y.roleDescription ?? 'movable item');
            const descId = describe ? `pdx-transform-pos-${++nextId}` : null;
            if (descId && describe) describedBy(item, offscreenInstructions(descId, describe(rect)));
            if (instructionsId) describedBy(item, instructionsId);
            return { descId, addedTabIndex };
        },
        update(mark, rect) {
            if (mark.descId && describe) offscreenInstructions(mark.descId, describe(rect));
        },
        unmark(item, mark) {
            if (a11y.roleDescription !== false) item.removeAttribute('aria-roledescription');
            if (mark.addedTabIndex) item.removeAttribute('tabindex');
            const ids = (item.getAttribute('aria-describedby') ?? '').split(/\s+/)
                .filter((id) => id && id !== mark.descId && id !== instructionsId);
            if (ids.length) item.setAttribute('aria-describedby', ids.join(' '));
            else item.removeAttribute('aria-describedby');
            if (mark.descId) document.getElementById(mark.descId)?.remove();
        },
    };
}
