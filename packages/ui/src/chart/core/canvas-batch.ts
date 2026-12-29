/** Read the whole visible batch before touching any canvas backing store.
 * A canvas resize invalidates layout even when CSS fixes its displayed size. */
type Paint = (width: number, height: number, ink: string) => void;

const pending = new Map<HTMLCanvasElement, { readInk: () => string; paint: Paint }>();
let frame: number | undefined;

function flush() {
    frame = undefined;
    const batch = Array.from(pending, ([canvas, { readInk, paint }]) => {
        const { width, height } = canvas.getBoundingClientRect();
        return { canvas, ink: readInk(), width: Math.round(width), height: Math.round(height), paint };
    });
    pending.clear();
    // CSS resolves colour functions and local variables for the entire batch in one style pass.
    for (const { canvas, ink } of batch) canvas.style.color = ink;
    for (const item of batch) item.ink = getComputedStyle(item.canvas).color || item.ink;
    for (const { width, height, paint, ink } of batch) {
        if (width && height) paint(width, height, ink);
    }
}

export function paintCanvas(canvas: HTMLCanvasElement, readInk: () => string, paint: Paint) {
    pending.set(canvas, { readInk, paint });
    frame ??= requestAnimationFrame(flush);
}

export function cancelCanvas(canvas: HTMLCanvasElement) {
    if (pending.delete(canvas) && !pending.size && frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
    }
}
