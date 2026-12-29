/** Movement shared by both grids. The caller clamps columns for ragged rows. */
export function gridMove(
    event: KeyboardEvent, row: number, col: number, last: number,
    end: (index: number) => number, want = col, rtl = false,
): [row: number, col: number, keepCol: boolean] | null {
    const edge = event.ctrlKey || event.metaKey;
    switch (event.key) {
        case 'ArrowRight': return [row, col + (rtl ? -1 : 1), false];
        case 'ArrowLeft': return [row, col + (rtl ? 1 : -1), false];
        case 'ArrowDown': return [Math.min(row + 1, last), want, true];
        case 'ArrowUp': return [Math.max(row - 1, 0), want, true];
        case 'PageDown': return [Math.min(row + 10, last), want, true];
        case 'PageUp': return [Math.max(row - 10, 0), want, true];
        case 'Home': return edge ? [0, 0, false] : [row, 0, false];
        case 'End': return edge ? [last, end(last), false] : [row, end(row), false];
        default: return null;
    }
}
