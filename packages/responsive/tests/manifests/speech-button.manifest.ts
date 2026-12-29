import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="speech"]';
const trigger = root + ' [data-part="trigger"]';

export const speechButton: ComponentManifest = {
    name: 'speech-button',
    tag: 'pdx-speech-button',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/speech-button'],
    scenarios: [{
        id: 'speech-button-basic',
        title: 'Dictate a note',
        html: '<pdx-speech-button data-test="speech" label="Dictate a note"></pdx-speech-button>',
        setup: "document.querySelector('[data-test=speech]').provider = turn => { turn.result('', 'Meet at noon'); return () => turn.end(); };",
    }, {
        id: 'speech-button-disabled',
        title: 'A disabled microphone',
        html: '<pdx-speech-button data-test="speech-off" label="Dictate a note" disabled></pdx-speech-button>',
        setup: "document.querySelector('[data-test=speech-off]').provider = turn => { turn.result('', 'Meet at noon'); return () => turn.end(); };",
    }],
    contracts: {
        scenarios: {
            'speech-button-basic': {
                standalone: [{
                    selector: trigger, description: 'the microphone keeps a usable target',
                    height: { op: '>=', value: 32 },
                    width: { op: '>=', value: 32 },
                }],
            },
            // Natively disabled, so the microphone is not a tab stop, and dimmed.
            'speech-button-disabled': {
                standalone: [{
                    selector: 'section:not([hidden]) [data-test="speech-off"] [data-part="trigger"]:disabled',
                    description: 'a disabled microphone leaves the tab order', count: { op: '==', value: 1 },
                }],
                states: [{
                    selector: 'section:not([hidden]) [data-test="speech-off"] [data-part="trigger"]', description: 'a disabled microphone is dimmed',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
            },
        },
    },
    a11y: { scenarios: ['speech-button-basic', 'speech-button-disabled'] },
    isolation: { scenario: 'speech-button-basic', targets: [{ selector: trigger, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'speech-button-basic',
        initialFocus: trigger,
        steps: [
            { key: 'Enter', expectFocus: trigger },
            { key: 'Tab', expectFocus: root + ' [data-part="discard"]' },
        ],
    }],
    visual: { scenarios: ['speech-button-basic'] },
};

narrowRtl(speechButton, root);

export default speechButton;
