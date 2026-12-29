import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const svg = 'section:not([hidden]) pdx-barcode svg';

export const barcode: ComponentManifest = {
    name: 'barcode',
    tag: 'pdx-barcode',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/barcode'],
    scenarios: [{
        id: 'barcode-stock',
        title: 'Vector stock label with quiet zones and a readable caption',
        html: '<pdx-barcode value="A-07-14"></pdx-barcode>',
    }],
    contracts: {
        scenarios: {
            'barcode-stock': {
                standalone: [
                    { selector: svg, description: 'legible stock label', height: { op: '>=', value: 48 } },
                ],
                composition: [{
                    description: 'the identifier is below the bars and retains both quiet zones',
                    parent: svg,
                    children: { bars: svg + ' path', caption: svg + ' text' },
                    relations: [
                        { description: 'left margin', left: 'parent.left', op: '<', right: 'bars.left' },
                        { description: 'right margin', left: 'bars.right', op: '<', right: 'parent.right' },
                        { description: 'caption below bars', left: 'bars.bottom', op: '<=', right: 'caption.top', tolerance: 1 },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['barcode-stock'] },
    isolation: { scenario: 'barcode-stock', targets: [{ selector: svg, tolerancePx: 2 }] },
    keyboard: { scenario: 'barcode-stock' },
    visual: { scenarios: ['barcode-stock'] },
};

narrowRtl(barcode, svg);

export default barcode;
