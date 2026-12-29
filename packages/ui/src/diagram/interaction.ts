import { effect, untracked } from '@pdxui/core';
import { attachDrawingDrag, checkStep, svgNode, svgPoint } from '../drawing/drag';
import type { Point } from '../drawing/geometry';
import type { DiagramDocument, DiagramLink, DiagramNode } from './document';
import type { DiagramEditor } from './editor';
import type { DiagramView, DiagramViewOptions } from './view';
import { diagramWheel, revealDiagramNode } from './camera';
import { sessions } from './layout';
import { center, renderer, type DiagramElements } from './renderer';

/** Release listeners before a structural edit or unmount. When rebinding is true,
 * the same tool runs again immediately and may reuse its own SVG overlay. */
export type DiagramTool = (context: {
    groups: ReadonlyMap<string, SVGGElement>;
    paths: ReadonlyMap<string, SVGPathElement>;
    labels: ReadonlyMap<string, SVGTextElement>;
    render(node: DiagramNode): SVGGElement;
    editor: DiagramEditor;
    view: DiagramView;
    step?: number;
}) => (rebinding?: boolean) => void;

export interface DiagramEditorOptions extends DiagramViewOptions {
    /** Optional scene tools such as diagramResize(). */
    tools?: readonly DiagramTool[];
    /** Grid spacing for dragging and keyboard nudges, in document units. */
    step?: number;
    /** Toggle membership on tap. Dragging a selected node still moves the whole selection. */
    multiple?(): boolean;
}

export interface DiagramSurface {
    /** The SVG stays mounted for the lifetime of this surface. */
    readonly svg: SVGSVGElement;
    fit(): void;
    zoom(factor: number, at?: Point): void;
    pan(dx: number, dy: number): void;
    /** Point under the centre of the viewport, in document units. */
    center(): Point;
    /** Select a context-menu target, retaining an existing selection that contains it. */
    target(element: Element): string | undefined;
    dispose(): void;
}

