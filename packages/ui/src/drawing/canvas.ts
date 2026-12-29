import { drawFrame, type Frame, type DrawingLine, type DrawingLink, type DrawingNode, type DrawingScene } from './scene';

export interface CanvasDrawingOptions {
    /** Paint one node in document units. The context is saved and restored around each callback. */
    node(ctx: CanvasRenderingContext2D, node: Readonly<DrawingNode>): void;
    /** Paint one connection. Links are behind all nodes. */
    link?(ctx: CanvasRenderingContext2D, line: DrawingLine): void;
    /** Maximum ink outside a box or a line's endpoints, in document units. Include strokes, arrowheads and shadows. */
    padding: number;
}

export interface CanvasDrawing extends DrawingScene {
    /** Repaint the entire scene, for example after changing the theme, backing size or view. */
    redraw(): void;
}

interface Area { left: number; top: number; right: number; bottom: number }
type Item = DrawingNode | DrawingLine;
interface LayerItem { value: Item; area: Area }

/** Bound the transformed ink in whole device pixels, with an extra pixel for antialiasing. */
function extent(item: Item, m: DOMMatrix, padding: number): Area {
    const node = 'width' in item;
    const x = node ? item.x : item.start.x;
    const y = node ? item.y : item.start.y;
    const w = node ? item.width : item.end.x - x;
    const h = node ? item.height : item.end.y - y;
    const left = m.a * x + m.c * y + m.e;
    const top = m.b * x + m.d * y + m.f;
    const dx = (Math.abs(m.a) + Math.abs(m.c)) * padding + 1;
    const dy = (Math.abs(m.b) + Math.abs(m.d)) * padding + 1;
    const ax = m.a * w, cx = m.c * h, by = m.b * w, dyh = m.d * h;
    return {
        left: Math.floor(left + Math.min(0, ax) + Math.min(0, cx) - dx),
        right: Math.ceil(left + Math.max(0, ax) + Math.max(0, cx) + dx),
        top: Math.floor(top + Math.min(0, by) + Math.min(0, dyh) - dy),
        bottom: Math.ceil(top + Math.max(0, by) + Math.max(0, dyh) + dy),
    };
}

