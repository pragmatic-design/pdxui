import { compileWorkflow, createWorkflowTimeline, WorkflowTraceError, type WorkflowEvent, type WorkflowTrace } from '../diagram/workflow';
import type { DiagramDocument } from '../diagram/document';
import { attachDiagramTouch, drawDiagram, type DiagramViewOptions } from '../diagram/view';
import { diagramWheel, revealDiagramNode } from '../diagram/camera';

function open(input: DiagramDocument | string) {
    const plan = compileWorkflow(input);
    if (plan.issues.length) throw Object.assign(new WorkflowTraceError('invalid-definition', -1), { issues: plan.issues });
    const steps = new Set<string>();
    const links = new Set<string>();
    const cursor = createWorkflowTimeline(plan, (step, edge) => { steps.add(step); links.add(edge); });
    return { plan, steps, links, cursor };
}

type Session = ReturnType<typeof open>;

export function prepare(input: DiagramDocument | string | null) {
    try { return { session: input === null ? null : open(input), failure: null }; }
    catch (error) { return { session: null, failure: { error } }; }
}

export function inspectRun(session: Session | null, events: WorkflowEvent[], position: number) {
    const count = position === -1 ? events.length : Math.min(events.length, position);
    try {
        const trace = session?.cursor.seek(events, count);
        return { count, trace, failure: null };
    } catch (error) {
        return { count, trace: undefined, failure: { error } };
    }
}

export function workflowSurface(host: HTMLElement, session: Session, options: DiagramViewOptions, choose: (id: string) => void) {
    const { plan, steps, links } = session;
    const view = drawDiagram(host, plan.document, options);
    const { svg } = view;
    const stopTouch = attachDiagramTouch(view);
    const groups = new Map<string, SVGGElement>();
    const paths = new Map<string, SVGPathElement>();
    const order: string[] = [];
    for (const group of svg.querySelectorAll<SVGGElement>('g[data-node]')) {
        const id = group.getAttribute('data-node')!;
        if (!plan.steps.has(id)) continue;
        groups.set(id, group);
        order.push(id);
        group.setAttribute('role', 'button');
        group.setAttribute('tabindex', '-1');
    }
    for (const path of svg.querySelectorAll<SVGPathElement>('path[data-link]')) {
        paths.set(path.getAttribute('data-link')!, path);
    }
    const controller = new AbortController();
    diagramWheel(view, controller.signal);
    const listen = { signal: controller.signal };
    function target(e: Event) {
        const node = (e.target as Element).closest('[data-node]');
        const id = node?.getAttribute('data-node');
        return id && groups.get(id) === node ? id : undefined;
    }
    svg.addEventListener('click', e => {
        const id = target(e);
        if (id) choose(id);
    }, listen);
    svg.addEventListener('keydown', e => {
        const id = target(e);
        if (!id || e.altKey || e.ctrlKey || e.metaKey) return;
        const index = order.indexOf(id);
        let next = index;
        switch (e.key) {
            case 'Home': next = 0; break;
            case 'End': next = order.length - 1; break;
            case 'ArrowLeft': case 'ArrowUp': next--; break;
            case 'ArrowRight': case 'ArrowDown': next++; break;
            case ' ': case 'Enter': break;
            default: return;
        }
        e.preventDefault();
        const key = order[next];
        if (!key) return;
        choose(key);
        revealDiagramNode(view, key);
        groups.get(key)!.focus({ preventScroll: true });
    }, listen);
    // Drag empty space with a mouse or pen. Single-touch scrolling stays native.
    let drag: { id: number; x: number; y: number; scale: number } | undefined;
    svg.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || e.pointerType === 'touch' || target(e) || drag) return;
        const scale = svg.getScreenCTM()?.a;
        if (!scale) return;
        svg.setPointerCapture(e.pointerId);
        e.preventDefault();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, scale };
    }, listen);
    svg.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        view.pan((drag.x - e.clientX) / drag.scale, (drag.y - e.clientY) / drag.scale);
        drag.x = e.clientX;
        drag.y = e.clientY;
    }, listen);
    svg.addEventListener('lostpointercapture', e => {
        if (drag?.id === e.pointerId) drag = undefined;
    }, listen);

    let active: string | undefined;
    let inspected: string | undefined;
    function reflect(trace: WorkflowTrace, selected: string) {
        if (!active) {
            for (const key of trace.visits.keys()) steps.add(key);
            for (const key of trace.taken.keys()) links.add(key);
        }
        for (const id of steps) groups.get(id)!.toggleAttribute('data-visited', trace.visits.has(id));
        for (const id of links) paths.get(id)!.toggleAttribute('data-taken', trace.taken.has(id));
        steps.clear();
        links.clear();
        if (active !== trace.current) {
            if (active) groups.get(active)!.removeAttribute('aria-current');
            active = trace.current;
            groups.get(active)!.setAttribute('aria-current', 'step');
        }
        if (selected !== inspected) {
            if (inspected) {
                const old = groups.get(inspected)!;
                old.setAttribute('tabindex', '-1');
                old.removeAttribute('aria-pressed');
            }
            inspected = selected;
            const node = groups.get(selected)!;
            node.setAttribute('tabindex', '0');
            node.setAttribute('aria-pressed', 'true');
        }
    }
    function dispose() {
        controller.abort();
        stopTouch();
        svg.remove();
    }
    return { view, reflect, dispose };
}
