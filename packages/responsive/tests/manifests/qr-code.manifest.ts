import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const svg = 'section:not([hidden]) pdx-qr-code svg';

export const qrCode: ComponentManifest = {
    name: 'qr-code',
    tag: 'pdx-qr-code',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/qr-code'],
    scenarios: [{
        id: 'qr-code-pass',
        title: 'Museum pass with readable quiet zones',
        html: '<pdx-qr-code value="DAY-2027-1524" label="Museum day pass"></pdx-qr-code>',
    }],
    contracts: {
        scenarios: {
            'qr-code-pass': {
                standalone: [
                    { selector: svg, description: 'the code is visible', height: { op: '>=', value: 100 } },
                ],
                composition: [{
                    description: 'the square keeps clear margins on all sides',
                    parent: svg,
                    children: { modules: svg + ' path' },
                    relations: [
                        { description: 'square', left: 'parent.width', op: '==', right: 'parent.height', tolerance: 1 },
                        { description: 'left', left: 'parent.left', op: '<', right: 'modules.left' },
                        { description: 'right', left: 'modules.right', op: '<', right: 'parent.right' },
                        { description: 'top', left: 'parent.top', op: '<', right: 'modules.top' },
                        { description: 'bottom', left: 'modules.bottom', op: '<', right: 'parent.bottom' },
                    ],
                }],
            },
        },
    },
    a11y: { scenarios: ['qr-code-pass'] },
    isolation: { scenario: 'qr-code-pass', targets: [{ selector: svg, tolerancePx: 2 }] },
    keyboard: { scenario: 'qr-code-pass' },
    visual: { scenarios: ['qr-code-pass'] },
};

narrowRtl(qrCode, svg);

export default qrCode;
