import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const pane = 'section:not([hidden]) [data-test="local-note"]';
const content = pane + ' pre';

export const filePreview: ComponentManifest = {
    name: 'file-preview',
    tag: 'pdx-file-preview',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/file-preview'],
    scenarios: [{
        id: 'file-preview-note',
        title: 'Review a local delivery note',
        html: '<pdx-file-preview data-test="local-note"></pdx-file-preview>',
        setup: `document.querySelector('[data-test="local-note"]').file =
            new File(['Collect at the south entrance.'], 'delivery.txt', { type: 'text/plain' });`,
    }],
    contracts: {
        scenarios: {
            'file-preview-note': {
                standalone: [{
                    selector: content, description: 'the note is legible',
                    height: { op: '>=', value: 12, tolerance: 1 },
                }],
                composition: [{
                    description: 'the displayed text fits under the name',
                    parent: pane,
                    children: { title: pane + ' [data-part="previewName"]', content },
                    relations: [
                        { description: 'the text follows the title', left: 'title.bottom', op: '<=', right: 'content.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['file-preview-note'] },
    isolation: { scenario: 'file-preview-note', targets: [{ selector: content, tolerancePx: 1 }] },
    keyboard: { scenario: 'file-preview-note', initialFocus: content, tabReachesAll: pane },
    visual: { scenarios: ['file-preview-note'] },
};

narrowRtl(filePreview, content, content);

export default filePreview;
