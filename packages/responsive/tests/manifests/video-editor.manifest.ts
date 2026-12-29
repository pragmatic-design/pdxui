import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-video-editor';
const prepare = root + ' [data-part=prepare]';

export const videoEditor: ComponentManifest = {
    name: 'video-editor', tag: 'pdx-video-editor', tier: '6', status: 'wip',
    imports: ['@pdxui/ui/video-editor'],
    scenarios: [{
        id: 'video-editor-start', title: 'Load timeline on request',
        html: '<pdx-video-editor label="Orbits"></pdx-video-editor>',
    }, {
        id: 'video-editor-selection', title: 'Trim the middle of a loaded recording',
        html: '<pdx-video-editor label="Orbits" data-test="timeline-selection" detached></pdx-video-editor>',
        setup: `Object.assign(document.querySelector('[data-test=timeline-selection]'), {
            player: document.createElement('pdx-video-player'), length: 60, elapsed: 30,
            value: { start: 10, end: 50 }
        });`,
    }],
    contracts: { scenarios: {
        'video-editor-selection': {
            standalone: [
                { selector: root + ' [data-part=ruler]', description: 'the selection has a usable rail', width: { op: '>=', value: 160 } },
                { selector: root + ' [aria-keyshortcuts=I]', description: 'the in point remains actionable', height: { op: '>=', value: 24 } },
            ],
            composition: [{
                description: 'the playhead is inside the selected range', parent: root + ' [data-part=ruler]',
                children: { cursor: root + ' [data-part=playhead]', start: root + ' .pdx-slider-thumb-min', end: root + ' .pdx-slider-thumb-max' },
                relations: [
                    { description: 'after start', left: 'start.centerX', op: '<', right: 'cursor.centerX' },
                    { description: 'before end', left: 'cursor.centerX', op: '<', right: 'end.centerX' },
                ],
            }],
        },
        'video-editor-start': {
            standalone: [{ selector: prepare, description: 'timeline activation stays usable',
                width: { op: '>=', value: 32 }, height: { op: '>=', value: 32 } }],
        },
    } },
    a11y: { scenarios: ['video-editor-start', 'video-editor-selection'] },
    isolation: { scenario: 'video-editor-start', targets: [{ selector: prepare, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'video-editor-start', initialFocus: prepare,
        steps: [{ key: 'Enter', expectFocus: prepare }],
    }],
    visual: { scenarios: ['video-editor-start'] },
};

narrowRtl(videoEditor, root, prepare);

export default videoEditor;
