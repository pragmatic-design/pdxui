// The arithmetic of pdx-tabs' editing and overflow features, apart from the element so it can be
// tested without a layout: which tabs a narrow strip keeps, and which way a key moves a tab.

/**
 * The tabs a strip `available` pixels wide puts in its "More tabs" menu, as indices.
 *
 * The strip keeps its tabs in order from the first while they fit, and always keeps the active one:
 * its width is set aside first, so the active tab is never the one sent to the menu. A tab does
 * not come back after one that did not fit, so the strip reads as the start of the list, plus the
 * active tab where it falls.
 */
export function menuSplit(widths: readonly number[], gap: number, available: number, active: number): Set<number> {
    const hidden = new Set<number>();
    const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, widths.length - 1);
    if (total <= available) return hidden;
    let used = active >= 0 && active < widths.length ? widths[active] : 0;
    let full = false;
    for (let i = 0; i < widths.length; i++) {
        if (i === active) continue;
        const need = widths[i] + (used > 0 ? gap : 0);
        if (!full && used + need <= available) {
            used += need;
        } else {
            full = true;
            hidden.add(i);
        }
    }
    return hidden;
}

/**
 * Which way Ctrl+Shift and an arrow moves a tab: -1 towards the start, 1 towards the end, 0 when
 * the key is not a reorder key for this strip. The arrows are the strip's own: Left/Right on a
 * horizontal strip, mirrored right to left, and Up/Down on a vertical one.
 */
export function reorderStep(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>, vertical: boolean, rtl: boolean): -1 | 0 | 1 {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey) return 0;
    if (vertical) {
        if (e.key === 'ArrowUp') return -1;
        if (e.key === 'ArrowDown') return 1;
        return 0;
    }
    if (e.key === 'ArrowLeft') return rtl ? 1 : -1;
    if (e.key === 'ArrowRight') return rtl ? -1 : 1;
    return 0;
}

/** Puts `node` at `to` among `siblings` (the order without it), in the DOM. */
export function placeAt(node: HTMLElement, siblings: readonly HTMLElement[], to: number): void {
    const before = siblings[to];
    if (before) before.before(node);
    else siblings[siblings.length - 1]?.after(node);
}

/**
 * Puts a tab dropped at `to` among the strip's tabs (`strip`, as they were before the drop, with it)
 * where the user put it. The tabs in the "More tabs" menu sit between strip tabs in the order, so the
 * place is taken from the strip tab the drop is next to on the side it came from: right after the one
 * it passed going forward, right before the one it landed in front of going back. A tab dropped where
 * it was does not move.
 */
export function placeDropped(node: HTMLElement, strip: readonly HTMLElement[], to: number): void {
    const from = strip.indexOf(node);
    const others = strip.filter(t => t !== node);
    if (from < 0 || to === from) return;
    if (to > from) others[to - 1]?.after(node);
    else others[to]?.before(node);
}
