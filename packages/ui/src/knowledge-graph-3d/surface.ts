import type { KnowledgeNode, KnowledgeRoute } from '../knowledge-graph/types';
import { arrangeSpace, createCamera, pickNote } from './space';
import { createSpaceRenderer } from './renderer';
import { navigateSpace } from './gestures';
import { spatialText } from './space-strings';
import handIcon from '../icon/pragmatic/hand';

// High-luminance point colours for the dark projection plane, independent of the page theme.
const tones = [[0.35, 0.79, 1], [1, 0.73, 0.28], [0.41, 0.95, 0.74], [0.8, 0.62, 1], [1, 0.52, 0.67]];
function tone(note: KnowledgeNode) {
    const color = note.appearance3d?.color;
    if (color && /^#[0-9a-f]{6}$/i.test(color)) {
        const rgb = parseInt(color.slice(1), 16);
        return [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255];
    }
    let code = 0;
    for (const c of note.group || note.type || '') code = (code * 31 + c.charCodeAt(0)) % tones.length;
    return tones[code];
}

export function attachNoteMap(host: HTMLElement, label: string, choose: (id: string) => void, fail: (error: unknown) => void) {
    const doc = host.ownerDocument;
    const win = doc.defaultView!;
    const events = new AbortController();
    const listen = { signal: events.signal };
    const camera = createCamera();
    const root = doc.createElement('div');
    root.className = 'pdx-space';
    const tools = doc.createElement('div');
    tools.className = 'pdx-space-tools';
    const pan = doc.createElement('button');
    pan.type = 'button';
    pan.dataset.command = 'pan';
    pan.setAttribute('aria-pressed', 'false');
    pan.innerHTML = handIcon;
    pan.append(spatialText('hand'));
    const hint = doc.createElement('span');
    hint.textContent = spatialText('hint');
    tools.append(pan, hint);
    const plane = doc.createElement('div');
    plane.className = 'pdx-space-plane';
    const canvas = doc.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'group');
    canvas.setAttribute('aria-label', label);
    canvas.setAttribute('aria-description', spatialText('keys'));
    plane.append(canvas);
    root.append(tools, plane);
    const gpu = createSpaceRenderer(canvas);
    host.replaceChildren(root);
    let frame = 0, width = 0, height = 0, visible = true, dirty = true;
    let data: KnowledgeRoute = { nodes: [], links: [] };
    let scene = arrangeSpace(data);
    let selected: string | null = null, path: KnowledgeRoute | null = null;
    const labels = new Map<string, HTMLButtonElement>();
    const sizes = new Map<string, number>();
    function redraw() {
        if (frame || !visible || !width || !height || doc.hidden || events.signal.aborted) return;
        frame = win.requestAnimationFrame(render);
    }
    function stop() {
        if (frame) win.cancelAnimationFrame(frame);
        frame = 0;
    }
    function prepare() {
        const route = new Set(path?.nodes.map(n => n.id));
        const trail = new Set(path?.links.map(n => n.id));
        const compact = data.nodes.length > 12;
        const live = new Set<string>();
        const nodes = gpu.nodes.begin(data.nodes.length);
        const links = gpu.links.begin(data.links.length);
        sizes.clear();
        let i = 0;
        for (const note of data.nodes) {
            const id = note.id;
            const p = scene.points.get(id)!;
            const chosen = id === selected;
            const { radius, shape } = note.appearance3d ?? {};
            const r = radius !== undefined && Number.isFinite(radius) ? Math.min(16, Math.max(3, radius))
                : chosen ? 12 : route.has(id) ? 10 : compact ? 4 : 9;
            sizes.set(id, r);
            nodes[i] = p.x;
            nodes[i + 1] = p.y;
            nodes[i + 2] = p.z;
            nodes[i + 3] = r;
            // Nodes can use the second endpoint slot of the shared instance layout.
            nodes[i + 4] = shape === 'diamond' ? 1 : shape === 'square' ? 2
                : shape === 'point' ? 3 : shape === 'star' ? 4 : shape === 'glow' ? 5 : 0;
            nodes.set(tone(note), i + 8);
            nodes[i + 11] = chosen ? 1 : route.has(id) ? 0.82 : 0.67;
            i += 12;
            if (compact && !chosen && (!route.has(id) || live.size >= 11)) continue;
            live.add(id);
            let caption = labels.get(id);
            if (!caption) {
                caption = doc.createElement('button');
                caption.type = 'button';
                caption.dataset.note = id;
                caption.tabIndex = -1;
                caption.onclick = () => choose(id);
                plane.append(caption);
                labels.set(id, caption);
            }
            caption.setAttribute('aria-pressed', String(chosen));
            if (caption.textContent !== note.label) caption.textContent = note.label;
            caption.title = note.label;
        }
        for (const [id, caption] of labels) {
            if (!live.has(id)) { caption.remove(); labels.delete(id); }
        }
        i = 0;
        for (const edge of data.links) {
            const from = scene.points.get(edge.from)!;
            const to = scene.points.get(edge.to)!;
            const onPath = trail.has(edge.id);
            const near = edge.from === selected || edge.to === selected;
            links[i] = from.x;
            links[i + 1] = from.y;
            links[i + 2] = from.z;
            links[i + 3] = sizes.get(edge.from)! + 3;
            links[i + 4] = to.x;
            links[i + 5] = to.y;
            links[i + 6] = to.z;
            links[i + 7] = sizes.get(edge.to)! + 3;
            links.set(onPath ? tones[1] : edge.kind === 'provenance' ? tones[0] : edge.kind === 'similarity' ? tones[3] : tones[2], i + 8);
            const opacity = onPath ? 1 : near ? 0.9 : compact ? 0.21 : 0.65;
            // Sign controls dashes, an offset of one suppresses the arrow independently.
            const strength = edge.directed === false ? opacity + 1 : opacity;
            links[i + 11] = edge.kind === 'similarity' ? -strength : strength;
            i += 12;
        }
        gpu.nodes.upload();
        gpu.links.upload();
        dirty = false;
        measure = true;
    }
    type Box = { x: number; y: number; w: number; h: number };
    function measureCaption([id, caption]: [string, HTMLButtonElement]) {
        const w = caption.offsetWidth, h = caption.offsetHeight;
        const r = sizes.get(id)! + 5, gap = r + 3;
        const left = -w - gap, top = -h - gap;
        // Flat x/y pairs in placement order. Their offsets only depend on the
        // label and marker sizes, never on the camera or the other labels.
        const offsets = [
            -w / 2, gap, gap, -h / 2, left, -h / 2, -w / 2, top,
            gap / 2, gap, -w - gap / 2, gap, gap / 2, top, -w - gap / 2, top,
            gap, -h / 4, left, -h / 4, gap, -h * 0.75, left, -h * 0.75,
            gap, 0, left, 0, gap, -h, left, -h,
            -w * 0.75, gap, -w / 4, gap, -w * 0.75, top, -w / 4, top,
            -w / 2, gap + h, -w / 2, top - h,
            gap, gap + h, left, gap + h, gap, top - h, left, top - h,
        ];
        return { caption, w, h, r, offsets, point: scene.points.get(id)!, chosen: id === selected };
    }
    let measured: ReturnType<typeof measureCaption>[] = [];
    let measure = true;
    function captions() {
        if (measure) {
            for (const caption of labels.values()) caption.hidden = false;
            measured = Array.from(labels, measureCaption);
            measure = false;
        }
        const occupied: Box[] = [];
        const anchors = measured.map(label => {
            const p = camera.project(label.point);
            const r = label.r;
            occupied.push({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 });
            return { label, p };
        });
        anchors.sort((a, b) => Number(b.label.chosen) - Number(a.label.chosen) || a.p.depth - b.p.depth);
        for (const { label, p } of anchors) {
            const { caption, w, h, offsets } = label;
            let placed = false;
            if (p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height && p.depth > 0) {
                for (let i = 0; i < offsets.length; i += 2) {
                    const x = Math.round(Math.max(1, Math.min(width - w - 1, p.x + offsets[i])));
                    const y = Math.round(p.y + offsets[i + 1]);
                    if (y < 0 || y + h > height) continue;
                    if (occupied.some(b => x < b.x + b.w + 1 && x + w + 1 > b.x && y < b.y + b.h + 1 && y + h + 1 > b.y)) continue;
                    occupied.push({ x, y, w, h });
                    caption.style.transform = 'translate(' + x + 'px,' + y + 'px)';
                    placed = true;
                    break;
                }
            }
            caption.hidden = !placed;
        }
    }
    function render() {
        frame = 0;
        if (dirty) prepare();
        gpu.draw(camera, width, height);
        captions();
    }
    function fit() {
        camera.fit(scene.radius);
        redraw();
    }
    const observer = new win.ResizeObserver(entries => {
        const rect = entries[0].contentRect;
        width = rect.width;
        height = rect.height;
        if (!width || !height) return stop();
        const scale = Math.min(2, win.devicePixelRatio || 1, 4096 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        measure = true;
        camera.resize(width, height);
        redraw();
    });
    observer.observe(plane);
    const onScreen = new win.IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) redraw();
        else stop();
    });
    onScreen.observe(plane);
    doc.addEventListener('visibilitychange', () => doc.hidden ? stop() : redraw(), listen);
    canvas.addEventListener('webglcontextlost', () => {
        stop();
        fail(new Error('knowledge.context-lost'));
    }, listen);
    navigateSpace(canvas, camera, redraw, (x, y) => {
        const id = pickNote(camera, scene.points, x, y, 16);
        if (id !== null) choose(id);
    }, fit, pan, events.signal);
    return {
        update(next: KnowledgeRoute, focus?: string, reset = false) {
            const initial = !scene.points.size;
            data = next;
            scene = arrangeSpace(data, focus, reset ? undefined : scene.points);
            if (initial || reset) camera.fit(scene.radius);
            dirty = true;
            redraw();
        },
        highlight(id: string | null, route: KnowledgeRoute | null) {
            if (id === selected && route === path) return;
            selected = id;
            path = route;
            dirty = true;
            redraw();
        },
        centre(id: string) {
            const p = scene.points.get(id);
            if (p) { camera.centre(p); redraw(); }
        },
        zoom(factor: number) { camera.zoom(factor); redraw(); },
        fit,
        dispose() {
            stop();
            events.abort();
            observer.disconnect();
            onScreen.disconnect();
            gpu.release();
            root.remove();
        },
    };
}
