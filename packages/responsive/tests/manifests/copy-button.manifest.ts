/**
 * MANIFEST — pdx-copy-button (#1678)
 *
 * Derived from:
 *  - source: packages/ui/src/copy-button/pdx-copy-button.pdx
 *      <pdx-copy-button value from label copied-label error-label feedback-ms variant size icon-only disabled>
 *        <pdx-button data-part="button">
 *          <button class="pdx-button">
 *            <span data-part="icon"/> <span data-part="label"/>
 *        <span class="pdx-sr-only" aria-live="polite"/>
 *  - CSS: packages/design/src/components/copy-button.css (the button is pdx-button's)
 *
 * The copied and failed states need the clipboard, which a scenario page does not grant: the unit
 * test drives them with a stubbed clipboard. Here, the button as it rests: icon beside label, one
 * line, the sizes in order, an icon-only button named by its label.
 */
import type { ComponentManifest } from './_types';

const S = 'section:not([hidden])';

export const copyButton: ComponentManifest = {
    name: 'copy-button',
    tag: 'pdx-copy-button',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/copy-button'],

    scenarios: [
        {
            id: 'copy-button-variants',
            title: 'Copy button — variants, sizes and icon-only',
            html: `
                <div style="display:flex; gap:12px; align-items:center; padding:8px;">
                    <pdx-copy-button data-test="outline" value="sk-123"></pdx-copy-button>
                    <pdx-copy-button data-test="ghost" variant="ghost" value="sk-123"></pdx-copy-button>
                    <pdx-copy-button data-test="sm" size="sm" value="sk-123"></pdx-copy-button>
                    <pdx-copy-button data-test="lg" size="lg" value="sk-123"></pdx-copy-button>
                    <pdx-copy-button data-test="icon" icon-only value="sk-123"></pdx-copy-button>
                </div>`,
        },
    ],

    contracts: {
        scenarios: {
            'copy-button-variants': {
                standalone: [
                    {
                        selector: `${S} [data-test="outline"] button`,
                        description: 'the button is at least a touch-friendly 28px high',
                        height: { op: '>=', value: 28 },
                    },
                ],
                composition: [
                    {
                        description: 'the icon sits before the label, on one line, inside the button',
                        parent: `${S} [data-test="outline"] button`,
                        children: {
                            icon: `${S} [data-test="outline"] [data-part="icon"]`,
                            label: `${S} [data-test="outline"] [data-part="label"]`,
                        },
                        relations: [
                            { description: 'icon before label', left: 'icon.right', op: '<=', right: 'label.left', tolerance: 1 },
                            { description: 'icon inside (left)', left: 'icon.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'label inside (right)', left: 'label.right', op: '<=', right: 'parent.right', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'the sizes keep pdx-button\'s order: sm < md < lg',
                        parent: 'body',
                        children: {
                            sm: `${S} [data-test="sm"] button`,
                            md: `${S} [data-test="outline"] button`,
                            lg: `${S} [data-test="lg"] button`,
                        },
                        relations: [
                            { description: 'sm < md', left: 'sm.height', op: '<', right: 'md.height' },
                            { description: 'md < lg', left: 'md.height', op: '<', right: 'lg.height' },
                        ],
                    },
                    {
                        description: 'icon-only is narrower than the labelled button',
                        parent: 'body',
                        children: {
                            icon: `${S} [data-test="icon"] button`,
                            labelled: `${S} [data-test="outline"] button`,
                        },
                        relations: [
                            { description: 'icon-only narrower', left: 'icon.width', op: '<', right: 'labelled.width' },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['copy-button-variants'],
    },

    isolation: {
        scenario: 'copy-button-variants',
        targets: [{ selector: `${S} [data-test="outline"]`, tolerancePx: 10 }],
    },

    // Tab goes from button to button, the icon-only one included: each is one stop.
    keyboard: {
        scenario: 'copy-button-variants',
        steps: [
            { key: 'Tab', expectFocus: `${S} [data-test="outline"] button` },
            { key: 'Tab', expectFocus: `${S} [data-test="ghost"] button` },
            { key: 'Tab', expectFocus: `${S} [data-test="sm"] button` },
            { key: 'Tab', expectFocus: `${S} [data-test="lg"] button` },
            { key: 'Tab', expectFocus: `${S} [data-test="icon"] button` },
        ],
    },

    visual: {
        scenarios: ['copy-button-variants'],
    },
};

export default copyButton;
