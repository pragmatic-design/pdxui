// Sortable — drag-to-reorder inside a list.
// Builds on useDrag + useDropZone. Handles index calculation,
// placeholder gap, and FLIP animation on reorder.
// Used by: List reorder, Kanban, DataGrid row reorder, Tab reorder, Tree.

import { signal, effect, batch } from '../reactivity/signal';
import { announce } from '../a11y/announcer';
import { offscreenInstructions, describedBy } from '../a11y/instructions';
import type { ReadonlySignal, Dispose } from '../utils/types';

const isBrowser = typeof document !== 'undefined';

// Preserve the row's appearance outside its original ancestors.
function clonePreview(row: HTMLElement) {
    const rect = row.getBoundingClientRect();
    const element = row.cloneNode(true) as HTMLElement;
    inlineComputedStyle(row, element);
    element.style.cssText += `;position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;box-sizing:border-box;margin:0;transform:none;pointer-events:none;z-index:10000;opacity:0.85;transition:none;animation:none;`;
    return {
        element,
        move(dx: number, dy: number) { element.style.transform = `translate(${dx}px,${dy}px)`; },
    };
}

/**
 * Write `from`'s computed style, and its descendants', inline on `to`, a deep clone of it.
 *
 * So the clone looks like the original wherever it is appended. Paired by child index, which a
 * `cloneNode(true)` guarantees. Read once, when a drag starts, so the cost is one
 * `getComputedStyle` per element of ONE item.
 */
export function inlineComputedStyle(from: Element, to: Element): void {
    const cs = getComputedStyle(from);
    const style = (to as HTMLElement).style;
    if (style) {
        for (let i = 0; i < cs.length; i++) {
            const prop = cs[i];
            style.setProperty(prop, cs.getPropertyValue(prop));
        }
    }
    const a = from.children;
    const b = to.children;
    for (let i = 0; i < a.length && i < b.length; i++) inlineComputedStyle(a[i], b[i]);
}

// ─── Types ─────────────────────────────────────────────────────

/**
 * What a list shows while one of its own items is being dragged.
 *
 * `gap: true` is the default: the items after the insertion point shift by the dragged
 * item's own size, so a space of exactly that size opens, and the dragged row stays where it was
 * at reduced opacity while a ghost follows the pointer.
 *
 * `gap: 'preview'` moves the dragged row INTO that space instead. The list then reads as the
 * arrangement the drop will produce, which is the strongest of the destination feedbacks and the
 * one that makes an insertion line unnecessary — the item is already where the line would point.
 */
export interface SortableFeedbackOptions {
    /** Open the space where the item will land. `'preview'` also moves the item into it. */
    gap?: boolean | 'preview';
    /**
     * The list under the pointer marks itself `data-pdx-drop="over"`, which `drop-zone.css`
     * paints. **Default: on with a `group`, off without one.**
     *
     * The same attribute and the same stylesheet as `useDropZone`, on purpose: a list
     * that is a drop target should not look different from every other drop target because it
     * happens to sort. It exists here because `useSortable` does NOT go through `useDrag` — it
     * runs its own pointer gesture, so no zone ever sees it, and a consumer that swapped
     * `useDrag` + `useDropZone` for this composable would silently lose the highlight it had.
     *
     * The default follows the argument the insertion line already follows: a highlight answers
     * "which list will take this", and a lone list is not being asked. Outlining it on every
     * drag would be noise, and would change the look of every single-list sortable that already
     * ships — `<pdx-sortable-list>` among them.
     */
    highlight?: boolean;
}

/**
 * What a keyboard reorder says. `{label}`, `{position}` and `{total}` are substituted.
 *
 * Strings and not a dictionary lookup, for the reason `useDrag` gives: `@pdxui/core` has no
 * dictionary — `uiString` is one level up, in `@pdxui/ui`. An application that localises
 * passes its own.
 *
 * The POSITION and never the index: "position 3 of 5" is what a reorder means to somebody who
 * cannot see it, and it is the rule `<pdx-sortable-list>` and dnd-kit both follow.
 */
export interface SortableA11yMessages {
    lifted: string;
    moved: string;
    dropped: string;
    cancelled: string;
}

