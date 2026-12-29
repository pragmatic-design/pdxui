import type { CompositionRule } from '../integration/ui-components/contracts/types';
import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const bar = 'section:not([hidden]) pdx-share';

function emailGeometry(rtl: boolean): CompositionRule[] {
    return [{
        description: 'the email icon and label fit inside the link',
        parent: bar + ' a',
        children: { icon: bar + ' a [data-part="icon"]', label: bar + ' a [data-part="label"]' },
        relations: [
            { description: 'icon before label', left: rtl ? 'label.right' : 'icon.right', op: '<=', right: rtl ? 'icon.left' : 'label.left', tolerance: 1 },
            { description: 'label fits on the left', left: 'parent.left', op: '<=', right: 'label.left', tolerance: 1 },
            { description: 'label fits on the right', left: 'label.right', op: '<=', right: 'parent.right', tolerance: 1 },
        ],
    }];
}

export const share: ComponentManifest = {
    name: 'share',
    tag: 'pdx-share',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/share'],
    scenarios: [{
        id: 'public-share',
        title: 'Share an article with a native action, copy and email',
        html: '<pdx-share url="https://example.org/article" subject="Reading list"></pdx-share>',
    }],
    contracts: {
        scenarios: {
            'public-share': {
                standalone: [
                    { selector: bar + ' button:first-of-type', description: 'the native action is a usable target', height: { op: '>=', value: 28 } },
                    { selector: bar + ' a', description: 'the email link is a usable target', height: { op: '>=', value: 28 } },
                ],
                composition: emailGeometry(false),
            },
        },
    },
    a11y: { scenarios: ['public-share'] },
    isolation: { scenario: 'public-share', targets: [{ selector: bar + ' a', tolerancePx: 10 }] },
    keyboard: {
        scenario: 'public-share',
        steps: [
            { key: 'Tab', expectFocus: bar + ' button:first-of-type' },
            { key: 'Tab', expectFocus: bar + ' button:nth-of-type(2)' },
            { key: 'Tab', expectFocus: bar + ' a' },
        ],
    },
    visual: { scenarios: ['public-share'] },
};

narrowRtl(share, bar, bar + ' a');

share.contracts!.scenarios['public-share-rtl'].composition = emailGeometry(true);

export default share;
