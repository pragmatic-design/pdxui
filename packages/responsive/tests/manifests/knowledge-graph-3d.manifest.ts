import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="knowledge-graph-3d"]';
const canvas = root + ' .pdx-kg-stage';
const controls = root + ' [data-part="toolbar"]';

export const knowledgeGraph3d: ComponentManifest = {
    name: 'knowledge-graph-3d',
    tag: 'pdx-knowledge-graph-3d',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/knowledge-graph-3d'],
    scenarios: [{
        id: 'knowledge-graph-3d-basic',
        title: 'Explore connected notes',
        html: '<pdx-knowledge-graph-3d data-test="knowledge-graph-3d" label="Explore connected notes" height="320"></pdx-knowledge-graph-3d>',
        setup: `const graph = document.querySelector('[data-test="knowledge-graph-3d"]');
        graph.nodes = [{ id: 'one', label: 'Decision' }, { id: 'two', label: 'Minutes' }];
        graph.links = [{ id: 'cites', from: 'one', to: 'two', kind: 'provenance' }];`,
    }],
    contracts: {
        scenarios: {
            'knowledge-graph-3d-basic': {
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
    a11y: { scenarios: ['knowledge-graph-3d-basic'] },
    isolation: { scenario: 'knowledge-graph-3d-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'knowledge-graph-3d-basic',
        initialFocus: controls + ' input',
        steps: [
            { key: 'Tab', expectFocus: controls + ' select' },
            { key: 'Tab', expectFocus: controls + ' [data-command="scene"]' },
            { key: 'Tab', expectFocus: controls + ' [data-command="map"]' },
        ],
    }],
    visual: { scenarios: ['knowledge-graph-3d-basic'] },
};

narrowRtl(knowledgeGraph3d, canvas);

export default knowledgeGraph3d;
