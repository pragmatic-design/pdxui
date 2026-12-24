/** Visible interval plus overscan, with an exclusive upper bound. Assumes fixed-size rows. */
export function fixedWindow(count: number, height: number, scroll: number, viewport: number, overscan = 5): [number, number] {
    const top = Math.max(0, Math.min(scroll, count * height - viewport));
    return [Math.max(0, Math.floor(top / height) - overscan), Math.min(count, Math.ceil((top + viewport) / height) + overscan)];
}
