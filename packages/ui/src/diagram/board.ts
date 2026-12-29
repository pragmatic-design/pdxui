import type { HistoryOptions } from '@pdxui/core';
import type { Point } from '../drawing/geometry';
import { inkPoints, validImage } from './board-values';
import { sessions } from './layout';
import { createDiagramEditor, type DiagramEditor } from './editor';
import { writeDiagram, type DiagramDocument, type DiagramNode } from './document';

export { inkPoints, validImage } from './board-values';
export { attachWhiteboard, type WhiteboardOptions, type WhiteboardSurface } from './board-surface';
export { whiteboardPen } from './pen';
export { whiteboardMap } from './minimap';

export type NoteTone = 'warning' | 'success' | 'info' | 'primary';
export type BoardItem = Point & {
    label: string;
    id?: string;
    parent?: string;
    width?: number;
    height?: number;
} & (
    | { kind: 'note'; tone?: NoteTone }
    | { kind: 'section' | 'text' }
    | { kind: 'image'; src: string }
);

export interface Whiteboard extends DiagramEditor {
    addItem(item: BoardItem): string;
    stroke(points: readonly Point[], label: string, parent?: string): string;
    save(): string;
}

function validate(nodes: readonly DiagramNode[]) {
    for (const { data } of nodes) {
        if (data?.board === 'image' && !validImage(data.src)) throw new TypeError('Expected a local PNG, JPEG or WebP data URL');
        if (data?.board === 'ink') inkPoints(data.points);
    }
}

/** Notes, text, raster images and ink share the diagram editor's history and portable document. */
export function createWhiteboard(input?: DiagramDocument | string, options?: HistoryOptions): Whiteboard {
    const editor = createDiagramEditor(input, options);
    validate(editor.document().nodes);
    sessions.get(editor.document)!.validatePaste = validate;

    function addItem(item: BoardItem) {
        const { kind, label, parent, x, y, id } = item;
        const section = kind === 'section';
        const width = item.width ?? (section ? 560 : kind === 'image' ? 240 : 176);
        const height = item.height ?? (section ? 320 : kind === 'text' ? 52 : kind === 'image' ? 160 : 120);
        const data: DiagramNode['data'] = { board: kind };
        if (kind === 'image') {
            if (!validImage(item.src)) throw new TypeError('Expected a local PNG, JPEG or WebP data URL');
            data.src = item.src;
        }
        if (kind === 'note') data.tone = item.tone ?? 'warning';
        return editor.addNode({ x, y, id, label, width, height, data,
            ...(parent ? { parent } : {}), ...(section ? { shape: 'frame' } : {}) });
    }

    function stroke(points: readonly Point[], label: string, parent?: string) {
        if (!points.length) throw new RangeError('stroke.empty');
        let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
        for (const point of points) {
            x = Math.min(x, point.x);
            y = Math.min(y, point.y);
            right = Math.max(right, point.x);
            bottom = Math.max(bottom, point.y);
        }
        const width = Math.max(1, right - x), height = Math.max(1, bottom - y);
        const coords: number[] = [];
        for (const p of points) coords.push((p.x - x) / width, (p.y - y) / height);
        if (points.length === 1) coords.push(0, 0);
        return editor.addNode({ x, y, width, height, label, ...(parent ? { parent } : {}),
            data: { board: 'ink', points: JSON.stringify(coords) } });
    }

    function save() {
        const doc = editor.document();
        validate(doc.nodes);
        return writeDiagram(doc);
    }
    return { ...editor, addItem, stroke, save };
}
