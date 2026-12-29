import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="workflow-editor"]';
const canvas = root + ' [data-part="canvas"]';
const controls = root + ' [data-part="toolbar"]';

export const workflowEditor: ComponentManifest = {
    name: 'workflow-editor',
    tag: 'pdx-workflow-editor',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/workflow-editor'],
    scenarios: [{
        id: 'workflow-editor-basic',
        title: 'Release steps',
        html: '<pdx-workflow-editor data-test="workflow-editor" label="Release steps" height="320"></pdx-workflow-editor>',
        setup: `document.querySelector('[data-test="workflow-editor"]').graph = {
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
            'workflow-editor-basic': {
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
    a11y: { scenarios: ['workflow-editor-basic'] },
    isolation: { scenario: 'workflow-editor-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'workflow-editor-basic',
        initialFocus: controls + ' [data-command="step"]',
        steps: [
            { key: 'Tab', expectFocus: controls + ' [data-command="decision"]' },
            { key: 'Tab', expectFocus: controls + ' [data-command="simulate"]' },
        ],
    }],
    visual: { scenarios: ['workflow-editor-basic'] },
};

narrowRtl(workflowEditor, canvas);

export default workflowEditor;
