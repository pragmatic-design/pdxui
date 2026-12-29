import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="directory"]';
const lead = root + ' [data-person="a"]';
const report = root + ' [data-person="b"]';

export const orgChart: ComponentManifest = {
    name: 'org-chart',
    tag: 'pdx-org-chart',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/org-chart'],
    scenarios: [{
        id: 'org-chart-basic',
        title: 'Product team with two reports',
        html: '<pdx-org-chart data-test="directory" label="Product team" editable creatable context-menu></pdx-org-chart>',
        setup: `document.querySelector('[data-test="directory"]').items = [
            { id: 'a', name: 'Uma Patel', role: 'Director' },
            { id: 'b', name: 'Ada Sun', role: 'Design', manager: 'a' },
            { id: 'c', name: 'Mira Shah', role: 'Operations', manager: 'a' }
        ];`,
    }],
    contracts: {
        scenarios: {
            'org-chart-basic': {
                standalone: [{
                    selector: root + ' [role="tree"]',
                    description: 'the directory keeps its configured viewport',
                    height: { op: '==', value: 440, tolerance: 1 },
                }],
                composition: [{
                    description: 'the manager is above both reports',
                    parent: root + ' [role="tree"]',
                    children: { lead, report, peer: root + ' [data-person="c"]' },
                    relations: [
                        { description: 'space for the connector', left: 'lead.bottom', op: '<=', right: 'report.top', tolerance: 1 },
                        { description: 'the reports share a level', left: 'report.top', op: '==', right: 'peer.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['org-chart-basic'] },
    isolation: { scenario: 'org-chart-basic', targets: [{ selector: lead, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'org-chart-basic',
        initialFocus: lead,
        steps: [
            { key: 'ArrowDown', expectAttr: { selector: report, name: 'aria-selected', value: 'true' }, expectFocus: report },
            { key: 'Home', expectFocus: lead },
            { key: 'ArrowLeft', expectAttr: { selector: lead, name: 'aria-expanded', value: 'false' }, expectFocus: lead },
        ],
    }],
    visual: { scenarios: ['org-chart-basic'] },
};

// The leading arrow collapses a branch, so in RTL it points right.
narrowRtl(orgChart, root, undefined, true);

export default orgChart;