export interface SortableA11yOptions {
    /** What to call an item in an announcement, by index. Default: its text, then 'Item'. */
    label?: (index: number) => string;
    /** `aria-roledescription` on each item. `false` to set none. Default: 'draggable'. */
    roleDescription?: string | false;
    /** Off-screen instructions, pointed at by `aria-describedby`. `false` to set none. */
    instructions?: string | false;
    /** Override any of the sentences. */
    messages?: Partial<SortableA11yMessages>;
    /**
     * How a lifted item moves while the arrows carry it.
     *
     * `'transform'` (default) shifts the items it passes with CSS and leaves the DOM alone, which
     * is what the pointer drag does and what animates.
     *
     * `'reorder'` moves the NODE, so the list reads in its new order at every step — for a
     * consumer whose rows carry focus or state, and for one whose tests read the DOM rather than a
     * transform. `<pdx-sortable-list>` is that consumer: its handle is a real button, the focus
     * travels inside the node, and a row that is visually somewhere else and structurally where it
     * was is a row a screen reader reads in the wrong order. A drop or a cancel puts the node back
     * where it was lifted from, so the list matches `items` until the consumer writes the move
     * `onReorder` hands it (#1481).
     */
    preview?: 'transform' | 'reorder';
    /** A class carried by the lifted element for as long as it is lifted. Default: none. */
    liftedClass?: string;
}

const DEFAULT_SORTABLE_MESSAGES: SortableA11yMessages = {
    lifted: '{label} lifted. Position {position} of {total}.',
    moved: 'Position {position} of {total}.',
    dropped: '{label} dropped. Position {position} of {total}.',
    cancelled: 'Reorder cancelled.',
};

const SORTABLE_INSTRUCTIONS =
    'Press Space or Enter to lift the item, the arrow keys to move it, Space or Enter to drop it, '
    + 'and Escape to cancel.';

export interface SortableOptions<T = unknown> {
    /** Reactive getter for the items array. */
    items: () => T[];
    /** Called when an item is reordered. The consumer mutates the array. */
    onReorder: (fromIndex: number, toIndex: number) => void;
    /** Return a detached pointer preview and position it from the delta in pixels.
     * The sortable mounts it on body and removes it when the gesture ends. */
    ghost?: (row: HTMLElement) => { element: HTMLElement; move(dx: number, dy: number): void };
    /** Layout axis. Default: 'vertical'. */
    axis?: 'vertical' | 'horizontal';
    /** CSS selector for the drag handle within each item. */
    handle?: string;
    /** Group name — enables drag between lists with the same group. */
    group?: string;
    /** What the list shows while one of its items is dragged. `false` paints nothing. */
    feedback?: SortableFeedbackOptions | false;
    /**
     * The keyboard reorder, and what it says. `false` for a component that has its own —
     * `<pdx-sortable-list>` announces by position from a real button handle, and two keyboard
     * paths over one list lift the same row twice.
     */
    a11y?: SortableA11yOptions | false;
    /** Called when an item is received from another list (cross-list). */
    onReceive?: (item: T, fromIndex: number, toIndex: number) => void;
    /** Called when an item is removed to another list (cross-list). */
    onRemove?: (item: T, fromIndex: number) => void;
    /** CSS selector for sortable children. Default: direct children. */
    itemSelector?: string;
    /**
     * The list is not reorderable right now — neither by pointer nor by keyboard.
     *
     * A getter, because it is a prop: `<pdx-sortable-list disabled>` can change while mounted, and
     * an option read once at setup would keep the answer it was given. Without it a consumer can
     * only refuse the RESULT, which is what the component did — the row still lifted and still
     * followed the pointer, and nothing happened at the end.
     */
    disabled?: () => boolean;
    /** Within this list, target the whole neighbouring item instead of crossing
     * its midpoint. Useful for timelines with unequal clip widths. Default: gap. */
    dropTarget?: 'gap' | 'item';
    /** Minimum distance (px) before drag activates. Default: 5. */
    threshold?: number;
    /** Enable FLIP animation on reorder. Default: true. */
    animate?: boolean;
    /** Animation duration in ms. Default: 200. */
    animationDuration?: number;
}

export interface SortableReturn {
    /** Index of the item being dragged (-1 if none). */
    activeIndex: ReadonlySignal<number>;
    /** Index where the item would be inserted (-1 if none). */
    overIndex: ReadonlySignal<number>;
    /** Whether a drag is in progress. */
    isDragging: ReadonlySignal<boolean>;
    /** Cleanup. */
    dispose: Dispose;
}

// ─── Cross-list registry ──────────────────────────────────────

interface SortableGroup {
    containers: Map<HTMLElement, {
        items: () => unknown[];
        onReceive?: (item: unknown, from: number, to: number) => void;
        onRemove?: (item: unknown, from: number) => void;
        axis: 'vertical' | 'horizontal';
        /** How the RECEIVER finds its items. A list whose container holds a heading as well as
         *  its rows would otherwise have the heading shifted to make room. */
        itemSelector?: string;
    }>;
}

