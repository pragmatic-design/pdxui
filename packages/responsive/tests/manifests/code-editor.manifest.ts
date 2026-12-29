import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="code-editor"]';
const viewport = root + ' .pdx-code-port';
const controls = root + ' [data-part="toolbar"]';

export const codeEditor: ComponentManifest = {
    name: 'code-editor',
    tag: 'pdx-code-editor',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/code-editor'],
    scenarios: [{
        id: 'code-editor-basic',
        title: 'Edit shipping rules',
        html: '<pdx-code-editor data-test="code-editor" label="shipping.ts" language="typescript" height="320"></pdx-code-editor>',
        // The native editing surface loads on demand. A line count alone can
        // appear while the textarea and syntax layer are still empty.
        setup: `const editor = document.querySelector('[data-test=code-editor]');
            const source = 'const threshold = 75;\\nconst fee = 4.5;\\nexport const delivery = total => total >= threshold ? 0 : fee;';
            editor.value = source;
            while (editor.querySelector('textarea:not([readonly])')?.value !== source) {
                await new Promise(requestAnimationFrame);
            }`,
    }],
    contracts: {
        scenarios: {
            'code-editor-basic': {
                states: [{
                    selector: controls + ' [data-command=find]', description: 'hover highlights Find',
                    trigger: 'hover', changes: { mustDiffer: ['backgroundColor'] },
                }],
                standalone: [{
                    selector: viewport, description: 'the viewport reserves the configured height',
                    height: { op: '==', value: 320, tolerance: 1 },
                }],
                composition: [{
                    description: 'the toolbar stays outside the text area',
                    parent: root,
                    children: { controls, viewport },
                    relations: [
                        { description: 'no overlap', left: 'controls.bottom', op: '<=', right: 'viewport.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['code-editor-basic'] },
    isolation: { scenario: 'code-editor-basic', targets: [{ selector: viewport, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'code-editor-basic',
        initialFocus: controls + ' [data-command="find"]',
        steps: [
            { key: 'Tab', expectFocus: root + ' textarea' },
            { key: 'Tab', expectFocus: root + ' [data-command="go"]' },
        ],
    }],
    visual: { scenarios: ['code-editor-basic'] },
};

narrowRtl(codeEditor, viewport, controls + ' strong');

export default codeEditor;
