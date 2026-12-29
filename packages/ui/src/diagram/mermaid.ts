import { readDiagram, type DiagramDocument, type DiagramLink, type DiagramNode } from './document';

export type FlowchartDirection = 'LR' | 'RL' | 'TD' | 'TB' | 'BT';

export interface MermaidFlowchart {
    document: DiagramDocument;
    direction: FlowchartDirection;
}

// The adapter also runs in Node without the UI locale registry.
const messages = {
    shape: 'Unsupported node shape',
    unterminated: 'Unterminated label',
    plainText: 'Expected a plain text label',
    closing: 'Expected {value}',
    identifier: 'Expected a node ID, found an unsupported statement or reserved name',
    conflict: 'Conflicting node declaration',
    directive: 'Directives are not supported',
    header: 'Expected flowchart and a direction (LR, RL, TD, TB or BT)',
    arrow: 'Expected -->, --- or <--> between nodes',
    marker: 'Unsupported edge marker. Add a space after --- to start a node ID.',
    separator: 'Expected a line break or semicolon',
    empty: 'Expected a flowchart with at least one node',
    cycle: 'Cycles are not supported by this layout',
    direction: 'Invalid flowchart direction',
    layers: 'Cannot export layers or groups',
    nodes: 'Expected at least one node',
    nodeId: 'Cannot export node {value}: unsupported ID',
    metadata: 'Cannot export node {value}: metadata, protection or nesting',
    label: 'Cannot export node {value}: expected plain text',
    ports: 'Cannot export node {value}: custom ports',
    nodeShape: 'Cannot export node {value}: unsupported shape',
    link: 'Cannot export link {value}: unsupported label, visibility, ports, arrow or line style',
    cyclicLink: 'Cycle at link {value}',
};

/** Return a translated reason, or undefined to use the default. The optional
 * value is a node ID, link ID or closing delimiter supplied by the diagram. */
export type FlowchartTranslate = (key: keyof typeof messages, value?: string) => string | undefined;

function reason(translate: FlowchartTranslate | undefined, key: keyof typeof messages, value?: string) {
    return translate?.(key, value) ?? messages[key].replace('{value}', () => value ?? '');
}

/** One-based source location. The parser never publishes a partial diagram. */
export class FlowchartError extends SyntaxError {
    constructor(readonly line: number, readonly column: number, reason: string) {
        super(line + ':' + column + ' — ' + reason);
        this.name = 'FlowchartError';
    }
}

