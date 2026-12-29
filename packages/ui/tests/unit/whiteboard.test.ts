import { describe, expect, it } from 'vitest';
import { createWhiteboard } from '../../src/diagram/board';
import { copyDiagram, pasteDiagram } from '../../src/diagram/editor';

describe('local whiteboards', () => {
    it.each([{ board: 'image', src: 'https://example.test/remote' }, { board: 'ink', points: '[]' }])(
        'rejects invalid board data before inserting a pasted node', data => {
            const board = createWhiteboard();
            const before = board.save();
            const nodes = [{ id: 'a', shape: 'rectangle', x: 0, y: 0, width: 100, height: 60, label: 'A', data }];
            expect(() => pasteDiagram(board, JSON.stringify({ version: 1, nodes, links: [] }))).toThrow();
            expect(board.save()).toBe(before);
        });

    it('saves a retrospective and restores its frame, colours, image and internal links', () => {
        const board = createWhiteboard();
        const parent = board.addItem({ kind: 'section', label: 'Next sprint', x: -300, y: -50 });
        const from = board.addItem({ kind: 'note', label: 'Keep', tone: 'success', x: -270, y: 20, parent });
        const to = board.addItem({ kind: 'text', label: 'Follow up', x: 10, y: 20, parent });
        board.addItem({ kind: 'image', label: 'Screenshot', src: 'data:image/png;base64,iVBORw0KGgo=', x: 500, y: 10 });
        board.connect({ from, to, arrow: 'end' });
        const restored = createWhiteboard(board.save());
        expect(restored.document()).toEqual(board.document());
        restored.select([parent]);
        expect(restored.movable()).toEqual([parent, from, to]);
        restored.move(-40, 100);
        expect(restored.document().nodes.map(n => n.x)).toEqual([-340, -310, -30, 500]);
        restored.history.undo();
        expect(restored.save()).toEqual(board.save());
        restored.duplicate();
        const doc = restored.document();
        expect(doc.links[1]).toMatchObject({ from: doc.nodes[5].id, to: doc.nodes[6].id });
        expect(doc.nodes[5]).toMatchObject({ data: { tone: 'success' }, parent: doc.nodes[4].id });
        const next = createWhiteboard();
        pasteDiagram(next, copyDiagram(restored)!);
        expect(next.document().links).toHaveLength(1);
    });

    it('stores freehand marks in document units and undoes the entire stroke in one step', () => {
        const board = createWhiteboard();
        const id = board.stroke([{ x: -5, y: 25 }, { x: 3, y: 25 }, { x: 50, y: 25 }], 'Underline');
        expect(board.document().nodes[0]).toMatchObject({ id, label: 'Underline', x: -5, y: 25, width: 55, height: 1 });
        const saved = board.save();
        board.history.undo();
        expect(board.document().nodes).toHaveLength(0);
        board.history.redo();
        expect(createWhiteboard(saved).save()).toEqual(board.save());
        expect(() => board.stroke([], 'Nothing')).toThrow();
        expect(() => board.stroke([{ x: Infinity, y: 10 }], 'Broken')).toThrow();
        expect(board.save()).toBe(saved);
    });

    it('keeps restored images local and rejects malformed marks before opening a document', () => {
        const board = createWhiteboard();
        for (const src of ['https://example.org/a.png', 'data:image/svg+xml;base64,ABCD', 'blob:temp', '']) {
            expect(() => board.addItem({ kind: 'image', x: 0, y: 0, label: 'Plan', src })).toThrow();
        }
        expect(board.history.canUndo()).toBe(false);
        board.addItem({ kind: 'note', label: 'Plan', x: 0, y: 0 });
        const [node] = board.document().nodes;
        for (const data of [{ board: 'image', src: 'https://example.org/a' }, { board: 'ink', points: 'M1 2' }]) {
            expect(() => createWhiteboard(JSON.stringify({ version: 1, nodes: [{ ...node, data }], links: [] }))).toThrow();
        }
    });
});
