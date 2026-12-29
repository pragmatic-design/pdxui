import { describe, expect, it } from 'vitest';
import { readMermaidFlowchart, writeMermaidFlowchart, FlowchartError } from '../../src/diagram/mermaid';
import { diagramGraph, readDiagram } from '../../src/diagram/document';
import { createDiagramEditor } from '../../src/diagram/editor';

it('bounds imported shape width without losing long labels', () => {
    const label = 'a'.repeat(10000);
    const { document: doc } = readMermaidFlowchart('flowchart LR\nA["' + label + '"] --> B');
    expect(doc.nodes[0].width).toBeLessThanOrEqual(480);
    expect(doc.nodes[0].label).toBe(label);
    expect(doc.nodes[1].x).toBeLessThan(1000);
});

const source = [
    '%% A minimal fulfillment workflow',
    'flowchart LR',
    '    Start([Ready]) --> A{"In stock?"}',
    '    A -->|Yes| B[Ship] --> Done',
    '    A -->|No| C["Riordina merce"]',
    '    C --> Done([Complete]);',
].join('\n');

describe('Mermaid flowchart interchange', () => {
    it('imports branches, chains and a forward declaration, then round trips the model', () => {
        const { document, direction } = readMermaidFlowchart(source);
        expect(direction).toBe('LR');
        expect(document.nodes.map(n => n.id)).toEqual(['Start', 'A', 'B', 'Done', 'C']);
        const [start, decision, b, done, c] = document.nodes;
        expect(start.shape).toBe('pill');
        expect(decision).toMatchObject({ shape: 'diamond', label: 'In stock?' });
        expect(done.label).toBe('Complete');
        expect(document.links.map(l => l.label)).toEqual([undefined, 'Yes', undefined, 'No', undefined]);
        expect(b.x).toBe(c.x);
        expect(b.y + b.height).toBeLessThan(c.y);
        expect(done.x).toBeGreaterThan(b.x + b.width);
        expect(readDiagram(document)).toBe(document);
        const text = writeMermaidFlowchart(document, direction);
        expect(text).toContain('A -->|Yes| B');
        expect(text).toContain('Start(["Ready"])');
        expect(readMermaidFlowchart(text)).toEqual({ direction, document });
    });

    for (const dir of ['TD', 'TB', 'LR', 'RL', 'BT'] as const) {
        it('places and anchors endpoints in ' + dir, () => {
            const { document, direction } = readMermaidFlowchart('graph ' + dir + '; A-->B; B---C; C<-->D');
            const graph = diagramGraph(document);
            const [a, b] = graph.nodes;
            const vertical = dir !== 'LR' && dir !== 'RL';
            const reversed = dir === 'BT' || dir === 'RL';
            const delta = vertical ? b.y - a.y : b.x - a.x;
            expect(Math.sign(delta)).toBe(reversed ? -1 : 1);
            const link = graph.links[0];
            const from = link.start ?? { x: 1, y: 0.5 };
            const to = link.end ?? { x: 0, y: 0.5 };
            expect(vertical ? from.y : from.x).toBe(reversed ? 0 : 1);
            expect(vertical ? to.y : to.x).toBe(reversed ? 1 : 0);
            expect(graph.links.map(l => l.arrow)).toEqual(['end', 'none', 'both']);
            expect(readMermaidFlowchart(writeMermaidFlowchart(document, direction)).document).toEqual(document);
        });
    }

    it('keeps Unicode and statement delimiters inside quoted labels and avoids ID collisions', () => {
        const flow = readMermaidFlowchart('flowchart LR; edge1["Città; 東京 [3]"] --> Plan; other');
        expect(flow.document.nodes[0].label).toBe('Città; 東京 [3]');
        expect(flow.document.links[0].id).not.toBe('edge1');
        expect(writeMermaidFlowchart(flow.document)).toContain('Città; 東京 [3]');
        expect(readDiagram(flow.document)).toBe(flow.document);
    });

    it('reads a modified editor and preserves changes to the topology but ignores positions', () => {
        const editor = createDiagramEditor(readMermaidFlowchart(source).document);
        editor.rename('B', 'Deliver');
        editor.select(['C']);
        editor.remove();
        const text = writeMermaidFlowchart(editor.document());
        expect(text).toContain('B["Deliver"]');
        expect(text).not.toContain('Riordina');
        expect(readMermaidFlowchart(text).document.links).toHaveLength(3);
        editor.select(['B']);
        expect(editor.move(8, 24)).toBe(true);
        expect(writeMermaidFlowchart(editor.document())).toBe(text);
    });

    it.each([
        ['flowchart LR\nA[/Task/]', 2], ['flowchart LR\nA[/Task\\]', 2],
        ['sequenceDiagram', 1], ['flowchart LR\n  subgraph team', 2],
        ['graph TD\nA --> B\nclick B callback', 3],
        ['graph LR\nA-->B\nB-->A\nB-->C-->D', 3],
        ['graph TD\nA[unfinished', 2], ['graph LR\nA-->B\nB-->A', 3],
        ['flowchart LR\n%%{init: {}}%%', 2], ['flowchart TB\nA[[Subroutine]]', 2],
        ['graph LR\nA["<b>Label</b>"]', 2], ['graph LR\nA -->', 2],
        ['flowchart LR\nA --> end', 2], ['graph LR\nA[One]; A[Two]', 2],
        ['graph LR\nA:::red', 2], ['flowchart LR\nA -->|missing B', 2],
        ['flowchart LR\nA --> B; style A fill:red', 2], ['flowchart LR\nA -.-> B', 2],
    ] as const)('reports unsupported or invalid input at its source line for %s', (text, line) => {
        expect.assertions(3);
        try {
            readMermaidFlowchart(text);
        } catch (e) {
            expect(e).toBeInstanceOf(FlowchartError);
            expect(e).toMatchObject({ line });
            expect((e as FlowchartError).column).toBeGreaterThan(0);
        }
    });

    it('distinguishes unsupported circle and cross markers from a node ID starting in o or x', () => {
        for (const id of ['open', 'xB', 'output']) {
            expect(() => readMermaidFlowchart('graph LR; A---' + id)).toThrow(/1:15.*marker/i);
            const { document } = readMermaidFlowchart('graph LR; A--- ' + id);
            expect(document.links[0]).toMatchObject({ to: id, arrow: 'none' });
            expect(readMermaidFlowchart(writeMermaidFlowchart(document)).document).toEqual(document);
            expect(readMermaidFlowchart('graph LR; A-->' + id).document.links[0].to).toBe(id);
        }
    });

    it('gives the exact token position on Windows and preserves the previous document', () => {
        const old = readMermaidFlowchart(source);
        const copy = JSON.stringify(old);
        expect(() => readMermaidFlowchart('graph LR\r\n    A --> B; click B callback')).toThrow(/2:14/);
        expect(JSON.stringify(old)).toBe(copy);
    });

    it('refuses to silently drop metadata or unsafe labels when exporting', () => {
        for (const patch of [{ data: { ref: 3 } }, { locked: true }, { hidden: true }, { shape: 'frame' },
            { label: 'Line\nbreak' }, { label: 'x"] --> Y["y' }, { id: 'end' }, { ports: [{ id: 'custom', x: 1, y: 0 }] }]) {
            const { document } = readMermaidFlowchart('flowchart LR; A');
            Object.assign(document.nodes[0], patch);
            expect(() => writeMermaidFlowchart(document)).toThrow(/node/i);
        }
        const { document } = readMermaidFlowchart('graph LR; A-->B');
        document.layers = [{ id: 'main', label: 'Main' }];
        expect(() => writeMermaidFlowchart(document)).toThrow(/layer/i);
    });

    it('rejects whitespace-only edge captions that cannot be read back', () => {
        const { document } = readMermaidFlowchart('flowchart LR; A-->B');
        document.links[0].label = '   ';
        expect(() => writeMermaidFlowchart(document)).toThrow(/link/);
    });

    it('reports an editor-created cycle against the originating connection', () => {
        const { document } = readMermaidFlowchart('flowchart LR; A-->B-->C');
        document.links.push({ id: 'back', from: 'C', to: 'A', arrow: 'end' });
        expect(() => writeMermaidFlowchart(document)).toThrow(/back/);
    });

    it('lays out a deep chain without recursion', () => {
        const chain = Array.from({ length: 10_000 }, (_, i) => 'n' + i).join('-->');
        const { document } = readMermaidFlowchart('graph LR\n' + chain);
        expect(document.nodes).toHaveLength(10_000);
        expect(document.links).toHaveLength(9999);
        expect(document.nodes[9999].x).toBeGreaterThan(document.nodes[9998].x);
    });
});

it('can localise parser and export diagnostics without a global registry', () => {
    const translate = (code: string, value?: string) => code + (value ? ' ' + value : '');
    expect(() => readMermaidFlowchart('flowchart LR\nA[bad', translate)).toThrow(/2:3.*unterminated/);
    const graph = readMermaidFlowchart('flowchart LR\nA --> B').document;
    graph.layers = [{ id: 'one', label: 'Overlay' }];
    expect(() => writeMermaidFlowchart(graph, 'LR', translate)).toThrow('layers');
    expect(() => writeMermaidFlowchart(graph)).toThrow(/Cannot export layers/);
});
