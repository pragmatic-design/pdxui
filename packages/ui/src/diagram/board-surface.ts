import { svgPoint } from '../drawing/drag';
import type { Point } from '../drawing/geometry';
import { inkPoints, validImage } from './board-values';
import type { Whiteboard } from './board';
import type { DiagramView } from './view';
import type { DiagramNode } from './document';
import { attachDiagramEditor, type DiagramEditorOptions, type DiagramSurface, type DiagramTool } from './interaction';
import { svgElements } from './renderer';

export interface WhiteboardOptions extends Omit<DiagramEditorOptions, 'renderNode'> {
    /** Accessible name of the inline text editor. */
    editLabel: string;
    /** On narrow hosts, start on the first frame if fitting the whole document makes text too small. */
    compactBelow?: number;
}

export interface WhiteboardSurface extends DiagramSurface {
    /** Convert a client coordinate to the same units as the document, including pan and zoom. */
    point(event: MouseEvent): Point | undefined;
    /** Edit an unlocked item's text or accessible name. Defaults to the first selected item. */
    edit(id?: string): void;
    /** Frame the requested item or cycle through the visible sections in document order. */
    focusItem(id: string): void;
    nextSection(): void;
}

function render(host: HTMLElement) {
    const element = svgElements(host);
    return (group: SVGGElement, node: DiagramNode, paintShape: (group: SVGGElement, node: DiagramNode) => void) => {
        const { data, label, width, height } = node;
        const kind = data?.board;
        if (kind === 'image' && validImage(data?.src)) {
            group.append(element('image', { width, height, href: data.src, preserveAspectRatio: 'xMidYMid meet' }));
        } else if (kind === 'ink') {
            // A pasted diagram may contain unrelated application data. Never interpret it as SVG markup.
            let points: string;
            try { points = inkPoints(data?.points); }
            catch { return paintShape(group, node); }
            group.append(element('polyline', {
                points, transform: 'scale(' + width + ' ' + height + ')', 'vector-effect': 'non-scaling-stroke',
                fill: 'none', stroke: 'var(--pdx-color-primary-ink, currentColor)', 'stroke-width': 3,
                'stroke-linecap': 'round', 'stroke-linejoin': 'round',
            }));
        } else if (kind === 'note' || kind === 'text') {
            const note = kind === 'note';
            const tone = data?.tone === 'info' || data?.tone === 'success' || data?.tone === 'primary' ? data.tone : 'warning';
            const ink = 'var(--pdx-color-' + tone + '-ink, currentColor)';
            if (note) {
                group.append(element('rect', {
                    width, height, rx: 5, fill: 'var(--pdx-color-' + tone + '-soft, var(--pdx-color-surface, white))',
                    stroke: ink, 'stroke-opacity': 0.4,
                }));
                group.append(element('rect', { x: 12, y: 10, width: 26, height: 4, rx: 2, fill: ink }));
            } else group.append(element('rect', { width, height, fill: 'transparent' }));
            const box = element('foreignObject', { width, height, 'pointer-events': 'none' });
            const text = host.ownerDocument.createElement('div');
            Object.assign(text.style, {
                boxSizing: 'border-box', width: '100%', height: '100%', overflow: 'hidden',
                padding: note ? '23px 12px 8px' : '4px', color: note ? ink : 'currentColor',
                fontSize: note ? '16px' : '21px', fontWeight: note ? '550' : '650',
                lineHeight: '1.28', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
            });
            text.dir = 'auto';
            text.textContent = label;
            box.append(text);
            group.append(box);
        } else paintShape(group, node);
    };
}

