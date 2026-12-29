interface Size { width: number; height: number }

/** Uniform scale inside a viewport, keeping a fixed margin on all four sides. */
export function fitScale(content: Size, box: Size, margin: number, minimum: number): number {
    const w = Math.max(1, box.width - 2 * margin);
    const h = Math.max(1, box.height - 2 * margin);
    return Math.max(minimum, Math.min(w / content.width, h / content.height));
}
