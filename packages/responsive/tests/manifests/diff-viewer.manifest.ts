import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="diff-viewer"]';
const sheet = root + ' [data-part="sheet"]';
const controls = root + ' [data-part="toolbar"]';

export const diffViewer: ComponentManifest = {
    name: 'diff-viewer',
    tag: 'pdx-diff-viewer',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/diff-viewer'],
    scenarios: [{
        id: 'diff-viewer-basic',
        title: 'Review pricing changes',
        html: '<pdx-diff-viewer data-test="diff-viewer" label="pricing.ts"></pdx-diff-viewer>',
        setup: "Object.assign(document.querySelector('[data-test=diff-viewer]'), { original: 'const seats = 2;\\nconst rate = 14;\\nreturn rate * seats;', modified: 'const seats = 4;\\nconst rate = 12;\\nreturn rate * seats;' });",
    }],
    contracts: {
        scenarios: {
            'diff-viewer-basic': {
                standalone: [{
                    selector: sheet, description: 'the sheet fits at least three text lines',
                    height: { op: '>=', value: 72, tolerance: 1 },
                }],
                composition: [{
                    description: 'the toolbar stays outside the text area',
                    parent: root,
                    children: { controls, sheet },
                    relations: [
                        { description: 'no overlap', left: 'controls.bottom', op: '<=', right: 'sheet.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['diff-viewer-basic'] },
    isolation: { scenario: 'diff-viewer-basic', targets: [{ selector: sheet, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'diff-viewer-basic',
        initialFocus: controls + ' [data-command="unified"]',
        steps: [
            { key: 'Tab', expectFocus: controls + ' [data-command="split"]' },
            { key: 'Tab', expectFocus: controls + ' [data-command="find"]' },
        ],
    }],
    visual: { scenarios: ['diff-viewer-basic'] },
};

narrowRtl(diffViewer, sheet);

export default diffViewer;