/** A local, pannable surface. Tools are opt-in and share a single editor and undo stack. */
export function attachWhiteboard(host: HTMLElement, board: Whiteboard, options: WhiteboardOptions): WhiteboardSurface {
    let edit: WhiteboardSurface['edit'];
    let camera: DiagramView;
    let groups: ReadonlyMap<string, SVGGElement>;
    let section: string | undefined;
    function focusItem(id: string) {
        const node = camera.graph.nodes.find(n => n.id === id);
        if (!node) return;
        const { x, y, width, height } = camera.scene.node(id);
        camera.viewport = { x: x - 14, y: y - 14, width: width + 28, height: height + 28 };
        if (node.shape === 'frame') section = id;
    }
    function nextSection() {
        const frames = camera.graph.nodes.filter(n => n.shape === 'frame');
        if (frames.length) focusItem(frames[(frames.findIndex(n => n.id === section) + 1) % frames.length].id);
    }
    const editing: DiagramTool = ({ view, groups: current }) => {
        groups = current;
        // A board keeps its camera across structural edits, including the first mark and Undo.
        const previous = camera?.viewport;
        camera = view;
        const { svg, graph, scene } = view;
        // A blank board needs room for a stroke even after Fit or Home on the minimap.
        if (!graph.nodes.length) {
            view.fit = () => {
                const width = svg.clientWidth || 640;
                const height = svg.clientHeight || 400;
                view.viewport = { x: -width / 2, y: -height / 2, width, height };
            };
            if (!previous) view.fit();
        }
        if (previous && previous !== view.viewport) view.viewport = previous; // Fit is explicit after the first mount.
        const controller = new AbortController();
        const listen = { signal: controller.signal };
        let close: ((save: boolean) => void) | undefined;

        edit = (id = board.selection()[0]) => {
            if (!id || !groups.has(id) || !graph.canEdit(id) || close) return;
            const node = graph.nodes.find(n => n.id === id)!;
            const { x, y, width, height } = scene.node(id);
            const { data } = node;
            const note = data?.board === 'note';
            const text = data?.board === 'text';
            // Keep the editor in document units so zoom and IME updates never replace the textarea.
            const el = svgElements(svg)('foreignObject', { width, height });
            let draftHeight = height;
            const input = host.ownerDocument.createElement('textarea');
            input.setAttribute('aria-label', options.editLabel);
            input.value = node.label;
            input.dir = 'auto';
            Object.assign(input.style, {
                boxSizing: 'border-box', width: '100%', height: '100%', padding: note ? '23px 12px 8px' : '4px', resize: 'none',
                background: 'var(--pdx-color-surface, Canvas)', color: 'var(--pdx-color-text, CanvasText)',
                overflow: 'hidden', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap',
                border: '0', outlineOffset: '-2px', outline: '2px solid var(--pdx-color-primary-ink, currentColor)', borderRadius: '5px',
                font: 'inherit', fontSize: text ? '21px' : '16px', fontWeight: text ? '650' : '550', lineHeight: '1.28', userSelect: 'text',
            });
            // At extreme zoom keep the live editor legible, with the same line breaks.
            // Reposition in place so changing the camera does not interrupt composition.
            function position() {
                const m = svg.getCTM();
                if (!m?.a) return;
                const w = svg.clientWidth, h = svg.clientHeight;
                const scale = m.a >= 0.97 && m.a <= 1.8 && width * m.a <= w ? m.a : 1;
                function clamp(start: number, offset: number, span: number, available: number) {
                    return (Math.max(0, Math.min(start * m!.a + offset, available - span * scale)) - offset) / m!.a;
                }
                const left = clamp(x, m.e, width, w), top = clamp(y, m.f, draftHeight, h);
                el.setAttribute('transform', 'translate(' + left + ' ' + top + ') scale(' + scale / m.a + ')');
                el.setAttribute('width', String(Math.min(width, w / scale)));
                el.setAttribute('height', String(Math.min(draftHeight, h / scale)));
                input.style.overflow = draftHeight * scale > h || (!text && !note) ? 'auto' : 'hidden';
            }
            const resize = new ResizeObserver(position);
            const zoom = new MutationObserver(position);
            resize.observe(svg);
            zoom.observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
            position();
            const finish = (save: boolean, focus = false) => {
                if (!close) return;
                close = undefined;
                resize.disconnect();
                zoom.disconnect();
                input.oninput = null;
                input.onblur = null;
                el.remove();
                if (save && input.value.trim()) board.rename(id, input.value, draftHeight);
                if (focus) groups.get(id)?.focus({ preventScroll: true });
            };
            close = finish;
            if (note || text) input.oninput = () => {
                el.setAttribute('height', String(height));
                draftHeight = Math.max(height, input.scrollHeight);
                position();
            };
            else input.style.overflow = 'auto';
            input.onblur = () => finish(true);
            input.onkeydown = e => {
                e.stopPropagation();
                if (e.isComposing) return;
                if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
                    e.preventDefault();
                    finish(e.key === 'Enter', true);
                }
            };
            el.append(input);
            svg.append(el);
            input.focus({ preventScroll: true });
            input.select();
        };
        function target(e: Event) {
            return e.target instanceof Element ? e.target.closest<SVGGElement>('[data-node]')?.dataset.node : undefined;
        }
        // Pointer capture sends the browser's subsequent double click to the root SVG.
        let pressed: string | undefined;
        svg.addEventListener('pointerdown', e => { pressed = target(e); }, listen);
        svg.addEventListener('dblclick', e => {
            const id = e.target === svg ? pressed : target(e);
            if (id) edit(id);
        }, listen);
        svg.addEventListener('keydown', e => {
            if (e.key !== 'F2') return;
            const id = target(e);
            if (id) { e.preventDefault(); edit(id); }
        }, listen);
        return () => { controller.abort(); close?.(false); };
    };
    const surface = attachDiagramEditor(host, board, {
        ...options, renderNode: render(host), tools: [editing, ...options.tools ?? []],
    });
    const dispose = surface.dispose;
    let observer: ResizeObserver | undefined;
    if (options.compactBelow) {
        let compact = false;
        let automatic: { frame: string | null; previous: DiagramView['viewport'] } | undefined;
        const frame = () => camera.svg.getAttribute('viewBox');
        observer = new ResizeObserver(([entry]) => {
            const width = entry.contentRect.width;
            if (!width) return;
            const narrow = width < options.compactBelow!;
            if (narrow && !compact && camera.viewport.width > width) {
                const first = camera.graph.nodes.find(n => n.shape === 'frame');
                if (first) {
                    const previous = camera.viewport;
                    focusItem(first.id);
                    automatic = { previous, frame: frame() };
                }
            } else if (!narrow && automatic) {
                // A manual pan, zoom or section choice takes precedence over automatic framing.
                if (frame() === automatic.frame) camera.viewport = automatic.previous;
                automatic = undefined;
            }
            compact = narrow;
        });
        observer.observe(host);
    }
    return Object.assign(surface, {
        edit: (id?: string) => edit(id), point: (e: MouseEvent) => svgPoint(surface.svg, e),
        focusItem, nextSection,
        dispose() { observer?.disconnect(); dispose(); },
    });
}
