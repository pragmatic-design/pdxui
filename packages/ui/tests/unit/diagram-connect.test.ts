import { describe, expect, it } from 'vitest';
import { attachDiagramEditor, createDiagramEditor, diagramConnect } from '../../src/diagram/editor';

function example() {
    const box = { width: 80, height: 56, y: 0 };
    const editor = createDiagramEditor({
        version: 1, nodes: [
            { ...box, x: 0, id: 'check', label: 'Check', ports: [
                { id: 'yes', label: 'Approved', x: 1, y: 0.25 },
                { id: 'no', label: 'Declined', x: 1, y: 0.75 },
            ] },
            { ...box, x: 160, id: 'pay', label: 'Pay', ports: [{ id: 'in', x: 0, y: 0.5 }] },
            { ...box, x: 320, id: 'lock', label: 'Protected', locked: true },
            { ...box, x: 480, id: 'archive', label: 'Archived', hidden: true },
            { ...box, x: 640, id: 'note', label: 'Notes' },
        ], links: [],
    });
    const surface = attachDiagramEditor(document.createElement('div'), editor, {
        label: 'Payment',
        tools: [diagramConnect({
            role: (node, port) => node.id === 'note' ? false : port.id === 'in' ? 'input' : 'output',
            label: (node, port) => node.label + ' ' + (port.label ?? port.id),
            canConnect: link => link.fromPort === 'yes',
        })],
    });
    const get = (name: string) => surface.svg.querySelector<SVGGElement>('[aria-label="' + name + '"]')!;
    const press = (name: string, key = 'Enter') => get(name).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key }));
    return { editor, surface, get, press };
}

describe('direct diagram connections', () => {
    it('honours protected nodes, named ports and business rules without changing selection', () => {
        const { editor, surface, press } = example();
        expect(surface.svg.querySelectorAll('[data-port]')).toHaveLength(3);
        editor.select(['pay']);
        press('Check Declined');
        press('Pay in');
        expect(editor.document().links).toEqual([]);
        expect(editor.history.canUndo()).toBe(false);
        press('Check Approved', ' ');
        press('Pay in', ' ');
        expect(editor.document().links).toMatchObject([
            { from: 'check', to: 'pay', fromPort: 'yes', toPort: 'in', arrow: 'end' },
        ]);
        expect(editor.selection()).toEqual(['pay']);
        press('Check Approved');
        press('Pay in');
        expect(editor.document().links).toHaveLength(1);
        editor.history.undo();
        expect(editor.document().links).toHaveLength(0);
        expect(editor.history.canUndo()).toBe(false);
        editor.history.redo();
        expect(editor.document().links).toHaveLength(1);
        surface.dispose();
    });

    it('keeps unchanged ports across connection edits, with a single working gesture after undo', () => {
        const { editor, surface, get, press } = example();
        const source = get('Check Approved'), target = get('Pay in');
        const container = target.parentElement!.parentElement!;
        press('Check Approved');
        press('Pay in');
        expect(target.parentElement!.parentElement).toBe(container);
        expect(get('Check Approved')).toBe(source);
        expect(get('Pay in')).toBe(target);
        editor.history.undo();
        expect(get('Pay in')).toBe(target);
        press('Check Approved');
        press('Pay in');
        expect(editor.document().links).toHaveLength(1);
        editor.rename('check', 'Review');
        expect(get('Review Approved')).not.toBe(source);
        expect(get('Pay in')).toBe(target);
        surface.dispose();
    });

    it('drops cached handles on final cleanup even if a consumer keeps the surface', () => {
        expect.assertions(2);
        const tool = diagramConnect();
        const editor = createDiagramEditor({ version: 1, nodes: [
            { id: 'check', label: 'Check', x: 0, y: 0, width: 80, height: 56 },
        ], links: [] });
        const surface = attachDiagramEditor(document.createElement('div'), editor, {
            label: 'Payment',
            tools: [context => {
                const release = tool(context);
                const previous = context.view.svg.querySelector('[data-port]');
                expect(previous).not.toBeNull();
                release();
                const stop = tool(context);
                expect(context.view.svg.querySelector('[data-port]')).not.toBe(previous);
                return stop;
            }],
        });
        surface.dispose();
    });

    it('disarms on a structural change and releases all port actions on dispose', () => {
        const { editor, surface, get, press } = example();
        const original = get('Check Approved');
        press('Check Approved');
        expect(original.getAttribute('aria-pressed')).toBe('true');
        editor.rename('check', 'Review');
        expect(original.parentElement?.closest('svg')).toBeFalsy();
        press('Pay in');
        expect(editor.document().links).toHaveLength(0);
        press('Review Approved');
        const target = get('Pay in');
        surface.dispose();
        target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
        expect(editor.document().links).toHaveLength(0);
        expect(surface.svg.querySelector('[data-port]')).toBeNull();
    });
});