function overlaps(a: Area, b: Area): boolean {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Draw to a dedicated transparent canvas. The current context transform maps document units to
 * backing pixels. Use the same scene for preview, cancellation and history as in drawSvg.
 */
export function drawCanvas(
    ctx: CanvasRenderingContext2D,
    nodes: readonly DrawingNode[],
    links: readonly DrawingLink[],
    options: CanvasDrawingOptions,
): CanvasDrawing {
    const { padding, node, link } = options;
    if (!Number.isFinite(padding) || padding < 0) throw new RangeError('PDX_DRAWING_PADDING');
    if (links.length && !link) throw new TypeError('PDX_DRAWING_MISSING_LINK_PAINTER');
    const scene = drawFrame(nodes, links, repaint);
    let matrix = ctx.getTransform();
    let width = ctx.canvas.width, height = ctx.canvas.height;
    const order: LayerItem[] = [];
    function layer(value: Item): [string, LayerItem] {
        const entry = { value, area: extent(value, matrix, padding) };
        order.push(entry);
        return [value.id, entry];
    }
    const lines = new Map(links.map(l => layer(scene.link(l.id))));
    const boxes = new Map(nodes.map(n => layer(scene.node(n.id))));

    let buffer: CanvasRenderingContext2D | undefined;
    function render(regions: Area[], full = false): void {
        if (!regions.length || !width || !height) return;
        const visible: LayerItem[] = [];
        let needsBuffer = false;
        for (const entry of order) {
            const a = entry.area;
            let touches = false, contained = false;
            for (const r of regions) {
                if (!overlaps(a, r)) continue;
                touches = true;
                if (a.left >= r.left && a.right <= r.right && a.top >= r.top && a.bottom <= r.bottom) {
                    contained = true;
                    break;
                }
            }
            if (!touches) continue;
            if (!contained) needsBuffer = true;
            visible.push(entry);
        }

        // A complex clip changes edge antialiasing in Chromium. If a neighbour crosses a
        // dirty boundary, rasterise without that clip and copy only the affected pixels.
        let target = ctx;
        let x = 0, y = 0;
        if (!full && needsBuffer) {
            let right = 0, bottom = 0;
            x = width;
            y = height;
            // Include the full extent of crossing neighbours. Cutting a diagonal in
            // the middle can change antialiasing even inside the repaint region.
            for (const { area } of visible) {
                x = Math.max(0, Math.min(x, area.left));
                y = Math.max(0, Math.min(y, area.top));
                right = Math.min(width, Math.max(right, area.right));
                bottom = Math.min(height, Math.max(bottom, area.bottom));
            }
            for (const r of regions) {
                x = Math.min(x, r.left);
                y = Math.min(y, r.top);
                right = Math.max(right, r.right);
                bottom = Math.max(bottom, r.bottom);
            }
            // Integer origins keep the same subpixel phase. Round the size up so moving
            // an endpoint by a few pixels does not reallocate the backing store each time.
            const w = Math.min(width, Math.ceil((right - x) / 64) * 64);
            const h = Math.min(height, Math.ceil((bottom - y) / 64) * 64);
            buffer ??= ctx.canvas.ownerDocument.createElement('canvas').getContext('2d') ?? undefined;
            if (!buffer) throw new Error('PDX_DRAWING_BUFFER');
            if (buffer.canvas.width < w || buffer.canvas.width > w * 2) buffer.canvas.width = w;
            if (buffer.canvas.height < h || buffer.canvas.height > h * 2) buffer.canvas.height = h;
            target = buffer;
        }
        target.save();
        try {
            target.resetTransform();
            for (const r of regions) target.clearRect(r.left - x, r.top - y, r.right - r.left, r.bottom - r.top);
            target.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e - x, matrix.f - y);
            for (const entry of visible) {
                target.save();
                try {
                    target.beginPath();
                    if ('width' in entry.value) node(target, entry.value);
                    else link!(target, entry.value);
                } finally {
                    target.restore();
                }
            }
        } finally {
            target.beginPath();
            target.restore();
        }
        if (target === ctx) return;
        ctx.save();
        try {
            ctx.resetTransform();
            for (const { left, top, right, bottom } of regions) {
                const w = right - left, h = bottom - top;
                ctx.clearRect(left, top, w, h);
                ctx.drawImage(target.canvas, left - x, top - y, w, h, left, top, w, h);
            }
        } finally {
            ctx.restore();
        }
    }

    function repaint(change?: Frame): void {
        const m = ctx.getTransform();
        const full = !change || width !== ctx.canvas.width || height !== ctx.canvas.height ||
            m.a !== matrix.a || m.b !== matrix.b || m.c !== matrix.c ||
            m.d !== matrix.d || m.e !== matrix.e || m.f !== matrix.f;
        matrix = m;
        width = ctx.canvas.width;
        height = ctx.canvas.height;
        const regions: Area[] = [];
        function invalidate(area: Area) {
            const left = Math.max(0, area.left), top = Math.max(0, area.top);
            const right = Math.min(width, area.right), bottom = Math.min(height, area.bottom);
            if (right > left && bottom > top) regions.push({ left, top, right, bottom });
        }
        function update(value: Item, entry: LayerItem) {
            entry.value = value;
            if (full) return;
            invalidate(entry.area);
            entry.area = extent(value, m, padding);
            invalidate(entry.area);
        }
        if (change) {
            for (const n of change.nodes) update(n, boxes.get(n.id)!);
            for (const l of change.links) update(l, lines.get(l.id)!);
        }
        if (full) {
            for (const entry of order) entry.area = extent(entry.value, m, padding);
            invalidate({ left: 0, top: 0, right: width, bottom: height });
        }
        render(regions, full);
    }

    render([{ left: 0, top: 0, right: width, bottom: height }], true);
    return { ...scene, redraw: () => repaint() };
}
