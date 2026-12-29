import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="plan"]';
const branch = root + ' [data-task="a"] [aria-expanded]';

export const gantt: ComponentManifest = {
    name: 'gantt',
    tag: 'pdx-gantt',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/gantt'],
    scenarios: [{
        id: 'gantt-basic',
        title: 'Project with two tasks and a milestone',
        html: `<pdx-gantt data-test="plan" label="Launch" editable creatable context-menu
            workdays='["2026-06-01","2026-06-02","2026-06-03","2026-06-04","2026-06-05"]'
            tasks='[{"id":"a","title":"Draft","duration":2,"progress":60},{"id":"b","parent":"a","title":"Review","duration":1,"after":["a"]},{"id":"c","title":"Launch","duration":0,"milestone":true,"after":["b"]}]'>
            </pdx-gantt>`,
    }],
    contracts: {
        scenarios: {
            'gantt-basic': {
                states: [{
                    selector: branch, description: 'hover highlights the task disclosure',
                    trigger: 'hover', changes: { mustDiffer: ['backgroundColor'] },
                }],
                standalone: [{
                    selector: root + ' [data-task="a"]',
                    description: 'the first task occupies exactly one timeline row',
                    height: { op: '==', value: 56, tolerance: 1 },
                }],
                composition: [{
                    description: 'labels remain aligned with their bars',
                    parent: root + ' [data-task="a"]',
                    children: {
                        heading: root + ' [data-task="a"] [role="rowheader"]',
                        bar: root + ' [data-task="a"] [data-part="bar"]',
                    },
                    relations: [
                        { description: 'bar starts within the row', left: 'bar.top', op: '>=', right: 'heading.top', tolerance: 1 },
                        { description: 'bar ends within the row', left: 'bar.bottom', op: '<=', right: 'heading.bottom', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['gantt-basic'] },
    isolation: {
        scenario: 'gantt-basic',
        targets: [{ selector: root + ' [data-task="a"]', tolerancePx: 1 }],
    },
    keyboard: [{
        scenario: 'gantt-basic',
        initialFocus: branch,
        steps: [
            { key: 'Enter', expectAttr: { selector: branch, name: 'aria-expanded', value: 'false' }, expectFocus: branch },
            { key: 'Space', expectAttr: { selector: branch, name: 'aria-expanded', value: 'true' }, expectFocus: branch },
        ],
    }],
    visual: { scenarios: ['gantt-basic'] },
};

narrowRtl(gantt, root, root + ' [data-task="a"] [role="rowheader"]');

export default gantt;