const reserved = /^(?:end|flowchart|graph|subgraph|direction|class|classDef|style|linkStyle|click|callback|call|accTitle|accDescr)$/;
const directions = /^(?:LR|RL|TD|TB|BT)$/;
function unsafe(value: string) {
    if (/[<>"\\#\x60]|%%/.test(value)) return true;
    for (let i = 0; i < value.length; i++) if (value.charCodeAt(i) < 32) return true;
    return false;
}
const edgeText = /^[\p{L}\p{M}\p{N} _.,!?'+-]+$/u;

function ports(direction: FlowchartDirection) {
    if (direction === 'LR') return;
    const vertical = direction !== 'RL';
    const start = direction === 'TB' || direction === 'TD' ? 0 : 1;
    return [
        { id: 'in', x: vertical ? 0.5 : start, y: vertical ? start : 0.5 },
        { id: 'out', x: vertical ? 0.5 : 1 - start, y: vertical ? 1 - start : 0.5 },
    ];
}

interface Vertex {
    node: DiagramNode;
    depth: number;
    pending: number;
    next: Vertex[];
}

// Longest path in an acyclic graph. Stable ranks and source order within each
// rank make a second import predictable. No recursion on long generated chains.
function rankNodes(nodes: DiagramNode[], links: DiagramLink[], cycle: (index: number) => never) {
    const vertices = new Map<string, Vertex>();
    for (const node of nodes) vertices.set(node.id, { node, pending: 0, depth: 0, next: [] });
    for (const edge of links) {
        const to = vertices.get(edge.to)!;
        vertices.get(edge.from)!.next.push(to);
        to.pending++;
    }
    const queue: Vertex[] = [];
    for (const v of vertices.values()) if (!v.pending) queue.push(v);
    for (const parent of queue) {
        for (const child of parent.next) {
            child.depth = Math.max(child.depth, parent.depth + 1);
            if (!--child.pending) queue.push(child);
        }
    }
    if (queue.length !== vertices.size) {
        // Remaining vertices include the descendants of a cycle. Follow a
        // predecessor chain to a repeated ID, then report only an edge in the loop.
        const incoming = new Map<string, number>();
        links.forEach(({ from, to }, i) => {
            if (vertices.get(from)!.pending) incoming.set(to, i);
        });
        const seen = new Set<string>();
        let id: string = incoming.keys().next().value!;
        while (!seen.has(id)) {
            seen.add(id);
            id = links[incoming.get(id)!].from;
        }
        let last = incoming.get(id)!;
        for (let key = links[last].from; key !== id; ) {
            const index = incoming.get(key)!;
            last = Math.max(last, index);
            key = links[index].from;
        }
        cycle(last);
    }
    return vertices;
}

function layout(vertices: Map<string, Vertex>, direction: FlowchartDirection) {
    const vertical = direction !== 'LR' && direction !== 'RL';
    const reverse = direction === 'BT' || direction === 'RL';
    const main = vertical ? 'height' : 'width', cross = vertical ? 'width' : 'height';
    const ranks: { span: number; breadth: number; offset: number; cursor: number }[] = [];
    let breadth = 0;
    for (const { depth, node } of vertices.values()) {
        const rank = ranks[depth] ??= { span: 0, breadth: 0, offset: 0, cursor: 0 };
        rank.span = Math.max(rank.span, node[main]);
        rank.breadth += node[cross] + 48;
        breadth = Math.max(breadth, rank.breadth);
    }
    let offset = 0;
    if (reverse) ranks.reverse();
    for (const rank of ranks) {
        rank.offset = offset;
        rank.cursor = (breadth - rank.breadth) / 2;
        offset += rank.span + (vertical ? 96 : 160);
    }
    if (reverse) ranks.reverse();
    for (const { depth, node } of vertices.values()) {
        const rank = ranks[depth];
        // Share the leading and trailing edges of a rank, keeping parallel
        // branches aligned even when their labels have different lengths.
        node[main] = rank.span;
        node[vertical ? 'y' : 'x'] = rank.offset;
        node[vertical ? 'x' : 'y'] = rank.cursor;
        rank.cursor += node[cross] + 48;
    }
}

/** Read the plain-text flowchart subset. No DOM, script, directives or HTML. */
export function readMermaidFlowchart(text: string, translate?: FlowchartTranslate): MermaidFlowchart {
    const nodes = new Map<string, DiagramNode>();
    const declared = new Set<string>();
    const links: DiagramLink[] = [];
    const locations: [number, number][] = [];
    const identifier = /[A-Za-z_]\w*(?:-\w+)*/y;
    let direction: FlowchartDirection | undefined;
    let line = '', number = 0, i = 0;
    function fail(key: keyof typeof messages, at = i, value?: string): never {
        throw new FlowchartError(number, at + 1, reason(translate, key, value));
    }
    function space() {
        while (line[i] === ' ' || line[i] === '\t') i++;
    }
    function consume(part: string) {
        if (!line.startsWith(part, i)) return false;
        i += part.length;
        return true;
    }
    function label(end: string, edge = false) {
        if (end === ']' && line[i] === '/') fail('shape');
        const quoted = consume('"');
        const start = i;
        const stop = line.indexOf(quoted ? '"' : end, i);
        if (stop < 0) fail('unterminated');
        const value = line.slice(i, stop);
        if (!value.trim() || unsafe(value) || (!quoted && /[()[\]{};|]/.test(value)) ||
            (edge && !edgeText.test(value))) fail('plainText', start);
        i = stop + Number(quoted);
        if (!consume(end)) fail('closing', i, end);
        return value;
    }
    function vertex(): DiagramNode {
        const start = i;
        identifier.lastIndex = i;
        const key = identifier.exec(line)?.[0];
        if (!key || reserved.test(key)) fail('identifier');
        i += key.length;
        let node = nodes.get(key);
        if (!node) {
            node = { id: key, label: key, shape: 'rectangle', x: 0, y: 0, width: 0, height: 0 };
            nodes.set(key, node);
        }
        const shape = consume('([') ? 'pill' : consume('{') ? 'diamond' : consume('[') ? 'rectangle' : undefined;
        if (shape) {
            const value = label(shape === 'pill' ? '])' : shape === 'diamond' ? '}' : ']');
            if (declared.has(key) && (node.label !== value || node.shape !== shape)) fail('conflict', start);
            node.shape = shape;
            node.label = value;
            declared.add(key);
        }
        return node;
    }
    for (line of text.split(/\r\n?|\n/)) {
        number++;
        i = 0;
        space();
        if (line.startsWith('%%{', i)) fail('directive');
        if (line.startsWith('%%', i)) continue;
        while (i < line.length) {
            if (!direction) {
                const header = /^(?:flowchart|graph)[ \t]+(LR|RL|TB|TD|BT)\b/.exec(line.slice(i));
                if (!header) fail('header');
                direction = header[1] as FlowchartDirection;
                i += header[0].length;
                space();
            } else {
                let from = vertex();
                space();
                while (i < line.length && line[i] !== ';') {
                    const at = i;
                    const arrow = consume('-->') ? 'end' : consume('---') ? 'none' : consume('<-->') ? 'both' : undefined;
                    if (!arrow) fail('arrow');
                    if (arrow === 'none' && (line[i] === 'o' || line[i] === 'x')) {
                        fail('marker');
                    }
                    space();
                    const caption = consume('|') ? label('|', true) : undefined;
                    space();
                    const to = vertex();
                    const edge: DiagramLink = { id: '', from: from.id, to: to.id, arrow };
                    if (caption !== undefined) edge.label = caption;
                    if (direction !== 'LR') { edge.fromPort = 'out'; edge.toPort = 'in'; }
                    links.push(edge);
                    locations.push([number, at + 1]);
                    from = to;
                    space();
                }
            }
            if (i < line.length && !consume(';')) fail('separator');
            space();
        }
    }
    if (!direction || !nodes.size) fail('empty');
    let serial = 0;
    for (const edge of links) {
        do { edge.id = 'edge' + ++serial; } while (nodes.has(edge.id));
    }
    for (const node of nodes.values()) {
        const diamond = node.shape === 'diamond';
        // Stop counting once the shape reaches the layout cap. Keep its full label for export.
        const characters = [...node.label.slice(0, 90)].length;
        node.width = Math.min(480, Math.max(112, characters * 10 + 36) * (diamond ? 1.5 : 1));
        node.height = diamond ? 96 : 52;
        const anchors = ports(direction);
        if (anchors) node.ports = anchors;
    }
    const document: DiagramDocument = { version: 1, nodes: [...nodes.values()], links };
    const vertices = rankNodes(document.nodes, links, i => {
        throw new FlowchartError(...locations[i], reason(translate, 'cycle'));
    });
    layout(vertices, direction);
    return { direction, document };
}

/**
 * Export the topology, labels and supported shapes. Coordinates, dimensions and
 * edge IDs belong to the PDX document. Use writeDiagram to save the full model.
 */
export function writeMermaidFlowchart(input: DiagramDocument, direction: FlowchartDirection = 'LR', translate?: FlowchartTranslate): string {
    if (!directions.test(direction)) throw new TypeError(reason(translate, 'direction'));
    const doc = readDiagram(input);
    if (doc.layers?.length || doc.groups?.length) throw new TypeError(reason(translate, 'layers'));
    if (!doc.nodes.length) throw new TypeError(reason(translate, 'nodes'));
    const lines = ['flowchart ' + direction];
    const expected = ports(direction);
    for (const n of doc.nodes) {
        const { id, label, shape } = n;
        const invalid = (key: keyof typeof messages): never => { throw new TypeError(reason(translate, key, id)); };
        if (reserved.test(id) || !/^[A-Za-z_]\w*(?:-\w+)*$/.test(id)) invalid('nodeId');
        if (n.data || n.locked || n.hidden || n.parent) invalid('metadata');
        if (!label.trim() || unsafe(label)) invalid('label');
        if (n.ports?.length && (!expected || n.ports.length !== expected.length ||
            n.ports.some((p, i) => p.id !== expected[i].id || p.x !== expected[i].x || p.y !== expected[i].y || p.label !== undefined))) {
            invalid('ports');
        }
        const title = '"' + label + '"';
        const value = shape === 'pill' ? '([' + title + '])' : shape === 'diamond' ? '{' + title + '}' :
            !shape || shape === 'rectangle' ? '[' + title + ']' : invalid('nodeShape');
        lines.push('    ' + id + value);
    }
    for (const edge of doc.links) {
        if ((edge.route && edge.route !== 'straight') || (edge.stroke && edge.stroke !== 'solid') ||
            edge.hidden || edge.arrow === 'start' || (edge.fromPort && edge.fromPort !== 'out') ||
            (edge.toPort && edge.toPort !== 'in') || (edge.label !== undefined && (!edge.label.trim() || !edgeText.test(edge.label)))) {
            throw new TypeError(reason(translate, 'link', edge.id));
        }
        const arrow = edge.arrow === 'end' ? '-->' : edge.arrow === 'both' ? '<-->' : '---';
        const caption = edge.label === undefined ? '' : '|' + edge.label + '|';
        lines.push('    ' + edge.from + ' ' + arrow + caption + ' ' + edge.to);
    }
    rankNodes(doc.nodes, doc.links, i => { throw new TypeError(reason(translate, 'cyclicLink', doc.links[i].id)); });
    return lines.join('\n');
}