const _groups = new Map<string, SortableGroup>();

// ─── useSortable ──────────────────────────────────────────────

/**
 * Drag-to-reorder within a list: pointer handling, the drop indicator, and the reordered result.
 *
 * Works on pointer events, so touch and mouse take the same path. `handle` restricts the grab area
 * to a drag handle, which is what makes a list whose items also contain buttons usable.
 *
 * `group` makes two lists one destination: an item dragged out of a list and into a sibling with
 * the same group name opens the space THERE, and on release the source is told `onRemove` and the
 * receiver `onReceive`.
 */
export function useSortable<T = unknown>(
    el: () => HTMLElement | null,
    options: SortableOptions<T>,
): SortableReturn {
    const axis = options.axis ?? 'vertical';
    const threshold = options.threshold ?? 5;
    const animate = options.animate ?? true;
    const animDuration = options.animationDuration ?? 200;
    const gapMode = options.feedback === false ? false : (options.feedback?.gap ?? true);
    const highlight = options.feedback === false ? false : (options.feedback?.highlight ?? Boolean(options.group));

    const _activeIndex = signal(-1);
    const _overIndex = signal(-1);
    const _isDragging = signal(false);

    let container: HTMLElement | null = null;
    let dragEl: HTMLElement | null = null;
    let ghost: ReturnType<NonNullable<SortableOptions['ghost']>> | null = null;
    let pointerId = -1;
    let startX = 0;
    let startY = 0;
    let activated = false;
    const vertical = axis === 'vertical';
    let originalOpacity = '';
    let local: ReturnType<typeof measure> | null = null;
    let foreign: ReturnType<typeof measure> | null = null;
    let lastX = 0;
    let lastY = 0;
    type Shifts = Map<HTMLElement, { transform: string; transition: string }>;
    const lastShift: Shifts = new Map();
    const keyboardShift: Shifts = new Map();
    /** A sibling list in the same group that the pointer is currently over, and where in it. */
    let hoverContainer: HTMLElement | null = null;
    let hoverIndex = -1;
    /** What we shifted in THAT list, so it can be put back exactly. */
    const foreignShift: Shifts = new Map();
    /** The list currently wearing `data-pdx-drop`, so exactly one ever does. */
    let marked: HTMLElement | null = null;

    function getChildren(): HTMLElement[] {
        if (!container) return [];
        if (options.itemSelector) {
            return Array.from(container.querySelectorAll(options.itemSelector)) as HTMLElement[];
        }
        return Array.from(container.children) as HTMLElement[];
    }

    function origin(target: HTMLElement): number {
        const rect = target.getBoundingClientRect();
        return vertical ? rect.top - target.scrollTop : rect.left - target.scrollLeft;
    }

    // One geometry snapshot per column visit. A scroller can move all midpoints
    // together without changing their order or requiring another read per card.
    function measure(target: HTMLElement, rows: HTMLElement[]) {
        const start = origin(target);
        let ordered = true;
        // A horizontal strip can run right to left. Use the measured order
        // (also covers row-reverse), without reading computed style on moves.
        let sign = 1;
        let previous = -Infinity;
        const rects = rows.map((row, i) => {
            const rect = row.getBoundingClientRect();
            const mid = middle(rect);
            if (!vertical && i === 1 && mid < previous) sign = -1;
            if ((mid - previous) * sign < 0) ordered = false;
            previous = mid;
            return rect;
        });
        return { target, rows, rects, ordered, sign, start, offset: 0 };
    }

    function middle(r: DOMRect): number {
        return vertical ? r.top + r.height / 2 : r.left + r.width / 2;
    }

    function insertion(layout: ReturnType<typeof measure>, x: number, y: number): number {
        const { rects, offset, ordered, sign } = layout;
        const point = (vertical ? y : x) + offset;
        // Keep insertion indices for both modes so the preview and the
        // committed result agree. Use the leading/trailing edge facing the
        // lifted item. The same search works for a reversed horizontal strip.
        const active = options.dropTarget === 'item' && layout === local ? _activeIndex.peek() : -1;
        function boundary(i: number) {
            const rect = rects[i];
            if (active < 0 || i === active) return middle(rect);
            const half = (vertical ? rect.height : rect.width) / 2;
            return middle(rect) + (i < active ? half : -half) * sign;
        }
        if (!ordered) {
            for (let i = 0; i < rects.length; i++) if ((point - boundary(i)) * sign < 0) return i;
            return rects.length;
        }
        let lo = 0;
        let hi = rects.length;
        while (lo < hi) {
            const at = (lo + hi) >>> 1;
            if ((point - boundary(at)) * sign < 0) hi = at;
            else lo = at + 1;
        }
        return lo;
    }

    function shiftRow(changes: Shifts, row: HTMLElement, distance: number): void {
        const style = row.style;
        let saved = changes.get(row);
        if (!saved) {
            if (!distance) return;
            saved = { transform: style.transform, transition: style.transition };
            changes.set(row, saved);
            if (changes !== keyboardShift) style.transition = animate ? `transform ${animDuration}ms ease` : '';
        }
        style.transform = distance ? `translate${vertical ? 'Y' : 'X'}(${distance}px)` : saved.transform;
    }

    function restore(changes: Shifts): void {
        for (const [row, saved] of changes) {
            if (changes !== keyboardShift) row.style.transition = saved.transition;
            if (row.style.transform !== saved.transform) row.style.transform = saved.transform;
        }
        changes.clear();
    }

    // The insertion boundary crosses just these cards. Crossing the active
    // item itself costs no write, since it is absent from the gap.
    function moveGap(changes: Shifts, rows: HTMLElement[], active: number, from: number, to: number, size: number): void {
        const end = Math.max(from, to);
        for (let i = Math.min(from, to); i < end; i++) {
            if (i === active || !rows[i]) continue;
            const distance = i < active ? (i >= to ? size : 0) : (i < to ? -size : 0);
            shiftRow(changes, rows[i], distance);
        }
    }

    const a11y = options.a11y === false ? null : (options.a11y ?? {});
    const messages: SortableA11yMessages = { ...DEFAULT_SORTABLE_MESSAGES, ...a11y?.messages };
    const preview = a11y?.preview ?? 'transform';
    /** Where the lifted item currently sits, or -1. Kept apart from the pointer's `_activeIndex`. */
    // An index can name a different item by the time the gesture ends.
    let liftedItem: T | undefined;
    let pointerItem: T | undefined;
    let liftedFrom = -1;
    let liftedAt = -1;
    /** The lifted NODE. Followed rather than looked up: in `reorder` mode its index changes. */
    let liftedEl: HTMLElement | null = null;

    const isDisabled = (): boolean => options.disabled?.() === true;

    function labelOf(index: number): string {
        if (a11y?.label) return a11y.label(index);
        const el = getChildren()[index];
        return (el?.textContent ?? '').trim().slice(0, 60) || 'Item';
    }

    function say(key: keyof SortableA11yMessages, index: number): void {
        if (!a11y) return;
        const total = getChildren().length;
        const text = messages[key]
            .replace('{label}', labelOf(liftedFrom >= 0 ? liftedFrom : index))
            .replace('{position}', String(index + 1))
            .replace('{total}', String(total));
        if (text) announce(text);
    }

    /** Move the lifted item to `to` visually, by shifting what it passes. */
    function previewLift(children: HTMLElement[], to: number): void {
        if (!liftedEl) return;
        const rect = liftedEl.getBoundingClientRect();
        const size = vertical ? rect.height : rect.width;
        const boundary = (index: number) => index > liftedFrom ? index + 1 : index;
        moveGap(keyboardShift, children, liftedFrom, boundary(liftedAt), boundary(to), size);
        shiftRow(keyboardShift, liftedEl, (to - liftedFrom) * size);
    }

    function moveNode(from: number, to: number): void {
        const children = getChildren();
        const node = children[from];
        const ref = children[to];
        if (!node || !ref?.parentNode) return;
        // The focus travels with the node in a browser, and does not in every environment. Read
        // it before the move and put it back: a keyboard reorder that loses the focus halfway is
        // the gesture wasted, and the next arrow would carry a different row.
        const focused = document.activeElement as HTMLElement | null;
        const carried = focused && node.contains(focused) ? focused : null;
        ref.parentNode.insertBefore(node, from < to ? ref.nextSibling : ref);
        carried?.focus();
    }

    /** Begin a keyboard lift at `index`. */
    function beginLift(index: number): void {
        liftedItem = options.items()[index];
        liftedFrom = index;
        liftedAt = index;
        liftedEl = getChildren()[index] ?? null;
        if (a11y?.liftedClass && liftedEl) liftedEl.classList.add(a11y.liftedClass);
    }

    /** Carry the lifted item to `to`, the way this consumer asked to see it. */
    function moveLift(children: HTMLElement[], to: number): void {
        if (preview === 'reorder') moveNode(liftedAt, to);
        else previewLift(children, to);
        liftedAt = to;
    }

    /**
     * End the lift: the list is put back as `items` describes it, a drop and a cancel alike.
     *
     * `reorder` moved the node itself, so it goes back to where it was lifted from, keeping the focus
     * (#1481). A drop then hands the indices to `onReorder`, and the consumer's write moves the row:
     * left where the arrows put it, a keyed list — which does not read the DOM back — showed an order
     * its items did not have whenever the consumer refused the move.
     */
    function endLift(): void {
        if (liftedFrom < 0) return;
        if (preview === 'reorder') {
            if (liftedEl?.isConnected && liftedAt !== liftedFrom) moveNode(liftedAt, liftedFrom);
        } else {
            restore(keyboardShift);
        }
        if (a11y?.liftedClass && liftedEl) liftedEl.classList.remove(a11y.liftedClass);
        liftedEl = null;
        liftedItem = undefined;
        liftedFrom = -1;
        liftedAt = -1;
    }

    function onKeydown(e: KeyboardEvent): void {
        if (!a11y || !container || dragEl || isDisabled()) return;
        // The list was re-rendered under a lift - the consumer applied something, or the items
        // changed - so the indices this was holding describe nodes that are gone. Dropped rather
        // than acted on: `reorder` would otherwise move the wrong row back.
        if (liftedEl && !liftedEl.isConnected) endLift();
        if (e.key === 'Tab' && liftedEl) {
            say('cancelled', liftedAt);
            endLift();
            return;
        }
        // Ordinary typing in a large list must not scan the rows on every keystroke.
        if (!liftedEl && e.key !== ' ' && e.key !== 'Enter') return;

        const children = getChildren();
        const from = children.findIndex(c => c === e.target || c.contains(e.target as Node));
        if (from < 0) return;
        // A named grip leaves text fields and action buttons beside it their native keys.
        if (options.handle && e.target !== children[from] &&
            !children[from].querySelector(options.handle)?.contains(e.target as Node)) return;

        const forward = axis === 'vertical' ? 'ArrowDown' : 'ArrowRight';
        const backward = axis === 'vertical' ? 'ArrowUp' : 'ArrowLeft';

        // Space or Enter, both ways round: the instructions this composable prints say "Space or
        // Enter to lift", and Enter refused with its default prevented would do nothing at all on a
        // button handle. It is also dnd-kit's rule.
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (liftedFrom < 0) {
                beginLift(from);
                say('lifted', from);
                return;
            }
            const start = liftedFrom;
            const end = liftedAt;
            const items = options.items();
            const valid = start < items.length && end < items.length && Object.is(liftedItem, items[start]);
            say(valid ? 'dropped' : 'cancelled', end);
            endLift();
            if (valid && start !== end) options.onReorder(start, end);
            return;
        }

        if (e.key === 'Escape' && liftedFrom >= 0) {
            e.preventDefault();
            // Stopped, so a list inside a dialog does not also close it on the key that cancelled
            // the lift.
            e.stopPropagation();
            say('cancelled', liftedAt);
            endLift();
            return;
        }

        if (liftedFrom < 0) return;
        if (e.key !== forward && e.key !== backward) return;
        e.preventDefault();
        // IMMEDIATE, and this is the line that lets a lifted row keep the arrows to itself. A
        // consumer commonly puts a roving tabindex on the same container - `<pdx-sortable-list>`
        // does - and that listener sits on the same element, where plain `stopPropagation` never
        // reaches it. While a row is lifted the arrows move the ROW; the cursor keeps them the
        // rest of the time.
        e.stopImmediatePropagation();
        const next = e.key === forward
            ? Math.min(liftedAt + 1, children.length - 1)
            : Math.max(liftedAt - 1, 0);
        if (next === liftedAt) return;
        moveLift(children, next);
        say('moved', next);
    }

    /** Say what each item is, and where the instructions are. */
    function describeItems(): void {
        if (!a11y) return;
        const id = a11y.instructions === false
            ? null
            : offscreenInstructions('pdx-sortable-instructions', a11y.instructions ?? SORTABLE_INSTRUCTIONS);
        for (const child of getChildren()) {
            if (a11y.roleDescription !== false) {
                child.setAttribute('aria-roledescription', a11y.roleDescription ?? 'draggable');
            }
            if (id) describedBy(child, id);
        }
    }

    // ─── Cross-list ───────────────────────────────────────────────

    /** The list in this group under the pointer, if any. Rects, not elementFromPoint: the ghost
     *  is on top of everything and would answer every question with itself. */
    function containerAt(x: number, y: number): HTMLElement | null {
        const group = options.group ? _groups.get(options.group) : undefined;
        if (!group) return null;
        for (const el of group.containers.keys()) {
            const r = el.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el;
        }
        return null;
    }

    /** Put back whatever we moved in a sibling list. */
    function clearForeignShifts(): void {
        restore(foreignShift);
        markAfterLast(hoverContainer, null);
        foreign = null;
    }

    /**
     * The insertion line after a sibling list's last item, or at its top when it is empty: there
     * nothing moves to open a space, and the list's highlight alone said "in here" but not where
     * (#1089). `drop-zone.css` draws `data-pdx-drop-edge="after-last"` at `--pdx-drop-at`, measured
     * from the list's top. Null takes it off.
     */
    function markAfterLast(target: HTMLElement | null, at: number | null): void {
        if (!target) return;
        if (at === null) {
            if (target.getAttribute('data-pdx-drop-edge') !== 'after-last') return;
            target.removeAttribute('data-pdx-drop-edge');
            target.style.removeProperty('--pdx-drop-at');
            return;
        }
        target.setAttribute('data-pdx-drop-edge', 'after-last');
        target.style.setProperty('--pdx-drop-at', `${at}px`);
    }

    /** The sibling list's items and their rects, un-shifted, read once when the pointer entered it. */
    let foreignSize = 0;

    /**
     * Open the space in a sibling list, at the index the pointer is over.
     *
     * The rects are read ONCE, on entering the list, before anything in it is shifted — the way
     * our own list reads them at `pointerdown`. Reading them on every move would mean clearing the
     * shift first, and the read forces a layout that commits the cleared state: the transition
     * starts again from closed, and the gap closes and reopens on every pixel.
     * A move writes only the cards whose shift changes, and nothing while the index holds.
     */
    function openForeignGap(target: HTMLElement, x: number, y: number): void {
        const entry = options.group ? _groups.get(options.group)?.containers.get(target) : undefined;
        if (!entry || !dragEl) return;

        if (target !== hoverContainer || !foreign) {
            clearForeignShifts();
            const foreignChildren = (entry.itemSelector
                ? Array.from(target.querySelectorAll(entry.itemSelector))
                : Array.from(target.children)) as HTMLElement[];
            foreign = measure(target, foreignChildren);
            foreignSize = axis === 'vertical'
                ? dragEl.getBoundingClientRect().height
                : dragEl.getBoundingClientRect().width;
            hoverContainer = target;
            hoverIndex = -1;
        }

        const { rows: foreignChildren, rects: foreignRects } = foreign;
        const index = insertion(foreign, x, y);
        if (index === hoverIndex) return;

        // Only the cards between the old and new insertion points change sides.
        const previous = hoverIndex < 0 ? foreignChildren.length : hoverIndex;
        moveGap(foreignShift, foreignChildren, foreignChildren.length, previous, index, foreignSize * foreign.sign);
        hoverIndex = index;
        // At the end nothing has moved: the line says where the item lands.
        if (axis === 'vertical' && index === foreignChildren.length) {
            const last = foreignRects[foreignRects.length - 1];
            markAfterLast(target, last ? last.bottom - foreign.start : 0);
        } else {
            markAfterLast(target, null);
        }
    }

    /** A standalone list loses its mark when the pointer leaves its bounds. */
    function dropTargetAt(x: number, y: number): HTMLElement | null {
        if (!container) return null;
        const r = container.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? container : null;
    }

    /** One list wears the mark at a time, and `drop-zone.css` paints it. */
    function markDropTarget(target: HTMLElement | null): void {
        if (marked === target) return;
        marked?.removeAttribute('data-pdx-drop');
        marked = target;
        marked?.setAttribute('data-pdx-drop', 'over');
    }

    /** Undo our own list's gap — used when the pointer leaves it for a sibling. */
    function clearLocalShifts(): void {
        restore(lastShift);
    }

    function onPointerDown(e: PointerEvent): void {
        if (!container || dragEl || isDisabled()) return;
        let children = getChildren();

        // Find which child was clicked
        const target = e.target as HTMLElement;
        let childEl: HTMLElement | null = null;
        for (const child of children) {
            if (child.contains(target)) { childEl = child; break; }
        }
        if (!childEl) return;

        // Check handle
        if (options.handle) {
            const handleEl = childEl.querySelector(options.handle);
            if (!handleEl || !handleEl.contains(target)) return;
        }

        // A valid pointer gesture takes over from the keyboard. In reorder
        // preview the rollback also changes the index of the pressed row.
        if (liftedEl) {
            say('cancelled', liftedAt);
            endLift();
            children = getChildren();
        }
        e.preventDefault();
        pointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        dragEl = childEl;
        activated = false;

        const idx = children.indexOf(childEl);
        pointerItem = options.items()[idx];
        _activeIndex.set(idx);

        local = measure(container, children);
        document.addEventListener('scroll', refreshPosition, true);
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerCancel);
        // An overlay opened before the drag already listens on the document in bubble phase.
        document.addEventListener('keydown', onPointerEscape, true);
        document.addEventListener('touchmove', preventScroll, { passive: false });
    }

    function preventScroll(e: TouchEvent): void {
        if (activated) e.preventDefault();
    }

    function onPointerMove(e: PointerEvent): void {
        if (e.pointerId !== pointerId || !dragEl || !local) return;
        lastX = e.clientX;
        lastY = e.clientY;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        // Threshold check.
        //
        // On the drag axis for a lone list: a vertical list that armed on horizontal movement
        // would steal a horizontal scroll or a text selection that was never meant for it.
        //
        // On the DISTANCE as soon as there is a group, and that is measured, not tidiness: two
        // columns of a board sit side by side, so dragging the first card of one onto the first
        // card of the next is a move of ~400px in x and ~0 in y. Against `Math.abs(dy)` the
        // gesture never passes the threshold and the drag never begins — a board could cross
        // columns only where the two happen to differ in height.
        if (!activated) {
            const dist = options.group
                ? Math.hypot(dx, dy)
                : Math.abs(axis === 'vertical' ? dy : dx);
            if (dist < threshold) return;
            activated = true;
            _isDragging.set(true);

            ghost = (options.ghost ?? clonePreview)(dragEl);
            ghost.element.setAttribute('aria-hidden', 'true');
            document.body.appendChild(ghost.element);

            // Hide original (keep space with visibility)
            originalOpacity = dragEl.style.opacity;
            dragEl.style.opacity = '0.3';
        }

        // Hit-test before writing the ghost. Moving a fixed clone by its
        // transform keeps pointer movement out of the layout pass.
        updateGap(lastX, lastY);
        ghost?.move(dx, dy);
    }

    function refreshPosition(): void {
        if (!local) return;
        // A disappearing destination cancels the transfer. Reinterpreting it
        // as a local drop could reorder the source while the pointer is away.
        if (hoverContainer && (!hoverContainer.isConnected || !options.group ||
            !_groups.get(options.group)?.containers.has(hoverContainer))) return;
        local.offset = local.start - origin(local.target);
        if (foreign) foreign.offset = foreign.start - origin(foreign.target);
        if (activated) updateGap(lastX, lastY);
    }

    function updateGap(x: number, y: number): void {
        if (!local || !dragEl) return;
        const { rects, rows: children } = local;
        const under = options.group ? containerAt(x, y) : null;
        if (highlight) markDropTarget(options.group ? under : dropTargetAt(x, y));

        // Over a SIBLING list in the same group? Then the space opens there and not here.
        if (options.group) {
            if (under && under !== container) {
                clearLocalShifts();
                _overIndex.set(-1);
                openForeignGap(under, x, y);
                return;
            }
            if (hoverContainer) {
                clearForeignShifts();
                hoverContainer = null;
                hoverIndex = -1;
            }
        }

        // Compute insertion index
        const previous = _overIndex.peek();
        const newOverIndex = insertion(local, x, y);
        if (newOverIndex === previous) return;
        _overIndex.set(newOverIndex);
        if (gapMode === false) return;

        // Visual gap: shift children to make room
        const active = _activeIndex.peek();

        // `gap: 'preview'` — the dragged row goes INTO the space rather than staying in its old
        // slot at reduced opacity.
        //
        // From the snapshotted rects and not from an index times a height, because the rows are
        // not obliged to be the same size. And read the SAME bounds the shift loop below uses:
        // going down `newOverIndex` is EXCLUSIVE (`i < newOverIndex`), so the row lands after
        // `newOverIndex - 1`; going up it is inclusive (`i >= newOverIndex`), so it lands on
        // `newOverIndex`. Reading the index as inclusive both ways put the row one slot too far,
        // which the measurement caught: 120px where 80px was the space that had opened.
        if (gapMode === 'preview' && dragEl && rects[active]) {
            const over = newOverIndex;
            const after = over > active;
            const target = rects[after ? over - 1 : over];
            const edge = vertical ? (after ? 'bottom' : 'top') : after === (local.sign > 0) ? 'right' : 'left';
            shiftRow(lastShift, dragEl, target ? target[edge] - rects[active][edge] : 0);
        }

        const size = vertical ? rects[active].height : rects[active].width;
        moveGap(lastShift, children, active, previous < 0 ? active : previous, newOverIndex, size * local.sign);
    }

    function teardownGesture(): void {
        document.removeEventListener('scroll', refreshPosition, true);
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerCancel);
        document.removeEventListener('keydown', onPointerEscape, true);
        document.removeEventListener('touchmove', preventScroll);

        if (ghost) { ghost.element.remove(); ghost = null; }
        if (dragEl && activated) dragEl.style.opacity = originalOpacity;
        clearLocalShifts();
        local = null;
        clearForeignShifts();
        // A cancel ends here too, and the next drag must read the sibling's rects afresh.
        hoverContainer = null;
        hoverIndex = -1;
        markDropTarget(null);

        batch(() => {
            _activeIndex.set(-1);
            _overIndex.set(-1);
            _isDragging.set(false);
        });

        dragEl = null;
        pointerItem = undefined;
        pointerId = -1;
        activated = false;
    }

    // pointercancel (the browser takes over the gesture on touch): without it, an orphaned
    // ghost, a half-transparent item and active document listeners are left behind.
    function onPointerCancel(e: PointerEvent): void {
        if (e.pointerId !== pointerId) return;
        teardownGesture();
    }

    function onPointerEscape(e: KeyboardEvent): void {
        if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return;
        if (activated) {
            e.preventDefault();
            e.stopPropagation();
        }
        teardownGesture();
    }

    function onPointerUp(e: PointerEvent): void {
        if (e.pointerId !== pointerId) return;

        // A scroll or pointer move need not deliver its own event before release.
        if (activated) {
            lastX = e.clientX;
            lastY = e.clientY;
            refreshPosition();
        }
        const fromIndex = _activeIndex.peek();
        const toIndex = _overIndex.peek();
        const wasActivated = activated;
        // Read before teardown clears them, and read the ITEM before either callback mutates the
        // list it came from.
        const landedIn = hoverContainer;
        const landedAt = hoverIndex;
        const moved = pointerItem;
        const items = options.items();
        const valid = fromIndex >= 0 && fromIndex < items.length && Object.is(items[fromIndex], moved);

        teardownGesture();
        if (!valid) return;
        hoverContainer = null;
        hoverIndex = -1;

        // It left this list for a sibling in the same group.
        if (wasActivated && landedIn && landedIn !== container && fromIndex !== -1) {
            const entry = options.group ? _groups.get(options.group)?.containers.get(landedIn) : undefined;
            // The receiver first: it is handed the item, and the source's `onRemove` is what
            // makes the item disappear from here. The other order asks the receiver to insert
            // something the caller has already deleted.
            if (!entry?.onReceive || !landedIn.isConnected || landedAt < 0 || landedAt > entry.items().length) return;
            entry.onReceive(moved, fromIndex, landedAt);
            options.onRemove?.(moved as T, fromIndex);
            return;
        }

        // Trigger reorder if moved
        if (wasActivated && fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
            const adjustedTo = toIndex > fromIndex ? toIndex - 1 : toIndex;
            options.onReorder(fromIndex, adjustedTo);
        }
    }

    let cleanupEffect: Dispose | null = null;

    if (isBrowser) {
        cleanupEffect = effect(() => {
            const target = el();
            if (!target) return;
            container = target;

            target.addEventListener('pointerdown', onPointerDown);
            target.addEventListener('keydown', onKeydown);
            // After the children exist: the effect runs when the container does, and a list built
            // by the caller is populated by then.
            describeItems();

            // Register in cross-list group
            if (options.group) {
                if (!_groups.has(options.group)) {
                    _groups.set(options.group, { containers: new Map() });
                }
                _groups.get(options.group)!.containers.set(target, {
                    items: options.items as () => unknown[],
                    onReceive: options.onReceive as ((item: unknown, from: number, to: number) => void) | undefined,
                    onRemove: options.onRemove as ((item: unknown, from: number) => void) | undefined,
                    axis,
                    itemSelector: options.itemSelector,
                });
            }

            return () => {
                target.removeEventListener('pointerdown', onPointerDown);
                target.removeEventListener('keydown', onKeydown);
                if (options.group) {
                    _groups.get(options.group)?.containers.delete(target);
                }
            };
        });
    }

    return {
        activeIndex: _activeIndex as ReadonlySignal<number>,
        overIndex: _overIndex as ReadonlySignal<number>,
        isDragging: _isDragging as ReadonlySignal<boolean>,
        dispose: () => {
            endLift();
            cleanupEffect?.();
            teardownGesture();
        },
    };
}
