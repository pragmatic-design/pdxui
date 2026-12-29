import type { KnowledgeRoute } from '../knowledge-graph/types';

export type Position = Readonly<{ x: number; y: number; z: number }>;

const origin = { x: 0, y: 0, z: 0 };
const turn = Math.PI * (3 - Math.sqrt(5));

/** Breadth-first shells. A new snapshot keeps the exact position of every surviving ID. */
export function arrangeSpace(data: KnowledgeRoute, focus?: string, saved?: ReadonlyMap<string, Position>) {
    const points = new Map<string, Position>();
    const adjacent = new Map<string, string[]>();
    const occupied = new Set<string>();
    let radius = 48;
    function cell({ x, y, z }: Position) {
        return Math.round(x / 20) + ':' + Math.round(y / 20) + ':' + Math.round(z / 20);
    }
    function keep(id: string, p: Position) {
        points.set(id, p);
        occupied.add(cell(p));
        radius = Math.max(radius, Math.hypot(p.x, p.y, p.z));
    }
    for (const { id } of data.nodes) {
        adjacent.set(id, []);
        const previous = saved?.get(id);
        if (previous) keep(id, previous);
    }
    const root = focus && adjacent.has(focus) ? focus : data.nodes[0]?.id;
    if (root === undefined || points.size === data.nodes.length) return { points, radius };
    for (const { from, to } of data.links) {
        if (from === to || !adjacent.has(from) || !adjacent.has(to)) continue;
        adjacent.get(from)!.push(to);
        adjacent.get(to)!.push(from);
    }
    if (!points.has(root) && !occupied.has(cell(origin))) keep(root, origin);
    const queue = [root];
    const parent = new Map<string, string>();
    const seen = new Set(queue);
    let first = 0, last = 1, distance = 0;
    while (first < last) {
        for (let i = first; i < last; i++) {
            for (const id of adjacent.get(queue[i])!) {
                if (!seen.has(id)) { parent.set(id, queue[i]); queue.push(id); seen.add(id); }
            }
        }
        // Unconnected records remain reachable on a separate shell.
        if (queue.length === last && seen.size < data.nodes.length) {
            for (const { id } of data.nodes) {
                if (!seen.has(id)) { queue.push(id); seen.add(id); }
            }
        }
        const start = first === 0 && !points.has(root) ? 0 : last;
        const count = queue.length - start;
        distance = Math.max(distance + 98, 21 * Math.sqrt(count));
        for (let i = 0; i < count; i++) {
            const id = queue[start + i];
            if (points.has(id)) continue;
            const depth = count > 10 ? (2 * i + 1) / count - 1 : 0.48 * Math.cos(turn * (i + start));
            const plane = Math.sqrt(1 - depth * depth);
            // Fan a short branch outwards from its parent instead of
            // drawing its citations across the middle of the scene.
            const source = points.get(parent.get(id) ?? '');
            const angle = count > 10 ? i * turn : source && (source.x || source.y)
                ? Math.atan2(source.y, source.x) + 0.22 * (i % 2 ? -1 : 1)
                : i * 2 * Math.PI / count + start * 0.53;
            let p: Position;
            for (let attempt = 0; ; attempt++) {
                const r = distance + Math.floor(attempt / 8) * 40;
                const a = angle + attempt * turn;
                p = { x: r * plane * Math.cos(a), y: r * plane * Math.sin(a), z: r * depth };
                if (!occupied.has(cell(p))) break;
            }
            keep(id, p);
        }
        first = last;
        last = queue.length;
    }
    return { points, radius };
}

type CameraState = { target: Position; yaw: number; pitch: number; scale: number; dx: number; dy: number; radius: number };

function initial(radius: number): CameraState {
    return { target: origin, yaw: 0, pitch: 0, scale: 1, dx: 0, dy: 0, radius };
}

/** Column-major perspective transform shared by the GPU, HTML labels and pointer picking. */
export function createCamera() {
    const matrix = new Float32Array(16);
    let width = 1, height = 1, state = initial(1);
    function rebuild() {
        const { yaw, pitch, scale, dx, dy, radius } = state;
        const c = Math.cos(yaw), s = Math.sin(yaw), u = Math.cos(pitch), v = Math.sin(pitch);
        const d = radius * 3.5;
        const size = Math.min(width, height);
        const focal = Math.max(1, size * 0.5 - Math.min(50, size * 0.2)) * Math.sqrt(d * d - radius * radius) * scale / radius;
        function column(i: number, x: number, y: number, z: number) {
            const w = (i === 12 ? d : 0) - z;
            matrix[i] = 2 * (x * focal + dx * w) / width;
            matrix[i + 1] = 2 * (y * focal - dy * w) / height;
            matrix[i + 2] = w - (i === 12 ? d * 0.65 : 0);
            matrix[i + 3] = w;
        }
        column(0, c, s * v, -s * u);
        column(4, 0, u, v);
        column(8, s, -c * v, c * u);
        column(12, 0, 0, 0);
    }
    function project(point: Position) {
        // Subtract before projecting to avoid cancellation at high magnification.
        const { target } = state;
        const x = point.x - target.x, y = point.y - target.y, z = point.z - target.z;
        const m = matrix;
        const depth = x * m[3] + y * m[7] + z * m[11] + m[15];
        return {
            x: (1 + (x * m[0] + y * m[4] + z * m[8] + m[12]) / depth) * width / 2,
            y: (1 - (x * m[1] + y * m[5] + z * m[9] + m[13]) / depth) * height / 2,
            depth,
        };
    }
    rebuild();
    return {
        matrix, project, get target() { return state.target; },
        snapshot: () => ({ ...state }),
        restore(saved: CameraState) { state = { ...saved }; rebuild(); },
        resize(w: number, h: number) {
            if (!(w > 0 && h > 0 && Number.isFinite(w + h))) return;
            width = w;
            height = h;
            rebuild();
        },
        fit(radius: number) { state = initial(Math.max(1, radius)); rebuild(); },
        centre(target: Position) {
            state.target = target;
            state.dx = state.dy = 0;
            rebuild();
        },
        orbit(yaw: number, pitch: number) {
            if (!Number.isFinite(yaw + pitch)) return;
            state.yaw = (state.yaw + yaw) % (2 * Math.PI);
            state.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, state.pitch + pitch));
            rebuild();
        },
        pan(dx: number, dy: number) {
            if (!Number.isFinite(dx + dy)) return;
            state.dx += dx;
            state.dy += dy;
            rebuild();
        },
        zoom(factor: number, x = width / 2, y = height / 2) {
            if (!(factor > 0 && Number.isFinite(factor + x + y))) return;
            const scale = Math.max(0.125, Math.min(32, state.scale * factor));
            const k = scale / state.scale;
            state.dx = state.dx * k + (x - width / 2) * (1 - k);
            state.dy = state.dy * k + (y - height / 2) * (1 - k);
            state.scale = scale;
            rebuild();
        },
    };
}

export function pickNote(camera: ReturnType<typeof createCamera>, points: ReadonlyMap<string, Position>,
    x: number, y: number, radius: number) {
    let best: string | null = null, distance = radius * radius, depth = Infinity;
    for (const [id, point] of points) {
        const screen = camera.project(point);
        const delta = (x - screen.x) ** 2 + (y - screen.y) ** 2;
        if (screen.depth > 0 && (delta < distance || delta === distance && screen.depth < depth)) {
            distance = delta;
            depth = screen.depth;
            best = id;
        }
    }
    return best;
}