/** Attach an editor to a dedicated host. Commands and history outlive a detached surface. */
export function attachDiagramEditor(host: HTMLElement, editor: DiagramEditor, options: DiagramEditorOptions): DiagramSurface {
    checkStep(options.step);
    let view: DiagramView;
    let current: DiagramDocument;
    let revision: object | undefined;
    let detach: ((rebinding?: boolean) => void) | undefined;
    let parts: DiagramElements & { render(node: DiagramNode): SVGGElement };
    let selected = new Set<string>();

    function idOf(el: EventTarget | null) {
        const id = svgNode(el, view.svg);
        if (id && view.graph.canEdit(id)) return id;
    }
    function choose(id: string, multiple: boolean, defer = false) {
        const ids = editor.selection();
        if (!ids.includes(id)) editor.select(multiple ? [...ids, id] : [id]);
        else if (multiple) {
            if (defer) return true;
            editor.select(ids.filter(key => key !== id));
        }
    }
    function setPressed(id: string, pressed: boolean) {
        const button = parts.groups.get(id);
        if (!button) return;
        button.setAttribute('aria-pressed', String(pressed));
        button.style.outline = pressed ? '2px dashed var(--pdx-color-primary-ink, currentColor)' : '';
        button.style.outlineOffset = pressed ? '3px' : '';
    }
    function reflect(ids: readonly string[]) {
        for (const id of ids) if (!selected.delete(id)) setPressed(id, true);
        for (const id of selected) setPressed(id, false);
        selected = new Set(ids);
    }

    function bind() {
        // A structural edit changes the scene, not the surface.
        const { svg, scene, graph } = view;
        const controller = new AbortController();
        const listen = { signal: controller.signal };
        reflect(editor.selection());
        // Keyboard movement can cross the clipped SVG edge in one large Shift step.
        let anchor: { toggle?: boolean; keyboard: boolean; node: ReturnType<typeof scene.node>; selection: readonly string[] };
        const stopDrag = attachDrawingDrag(svg, scene, {
            step: options.step,
            group(id, event) {
                if (!graph.canEdit(id)) return [];
                const pointer = event.type === 'pointerdown';
                const multiple = pointer && (event.shiftKey || event.ctrlKey || event.metaKey || !!options.multiple?.());
                // Wait for release before removing a member. It may be the handle for a group drag.
                const toggle = choose(id, multiple, true);
                anchor = { toggle, keyboard: !pointer, node: scene.node(id), selection: editor.selection() };
                return editor.movable();
            },
            tap() {
                if (anchor.toggle && editor.selection() === anchor.selection) choose(anchor.node.id, true);
            },
            commit(entry) {
                // Commit positions to the model. Never retain a detached SVG in the undo stack.
                if (editor.selection() !== anchor.selection) return entry.undo();
                const { id, x, y } = anchor.node;
                const node = scene.node(id);
                editor.move(node.x - x, node.y - y);
                if (anchor.keyboard) revealDiagramNode(view, id);
            },
        });
        svg.addEventListener('keydown', e => {
            if (e.defaultPrevented || e.altKey) return;
            const key = e.key.toLowerCase();
            const id = idOf(e.target);
            if (e.ctrlKey || e.metaKey) {
                if (key === 'y' || (key === 'z' && e.shiftKey)) editor.history.redo();
                else if (key === 'z') editor.history.undo();
                else if (key === 'd') editor.duplicate();
                else if (key === 'a') editor.select(parts.groups.keys());
                else return;
            } else if (key === 'escape') editor.select([]);
            else if (key === 'delete' || key === 'backspace') editor.remove();
            else if (id && (key === ' ' || key === 'enter')) choose(id, true);
            else return;
            e.preventDefault();
        }, listen);

        // A blank drag pans. A plain wheel or a touch on the background still scrolls the page.
        let pan: { id: number; start: DOMPoint; inverse: DOMMatrix; x: number; y: number } | undefined;
        svg.addEventListener('pointerdown', e => {
            if (e.button || !e.isPrimary || e.target !== svg || pan || e.pointerType === 'touch') return;
            const inverse = svg.getScreenCTM()?.inverse();
            if (!inverse) return;
            const start = svgPoint(svg, e, inverse);
            if (!start) return;
            svg.setPointerCapture(e.pointerId);
            pan = { id: e.pointerId, start, inverse, x: 0, y: 0 };
        }, listen);
        svg.addEventListener('pointermove', e => {
            if (e.pointerId !== pan?.id) return;
            const p = svgPoint(svg, e, pan.inverse);
            if (!p) return;
            const x = pan.start.x - p.x, y = pan.start.y - p.y;
            view.pan(x - pan.x, y - pan.y);
            pan.x = x;
            pan.y = y;
        }, listen);
        svg.addEventListener('pointerup', e => {
            if (e.pointerId !== pan?.id) return;
            if (!pan.x && !pan.y) editor.select([]);
            pan = undefined;
        }, listen);
        for (const type of ['pointercancel', 'lostpointercapture'] as const) {
            svg.addEventListener(type, e => {
                if (pan?.id !== e.pointerId) return;
                view.pan(-pan.x, -pan.y);
                pan = undefined;
            }, listen);
        }
        diagramWheel(view, controller.signal, () => !!pan);
        const cleanups = options.tools?.map(tool => tool({ ...parts, editor, view, step: options.step }));
        return (rebinding?: boolean) => {
            controller.abort();
            stopDrag();
            cleanups?.forEach(stop => stop(rebinding));
        };
    }

    // Retain only the current frame. The undo stack contains models, never detached SVG subtrees.
    interface Connector { path: SVGPathElement; label?: SVGTextElement; from: string; to: string; arrow: DiagramLink['arrow']; route: DiagramLink['route']; stroke: DiagramLink['stroke'] }
    let paths = new Map<string, Connector>();
    let painted = new Set<SVGElement>();
    const draw = renderer(host, options, (svg, graph, node, link, caption, names) => {
        if (!current) {
            svg.tabIndex = 0;
            svg.style.display = 'block';
            svg.style.userSelect = 'none';
        }
        const lines = new Map<string, SVGPathElement>();
        const shapes = new Map<string, SVGGElement>();
        const previous = new Set(current?.nodes);
        const nextPaths = new Map<string, Connector>();
        const labels = new Map<string, SVGTextElement>();
        const order = new Set<SVGElement>();
        for (const edge of graph.links) {
            const { id, arrow, route, stroke } = edge;
            const prev = paths.get(id);
            const from = names.get(edge.from)!, to = names.get(edge.to)!;
            const parts = prev && prev.from === from && prev.to === to && prev.arrow === arrow && prev.route === route && prev.stroke === stroke &&
                prev.label?.textContent === edge.label ? prev :
                { from, to, arrow, route, stroke, path: link(edge), label: edge.label ? caption(edge) : undefined };
            nextPaths.set(id, parts);
            lines.set(id, parts.path);
            order.add(parts.path);
            if (parts.label) labels.set(id, parts.label);
        }
        for (const text of labels.values()) order.add(text);
        for (const n of graph.nodes) {
            let group = previous.has(n) ? parts.groups.get(n.id) : undefined;
            if (!group) {
                group = node(n);
                if (graph.canEdit(n.id)) {
                    selected.delete(n.id);
                    group.setAttribute('role', 'button');
                    group.tabIndex = 0;
                    group.setAttribute('aria-pressed', 'false');
                    group.style.cursor = 'grab';
                    for (const child of group.querySelectorAll<SVGElement>('*')) child.style.touchAction = 'none';
                }
            }
            shapes.set(n.id, group);
            order.add(group);
        }
        // Remove stale nodes before ordering survivors. Deleting the first node must not move all others.
        for (const child of painted) if (!order.has(child)) child.remove();
        painted = order;
        let cursor = svg.firstElementChild!.nextElementSibling;
        for (const child of order) {
            if (cursor === child) cursor = child.nextElementSibling;
            else svg.insertBefore(child, cursor);
        }
        paths = nextPaths;
        parts = { groups: shapes, paths: lines, labels, render: node };
        return parts;
    });

    function refresh(doc: DiagramDocument) {
        const next = sessions.get(editor.document)?.layout;
        if (next && next === revision) {
            for (let i = 0; i < doc.nodes.length; i++) {
                if (current.nodes[i] === doc.nodes[i]) continue;
                const { x, y, id } = doc.nodes[i];
                const box = view.scene.node(id);
                if (box.x === x && box.y === y) continue;
                const change = view.scene.begin([id]);
                change.preview(x - box.x, y - box.y);
                change.commit();
            }
            current = doc;
            return;
        }
        const active = host.querySelector(':focus');
        const focusId = active && idOf(active);
        detach?.(true);
        view = draw(doc, current?.nodes.length && doc.nodes.length ? view.viewport : undefined);
        revision = next;
        current = doc;
        detach = bind();
        if (active && !active.matches(':focus')) (parts.groups.get(focusId ?? '') ?? parts.groups.get(editor.selection()[0]) ?? view.svg).focus({ preventScroll: true });
    }

    const stopDocument = effect(() => {
        const doc = editor.document();
        untracked(() => refresh(doc));
    });
    const stopSelection = effect(() => reflect(editor.selection()));
    return {
        get svg() { return view.svg; },
        fit: () => view.fit(),
        zoom: (factor, at) => view.zoom(factor, at),
        pan: (dx, dy) => view.pan(dx, dy),
        center: () => center(view.viewport),
        target(element) {
            const id = idOf(element);
            if (id) choose(id, false);
            return id;
        },
        dispose() {
            stopDocument();
            stopSelection();
            detach?.();
            detach = undefined;
            view.svg.remove();
            for (const map of [parts.groups, parts.paths, parts.labels, painted, paths]) map.clear();
        },
    };
}
