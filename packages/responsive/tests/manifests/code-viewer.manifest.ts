import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="code-viewer"]';
const viewport = root + ' [data-part=viewport]';
const toolbar = root + ' [data-part=toolbar]';
const find = toolbar + ' [data-command=find]';
const wrap = toolbar + ' [data-command=wrap]';

export const codeViewer: ComponentManifest = {
    name: 'code-viewer',
    tag: 'pdx-code-viewer',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/code-viewer'],
    scenarios: [{
        id: 'code-viewer-basic',
        title: 'Review a component',
        html: '<pdx-code-viewer data-test="code-viewer" label="Badge.pdx" searchable language="pdx" highlight-lines="2"></pdx-code-viewer>',
        setup: `const viewer = document.querySelector('[data-test=code-viewer]');
            viewer.value = '<template>\\n  <strong>{{ count }}</strong>\\n</template>';
            while (!viewer.querySelector('[data-token=tag]')) await new Promise(requestAnimationFrame);`,
    }],
    contracts: {
        scenarios: {
            'code-viewer-basic': {
                states: [{
                    selector: wrap, description: 'hover highlights the wrap control',
                    trigger: 'hover', changes: { mustDiffer: ['backgroundColor'] },
                }],
                standalone: [{
                    selector: viewport, description: 'three lines stay readable',
                    height: { op: '>=', value: 48 },
                }],
                composition: [{
                    description: 'the toolbar leaves the first line visible',
                    parent: root,
                    children: { toolbar, viewport },
                    relations: [
                        { description: 'no overlap', left: 'toolbar.bottom', op: '<=', right: 'viewport.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['code-viewer-basic'] },
    isolation: { scenario: 'code-viewer-basic', targets: [{ selector: viewport, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'code-viewer-basic',
        initialFocus: find,
        steps: [{ key: 'Tab', expectFocus: wrap }],
    }],
    visual: { scenarios: ['code-viewer-basic'] },
};

narrowRtl(codeViewer, viewport, toolbar + ' strong');
export default codeViewer;
