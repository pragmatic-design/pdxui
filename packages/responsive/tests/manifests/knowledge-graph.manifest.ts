import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="knowledge-graph"]';
const canvas = root + ' .pdx-kg-stage';
const controls = root + ' [data-part="toolbar"]';

export const knowledgeGraph: ComponentManifest = {
    name: 'knowledge-graph',
    tag: 'pdx-knowledge-graph',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/knowledge-graph'],
    scenarios: [{
        id: 'knowledge-graph-basic',
        title: 'Connected notes',
        html: '<pdx-knowledge-graph data-test="knowledge-graph" label="Connected notes" height="320"></pdx-knowledge-graph>',
        setup: `const graph = document.querySelector('[data-test="knowledge-graph"]');
        graph.nodes = [{ id: 'one', label: 'Decision' }, { id: 'two', label: 'Minutes' }];
        graph.links = [{ id: 'cites', from: 'one', to: 'two', kind: 'provenance' }];`,
    }],
    contracts: {
        scenarios: {
            'knowledge-graph-basic': {
                standalone: [{
                    selector: canvas, description: 'the canvas reserves the configured height',
                    height: { op: '==', value: 320, tolerance: 1 },
                }],
                composition: [{
                    description: 'the toolbar stays outside the drawing area',
                    parent: root,
                    children: { controls, canvas },
                    relations: [
                        { description: 'no overlap', left: 'controls.bottom', op: '<=', right: 'canvas.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['knowledge-graph-basic'] },
    isolation: { scenario: 'knowledge-graph-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'knowledge-graph-basic',
        initialFocus: controls + ' input',
        steps: [
            { key: 'Tab', expectFocus: controls + ' select' },
            { key: 'Tab', expectFocus: controls + ' [data-command="map"]' },
        ],
    }],
    visual: { scenarios: ['knowledge-graph-basic'] },
};

narrowRtl(knowledgeGraph, canvas);

export default knowledgeGraph;
