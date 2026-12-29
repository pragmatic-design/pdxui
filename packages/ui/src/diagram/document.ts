import type { DrawingLink, DrawingNode, DrawingScene, Point } from '../drawing';
import { inspect } from './schema';

export interface DiagramLayer {
    id: string;
    label: string;
    hidden?: boolean;
    locked?: boolean;
}

export interface DiagramGroup {
    id: string;
    label?: string;
    /** ID of the containing group or frame. All positions are in document coordinates. */
    parent?: string;
    layer?: string;
    hidden?: boolean;
    locked?: boolean;
}

export interface DiagramPort extends Point {
    id: string;
    label?: string;
}

export interface DiagramNode extends DrawingNode, DiagramGroup {
    label: string;
    shape?: 'rectangle' | 'diamond' | 'ellipse' | 'pill' | 'frame';
    /** Port names are local to the node. Both coordinates are fractions in [0, 1]. */
    ports?: DiagramPort[];
    /** Application fields for custom rendering, kept as JSON scalars. */
    data?: Record<string, string | number | boolean | null>;
}

export interface DiagramLink {
    id: string;
    from: string;
    to: string;
    fromPort?: string;
    toPort?: string;
    label?: string;
    arrow?: 'none' | 'end' | 'start' | 'both';
    /** The orthogonal route bends at the midpoint on the chosen axis. */
    route?: 'straight' | 'orthogonal' | 'vertical' | 'curve';
    stroke?: 'solid' | 'dashed' | 'dotted';
    layer?: string;
    hidden?: boolean;
}

/** Versioned, JSON-compatible document. Array order breaks ties inside a layer. */
export interface DiagramDocument {
    version: 1;
    nodes: DiagramNode[];
    links: DiagramLink[];
    groups?: DiagramGroup[];
    layers?: DiagramLayer[];
}

export interface DiagramGraph {
    /** Complete input including hidden objects. Save this document, not the visible projection. */
    document: DiagramDocument;
    nodes: DiagramNode[];
    links: (DiagramLink & DrawingLink)[];
    /** Whether a node or group is visible and unlocked, including its ancestors. */
    canEdit(id: string): boolean;
    /** Expand groups and frames exactly once. Exclude hidden and locked nodes. */
    movable(ids: Iterable<string>): string[];
    /** Capture current positions without losing the source order, hidden objects or application fields. */
    snapshot(scene: DrawingScene): DiagramDocument;
}

/** Validate JSON text or a plain object. Object input retains identity. */
export function readDiagram(value: unknown): DiagramDocument {
    return inspect(typeof value === 'string' ? JSON.parse(value) : value).doc;
}

/** Validate before serialising so invalid numbers and dangling links cannot be silently saved. */
export function writeDiagram(doc: DiagramDocument): string {
    return JSON.stringify(inspect(doc).doc);
}

/** Resolve named ports, layer order, locked ancestors and visible descendants for either renderer. */
export function diagramGraph(document: DiagramDocument | string): DiagramGraph {
    const { doc, members, links, canEdit, movable } = inspect(typeof document === 'string' ? JSON.parse(document) : document, 'view');
    const state = (key: string) => members.get(key)!.state;
    const nodes = doc.nodes.filter(n => !state(n.id).hidden);
    nodes.sort((a, b) => state(a.id).rank - state(b.id).rank ||
        Number(b.shape === 'frame') - Number(a.shape === 'frame'));
    function snapshot(scene: DrawingScene): DiagramDocument {
        const updated = doc.nodes.map(n => {
            if (state(n.id).hidden) return n;
            const { x, y } = scene.node(n.id);
            return x === n.x && y === n.y ? n : { ...n, x, y };
        });
        return { ...doc, nodes: updated };
    }
    return { document: doc, nodes, links, movable, snapshot, canEdit };
}
