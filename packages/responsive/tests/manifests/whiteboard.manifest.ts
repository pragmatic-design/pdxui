import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="whiteboard"]';
const canvas = root + ' [data-part="canvas"]';
const controls = root + ' [data-part="controls"]';

export const whiteboard: ComponentManifest = {
    name: 'whiteboard',
    tag: 'pdx-whiteboard',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/whiteboard'],
    scenarios: [{
        id: 'whiteboard-basic',
        title: 'Workshop notes',
        html: '<pdx-whiteboard data-test="whiteboard" label="Workshop notes" height="320"></pdx-whiteboard>',
    }],
    contracts: {
        scenarios: {
            'whiteboard-basic': {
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
    a11y: { scenarios: ['whiteboard-basic'] },
    isolation: { scenario: 'whiteboard-basic', targets: [{ selector: canvas, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'whiteboard-basic',
        initialFocus: controls + ' button:first-child',
        steps: [
            { key: 'Tab', expectFocus: controls + ' button:nth-child(2)' },
            { key: 'Space', expectAttr: { selector: controls + ' button:nth-child(2)', name: 'aria-pressed', value: 'true' } },
        ],
    }],
    visual: { scenarios: ['whiteboard-basic'] },
};

narrowRtl(whiteboard, canvas);

export default whiteboard;
