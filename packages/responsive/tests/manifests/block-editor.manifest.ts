import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="block-editor"]';
const sheet = root + ' .pdx-be-sheet';
const controls = root + ' [data-part="toolbar"]';

export const blockEditor: ComponentManifest = {
    name: 'block-editor',
    tag: 'pdx-block-editor',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/block-editor'],
    scenarios: [{
        id: 'block-editor-basic',
        title: 'Edit a trip report',
        html: '<pdx-block-editor data-test="block-editor" label="Trip report"></pdx-block-editor>',
        // The drag module enables the handles after the first render.
        setup: `const editor = document.querySelector('[data-test=block-editor]');
            editor.value = { version: 2, blocks: [
                { id: 1, type: 'heading', text: 'Sailing north' },
                { id: 2, type: 'text', text: 'Leave the harbour before sunrise.' },
                { id: 3, type: 'task', checked: false, text: 'Choose a cover' }
            ] };
            while (editor.querySelectorAll('button[data-part=handle]:enabled').length !== 3) {
                await new Promise(requestAnimationFrame);
            }`,
    }],
    contracts: {
        scenarios: {
            'block-editor-basic': {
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
    a11y: { scenarios: ['block-editor-basic'] },
    isolation: { scenario: 'block-editor-basic', targets: [{ selector: sheet, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'block-editor-basic',
        initialFocus: sheet + ' li:first-child [data-part="handle"]',
        steps: [
            { key: 'Tab', expectFocus: sheet + ' li:first-child [data-command="actions"]' },
            { key: 'Tab', expectFocus: sheet + ' li:first-child textarea' },
        ],
    }],
    visual: { scenarios: ['block-editor-basic'] },
};

narrowRtl(blockEditor, sheet);

export default blockEditor;
