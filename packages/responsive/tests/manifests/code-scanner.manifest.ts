import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-code-scanner';
const camera = root + ' [data-part=camera]';
const file = root + ' [data-part=file]';

export const codeScanner: ComponentManifest = {
    name: 'code-scanner',
    tag: 'pdx-code-scanner',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/code-scanner'],
    scenarios: [{
        id: 'code-scanner-basic',
        title: 'Read an admission pass',
        html: '<pdx-code-scanner formats="qr_code"></pdx-code-scanner>',
    }, {
        id: 'code-scanner-disabled',
        title: 'A disabled scanner',
        html: '<pdx-code-scanner formats="qr_code" disabled></pdx-code-scanner>',
    }],
    contracts: {
        scenarios: {
            'code-scanner-basic': {
                standalone: [camera, file].map(selector => ({
                    selector, description: 'the input choice stays usable',
                    height: { op: '>=', value: 32 },
                    width: { op: '>=', value: 32 },
                })),
            },
            // Natively disabled, so neither input choice is a tab stop, and dimmed.
            'code-scanner-disabled': {
                standalone: [camera, file].map(selector => ({
                    selector: selector + ':disabled', description: 'a disabled scanner takes the input choice out of the tab order',
                    count: { op: '==', value: 1 },
                })),
                states: [{
                    selector: camera, description: 'a disabled scanner dims its input choice',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
            },
        },
    },
    a11y: { scenarios: ['code-scanner-basic', 'code-scanner-disabled'] },
    isolation: { scenario: 'code-scanner-basic', targets: [camera, file].map(selector => ({ selector, tolerancePx: 1 })) },
    keyboard: [{
        scenario: 'code-scanner-basic',
        initialFocus: camera,
        steps: [{ key: 'Tab', expectFocus: file }],
    }],
    visual: { scenarios: ['code-scanner-basic'] },
};

narrowRtl(codeScanner, camera, file);

export default codeScanner;
