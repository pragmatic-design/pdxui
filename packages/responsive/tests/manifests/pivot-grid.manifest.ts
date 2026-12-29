import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const grid = 'section:not([hidden]) [data-test="pivot"]';
const branch = grid + ' [aria-rowindex="2"] [role="rowheader"] button';

export const pivotGrid: ComponentManifest = {
    name: 'pivot-grid',
    tag: 'pdx-pivot-grid',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/pivot-grid'],
    scenarios: [{
        id: 'pivot-grid-basic',
        title: 'Regional sales with subtotals',
        html: `<pdx-pivot-grid data-test="pivot" label="Regional sales" configurable
            layout='{"rows":["area","shop"],"columns":["quarter"],"measures":["amount",{"aggregate":"count"}]}'
            data='[{"area":"North","shop":"Lyon","quarter":"Q1","amount":45},{"area":"North","shop":"Lille","quarter":"Q2","amount":0}]'>
            </pdx-pivot-grid>`,
    }],
    contracts: {
        scenarios: {
            'pivot-grid-basic': {
                states: [{
                    selector: grid + ' [data-part=toolbar] button', description: 'hover highlights the fields command',
                    trigger: 'hover', changes: { mustDiffer: ['backgroundColor'] },
                }],
                standalone: [{
                    selector: grid + ' [aria-rowindex="2"]',
                    description: 'the first subtotal occupies one virtual row',
                    height: { op: '==', value: 44, tolerance: 1 },
                }],
                composition: [{
                    description: 'the first measure aligns with its heading',
                    parent: grid + ' [role="grid"]',
                    children: {
                        heading: grid + ' [role="columnheader"][aria-colindex="2"]',
                        value: grid + ' [aria-rowindex="2"] [aria-colindex="2"]',
                    },
                    relations: [
                        { description: 'left', left: 'heading.left', op: '==', right: 'value.left', tolerance: 1 },
                        { description: 'right', left: 'heading.right', op: '==', right: 'value.right', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['pivot-grid-basic'] },
    isolation: {
        scenario: 'pivot-grid-basic',
        targets: [{ selector: grid + ' [aria-rowindex="2"]', tolerancePx: 1 }],
    },
    keyboard: [{
        scenario: 'pivot-grid-basic',
        initialFocus: branch,
        steps: [
            { key: 'Enter', expectAttr: { selector: branch, name: 'aria-expanded', value: 'false' }, expectFocus: branch },
            { key: 'Space', expectAttr: { selector: branch, name: 'aria-expanded', value: 'true' }, expectFocus: branch },
        ],
    }],
    visual: { scenarios: ['pivot-grid-basic'] },
};

narrowRtl(pivotGrid, grid, grid + ' [data-part=toolbar] button');

export default pivotGrid;
