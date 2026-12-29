import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="diagram"]';
const canvas = root + ' [data-part="canvas"]';
const controls = root + ' [data-part="controls"]';

export const diagram: ComponentManifest = {
    name: 'diagram',
    tag: 'pdx-diagram',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/diagram'],
    scenarios: [{
        id: 'diagram-basic',
        title: 'Release steps',
        html: '<pdx-diagram data-test="diagram" label="Release steps" height="320"></pdx-diagram>',
        setup: `document.querySelector('[data-test="diagram"]').graph = {
            version: 1,
            nodes: [
                { id: 'one', label: 'Draft', shape: 'pill', x: 0, y: 0, width: 96, height: 48 },
                { id: 'two', label: 'Publish', x: 164, y: 0, width: 104, height: 48 }
            ],
            links: [{ id: 'send', from: 'one', to: 'two', arrow: 'end' }]
        };`,
    }],
    contracts: {
        scenarios: {
            'diagram-basic': {
                standalone: [{
                    selector: canvas, description: 'the canvas reserves the configured height',
                    height: { op: '==', value: 320, tolerance: 1 },
                }],
                composition: [{
                    description: 'the toolbar stays outside the drawing area',
                    parent: root,
                    children: { controls, canvas },
                    relations: [
                        { description: 'no overlap', left: 'canvas.bottom', op: '<=', right: 'controls.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['diagram-basic'] },
    isolation: { scenario: 'diagram-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'diagram-basic',
        initialFocus: controls + ' button:first-child',
        steps: [
            { key: 'Tab', expectFocus: controls + ' button:nth-child(2)' },
            { key: 'Tab', expectFocus: controls + ' button:nth-child(3)' },
        ],
    }],
    visual: { scenarios: ['diagram-basic'] },
};

narrowRtl(diagram, canvas);

export default diagram;
