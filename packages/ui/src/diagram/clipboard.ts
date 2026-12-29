import type { Point } from '../drawing/geometry';
import type { DiagramEditor } from './editor';
import type { DiagramTool } from './interaction';
import { readDiagram, type DiagramGroup, type DiagramLayer } from './document';
import { sessions, type Changes } from './layout';

/** Serialise the editable selection as a standalone diagram. No access to the system clipboard. */
export function copyDiagram(editor: DiagramEditor): string | undefined {
    const session = sessions.get(editor.document)!;
    const source = session.fragment();
    if (!source) return;
    const ids = new Set([...source.nodes, ...source.groups].map(n => n.id));
    const used = new Set<string>();
    function detach<T extends DiagramGroup>(item: T): T {
        if (item.parent && !ids.has(item.parent)) {
            item = { ...item };
            delete item.parent;
            // Appended children have an explicit rank only. Resolve inheritance
            // while detaching, even when a nested group precedes its outer frame.
            const { members } = session.graph();
            let owner = members.get(item.id)!;
            while (owner.state.rank < 0 && owner.parent) owner = members.get(owner.parent)!;
            const layer = editor.document().layers?.[owner.state.rank]?.id;
            if (layer) item.layer = layer;
        }
        if (item.layer) used.add(item.layer);
        return item;
    }
    const nodes = source.nodes.map(detach);
    const groups = source.groups.map(detach);
    for (const l of source.links) if (l.layer) used.add(l.layer);
    const layers = editor.document().layers?.filter(l => used.has(l.id));
    return JSON.stringify({ version: 1, nodes, links: source.links, groups, layers });
}

// Names are local to the destination and generated once. Undo after a deletion may
// run against a rebuilt index, so always use the one supplied by the editor.
function addLayers(layers: DiagramLayer[], hadLayers: boolean): Changes['layers'] {
    if (!layers.length) return;
    return (doc, forward, index) => {
        if (forward) {
            for (const layer of layers) index.set(layer.id, { rank: index.size, hidden: false, locked: false });
            doc.layers = (doc.layers ?? []).concat(layers);
        } else {
            for (const layer of layers) index.delete(layer.id);
            if (hadLayers) doc.layers = doc.layers!.slice(0, -layers.length);
            else delete doc.layers;
        }
    };
}

/** Paste a standalone editable diagram in one history entry. Place its top left at the supplied point. */
export function pasteDiagram(editor: DiagramEditor, text: string, at?: Point): boolean {
    if (typeof text !== 'string') throw new TypeError('Expected diagram JSON');
    const { nodes, links, groups = [], layers = [] } = readDiagram(text);
    if (!nodes.length) return false;
    const members = [...nodes, ...groups, ...links];
    for (const item of [...members, ...layers]) {
        if (item.hidden || ('locked' in item && item.locked)) throw new TypeError('PDX_DIAGRAM_PROTECTED_CONTENT');
    }
    let dx = 24, dy = 24;
    if (at) {
        let left = Infinity, top = Infinity;
        for (const n of nodes) {
            left = Math.min(left, n.x);
            top = Math.min(top, n.y);
        }
        dx = at.x - left;
        dy = at.y - top;
    }
    const session = sessions.get(editor.document)!;
    session.validatePaste?.(nodes);
    // The parser owns these records. Never bind a pasted member to a destination
    // layer with the same name or ID, which might be hidden or locked.
    const names = new Map<string, string>();
    for (const layer of layers) {
        let key = session.fresh();
        while (session.graph().layers.has(key)) key = session.fresh();
        names.set(layer.id, key);
        layer.id = key;
    }
    for (const item of members) if (item.layer) item.layer = names.get(item.layer);
    const change = { nodes, links, groups, layers: addLayers(layers, !!editor.document().layers) };
    return session.clone(change, dx, dy, nodes.map(n => n.id));
}

export interface DiagramClipboardOptions {
    /** Top left for the next paste in document coordinates. Default: offset the original by 24. */
    position?(): Point;
    onCopy?(text: string): void;
    onPaste?(): void;
    onError?(error: unknown): void;
}

/** Handle native copy/paste gestures on this diagram only. Nested text editors keep their own clipboard. */
export function diagramClipboard(options: DiagramClipboardOptions = {}): DiagramTool {
    return ({ editor, view: { svg } }) => {
        function clipboard(event: ClipboardEvent) {
            if (event.defaultPrevented || !event.clipboardData) return;
            if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]')) return;
            if (event.type === 'copy') {
                const text = copyDiagram(editor);
                if (!text) return;
                event.clipboardData.setData('text/plain', text);
                event.preventDefault();
                options.onCopy?.(text);
                return;
            }
            const text = event.clipboardData.getData('text/plain');
            if (!text) return;
            const at = options.position?.();
            try {
                if (!pasteDiagram(editor, text, at)) return;
            } catch (error) {
                // A system clipboard can contain arbitrary text. Leave an unrecognised
                // paste to the browser or a parent handler, without changing history.
                options.onError?.(error);
                return;
            }
            event.preventDefault();
            options.onPaste?.();
        }
        svg.addEventListener('copy', clipboard);
        svg.addEventListener('paste', clipboard);
        return () => {
            svg.removeEventListener('copy', clipboard);
            svg.removeEventListener('paste', clipboard);
        };
    };
}
