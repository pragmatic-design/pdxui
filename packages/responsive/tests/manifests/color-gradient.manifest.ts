import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-color-gradient';
const track = root + ' [data-part=track]';
const add = root + ' [data-part=add]';
const first = root + ' [data-stop="0"]';
const second = root + ' [data-stop="1"]';

export const colorGradient: ComponentManifest = {
    name: 'color-gradient',
    tag: 'pdx-color-gradient',
    tier: '3',
    status: 'wip',
    imports: ['@pdxui/ui/color-gradient'],
    scenarios: [{
        id: 'gradient-stops',
        title: 'Edit a translucent gradient',
        html: '<pdx-color-gradient label="Cover" value="linear-gradient(115deg, #155e75 10%, #99f6e480 90%)"></pdx-color-gradient>',
    }, {
        id: 'gradient-disabled',
        title: 'A disabled gradient',
        html: '<pdx-color-gradient label="Cover" disabled value="linear-gradient(115deg, #155e75 10%, #99f6e480 90%)"></pdx-color-gradient>',
    }],
    contracts: {
        scenarios: {
            'gradient-stops': {
                states: [{
                    selector: root + ' [data-part=remove]:disabled', description: 'two remaining stops disable removal',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
                standalone: [track, add].map(selector => ({
                    selector, description: 'the strip and add command are usable targets',
                    height: { op: '>=', value: 32 }, width: { op: '>=', value: 32 },
                })),
                composition: [{
                    description: 'the commands are outside the draggable area',
                    parent: root, children: { track, add },
                    relations: [{ description: 'separate rows', left: 'track.bottom', op: '<=', right: 'add.top' }],
                }],
            },
            // The stops say so with aria-disabled and leave the tab order; the commands are
            // natively disabled and dimmed.
            'gradient-disabled': {
                standalone: [
                    { selector: first + '[aria-disabled="true"][tabindex="-1"]', description: 'a disabled gradient marks its stops and takes them out of the tab order', count: { op: '==', value: 1 } },
                    { selector: root + ' [data-part=reverse]:disabled', description: 'a disabled gradient disables its commands', count: { op: '==', value: 1 } },
                ],
                states: [{
                    selector: root + ' [data-part=reverse]', description: 'a disabled gradient dims its commands',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
            },
        },
    },
    a11y: { scenarios: ['gradient-stops', 'gradient-disabled'] },
    isolation: { scenario: 'gradient-stops', targets: [track, add, first].map(selector => ({ selector, tolerancePx: 1 })) },
    keyboard: [{
        scenario: 'gradient-stops', initialFocus: first,
        steps: [{ key: 'ArrowRight', expectFocus: first }, { key: 'Tab', expectFocus: second }, { key: 'Home', expectFocus: second }],
    }],
    visual: { scenarios: ['gradient-stops'] },
};

narrowRtl(colorGradient, track, add);

export default colorGradient;
