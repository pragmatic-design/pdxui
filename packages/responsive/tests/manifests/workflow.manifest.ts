import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="workflow"]';
const canvas = root + ' [data-part="canvas"]';
const controls = root + ' [data-part="controls"]';

export const workflow: ComponentManifest = {
    name: 'workflow',
    tag: 'pdx-workflow',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/workflow'],
    scenarios: [{
        id: 'workflow-basic',
        title: 'Release steps',
        html: '<pdx-workflow data-test="workflow" label="Release steps" height="320"></pdx-workflow>',
        setup: `const run = document.querySelector('[data-test="workflow"]');
        run.events = [{ id: 'release', via: 'send', note: 'Article online', at: '09:30' }];
        run.graph = {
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
            'workflow-basic': {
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
    a11y: { scenarios: ['workflow-basic'] },
    isolation: { scenario: 'workflow-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'workflow-basic',
        initialFocus: controls + ' button:first-child',
        steps: [
            { key: 'Tab', expectFocus: controls + ' button:nth-child(2)' },
            { key: 'Tab', expectFocus: controls + ' button:nth-child(3)' },
        ],
    }],
    visual: { scenarios: ['workflow-basic'] },
};

narrowRtl(workflow, canvas);

export default workflow;
