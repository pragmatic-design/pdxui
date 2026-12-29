import { describe, expect, it } from 'vitest';
import { drawDiagram } from '../../src/diagram/view';
import type { DiagramDocument } from '../../src/diagram/document';

const doc: DiagramDocument = {
    version: 1,
    nodes: [
        { id: 'a', x: -40, y: 0, width: 40, height: 20, label: '<b>Draft</b>', shape: 'pill' },
        { id: 'b', x: 80, y: 0, width: 40, height: 20, label: 'Send', shape: 'diamond' },
        { id: 'c', x: 200, y: 0, width: 40, height: 20, label: 'Done', shape: 'ellipse' },
    ],
    links: [
        { id: 'ab', from: 'a', to: 'b', arrow: 'both', label: 'Review' },
        { id: 'bc', from: 'b', to: 'c', arrow: 'none' },
    ],
};

function render() {
    return drawDiagram(document.createElement('div'), doc, { label: 'Review', padding: 10 });
}

describe('diagram viewer', () => {
    it('renders a cubic connector and preserves both arrowheads', () => {
        const { svg } = drawDiagram(document.createElement('div'), {
            ...doc, links: [{ ...doc.links[0], route: 'curve' }],
        }, { label: 'Curve' });
        const link = svg.querySelector('[data-link="ab"]')!;
        expect(link.getAttribute('d')).toContain('C');
        expect(link.hasAttribute('marker-start') && link.hasAttribute('marker-end')).toBe(true);
    });

    it('renders labels as text and scopes arrow markers to each surface', () => {
        const { svg } = render();
        expect(svg.getAttribute('aria-label')).toBe('Review');
        expect(svg.querySelector('[data-node="a"] text')?.textContent).toBe('<b>Draft</b>');
        expect(svg.querySelector('b')).toBeNull();
        expect(svg.querySelector('[data-node="b"] polygon')).toBeTruthy();
        expect(svg.querySelector('[data-node="c"] ellipse')).toBeTruthy();
        expect(svg.querySelector('[data-link="ab"]')?.getAttribute('aria-label')).toBe('<b>Draft</b> ↔ Review ↔ Send');
        expect(svg.querySelector('[data-link="bc"]')?.getAttribute('aria-label')).toBe('Send — Done');
        const marker = svg.querySelector('marker')!;
        expect(marker.id).not.toEqual(render().svg.querySelector('marker')?.id);
        expect(marker.getAttribute('orient')).toBe('auto-start-reverse');
        for (const attr of ['marker-start', 'marker-end']) {
            expect(svg.querySelector('[data-link="ab"]')?.getAttribute(attr)).toEqual('url(#' + marker.id + ')');
            expect(svg.querySelector('[data-link="bc"]')?.hasAttribute(attr)).toBe(false);
        }
    });

    it('keeps link text centred through preview, cancellation and history', () => {
        const { svg, scene } = render();
        const label = svg.querySelector('[data-link-label="ab"]')!;
        const position = () => label.getAttribute('transform');
        expect(position()).toBe('translate(40 10)');
        const drag = scene.begin(['a']);
        drag.preview(6, -8);
        expect(position()).toBe('translate(43 6)');
        drag.cancel();
        expect(position()).toBe('translate(40 10)');
        const group = scene.begin(['a', 'b']);
        group.preview(-8, 24);
        const entry = group.commit()!;
        expect(position()).toBe('translate(32 34)');
        entry.undo();
        expect(position()).toBe('translate(40 10)');
        entry.redo();
        expect(position()).toBe('translate(32 34)');
    });

    it('zooms around a document point and fits the current scene without editing the model', () => {
        const { svg, zoom, fit, pan, scene } = render();
        const box = () => svg.getAttribute('viewBox');
        expect(box()).toEqual('-50 -10 300 40');
        zoom(2, { x: 0, y: 10 });
        expect(box()).toEqual('-25 0 150 20');
        pan(5, -12);
        expect(box()).toEqual('-20 -12 150 20');
        expect(() => zoom(0)).toThrow(RangeError);
        expect(() => pan(Infinity, 0)).toThrow(RangeError);
        expect(box()).toEqual('-20 -12 150 20');
        const drag = scene.begin(['c']);
        drag.preview(10, 0);
        drag.commit();
        fit();
        expect(box()).toEqual('-50 -10 310 40');
        expect(doc.nodes[2].x).toBe(200);
    });

    it('supports empty documents, custom shapes and atomic replacement', () => {
        const host = document.createElement('div');
        const empty = drawDiagram(host, { version: 1, nodes: [], links: [] }, { label: 'Empty' });
        expect(empty.svg.getAttribute('viewBox')).toBe('0 0 1 1');
        expect(() => drawDiagram(host, '{', { label: 'Broken' })).toThrow();
        expect(host.firstChild).toBe(empty.svg);
        const view = drawDiagram(host, doc, { label: 'Custom', renderNode(group, node) {
            group.textContent = node.id;
        } });
        expect(host.childNodes).toHaveLength(1);
        expect(view.svg.querySelector('[data-node]')?.textContent).toBe('a');
    });
});
