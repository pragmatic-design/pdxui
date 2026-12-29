import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) [data-test="chat"]';
const history = root + ' [data-part="history"]';
const composer = root + ' [data-part="composer"]';

export const chat: ComponentManifest = {
    name: 'chat',
    tag: 'pdx-chat',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/chat'],
    scenarios: [{
        id: 'chat-basic',
        title: 'Book a room',
        html: '<pdx-chat data-test="chat" label="Front desk"></pdx-chat>',
        setup: "Object.assign(document.querySelector('[data-test=chat]'), { draft: 'Thank you!', height: 320, messages: [{ id: 1, role: 'agent', author: 'Mina', text: 'Your room will be ready at 3 pm.' }, { id: 2, role: 'user', text: 'Can I leave my bags?' }, { id: 3, role: 'agent', author: 'Mina', text: 'Yes, from 9 am.' }] });",
    }, {
        // A draft is there, so only `disabled` can be what turns the send action off.
        id: 'chat-disabled',
        title: 'A disabled conversation',
        html: '<pdx-chat data-test="chat-off" label="Front desk" disabled></pdx-chat>',
        setup: "Object.assign(document.querySelector('[data-test=chat-off]'), { draft: 'Thank you!', messages: [{ id: 1, role: 'agent', author: 'Mina', text: 'Your room will be ready at 3 pm.' }] });",
    }],
    contracts: {
        scenarios: {
            'chat-basic': {
                states: [{
                    selector: composer + ' [data-command=send]', description: 'sending clears the draft and dims the empty send action',
                    trigger: 'click', changes: { mustDiffer: ['opacity'] },
                }],
                standalone: [{
                    selector: history, description: 'the history keeps the requested height',
                    height: { op: '==', value: 320, tolerance: 1 },
                }],
                composition: [{
                    description: 'the draft stays outside the scrolling history',
                    parent: root,
                    children: { history, composer },
                    relations: [
                        { description: 'no overlap', left: 'history.bottom', op: '<=', right: 'composer.top', tolerance: 1 },
                    ],
                }],
            },
            // Natively disabled, so neither the field nor the send action is a tab stop.
            'chat-disabled': {
                standalone: ['textarea', '[data-command=send]'].map(part => ({
                    selector: `section:not([hidden]) [data-test="chat-off"] [data-part="composer"] ${part}:disabled`,
                    description: 'a disabled conversation takes the composer out of the tab order',
                    count: { op: '==', value: 1 },
                })),
                states: [{
                    selector: 'section:not([hidden]) [data-test="chat-off"] [data-command=send]', description: 'a disabled conversation dims its send action',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
            },
        },
    },
    a11y: { scenarios: ['chat-basic', 'chat-disabled'] },
    isolation: { scenario: 'chat-basic', targets: [{ selector: history, tolerancePx: 1 }] },
    keyboard: [{
        scenario: 'chat-basic',
        initialFocus: history,
        steps: [
            { key: 'Tab', expectFocus: composer + ' textarea' },
            { key: 'Tab', expectFocus: composer + ' [data-command="send"]' },
            { key: 'Enter', expectFocus: composer + ' textarea' },
        ],
    }],
    visual: { scenarios: ['chat-basic'] },
};

narrowRtl(chat, composer, composer + ' textarea');

export default chat;
