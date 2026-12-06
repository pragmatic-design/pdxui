/**
 * MANIFEST — pdx-highlight (#1680)
 *
 * Derived from:
 *  - source: packages/ui/src/highlight/pdx-highlight.pdx
 *      <pdx-highlight text query match-all ignore-case locale>
 *        <span class="pdx-highlight" data-part="root">plain <mark data-part="mark">matched</mark> plain</span>
 *  - CSS: packages/design/src/components/highlight.css (the highlighter pen of #1521)
 *
 * Text, not a control: no keyboard dimension. The mark's contrast is measured here in each theme's
 * own scheme, and in both schemes by highlight-mark-contrast.spec.ts.
 */
import type { ComponentManifest } from './_types';

const S = 'section:not([hidden])';

export const highlight: ComponentManifest = {
    name: 'highlight',
    tag: 'pdx-highlight',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/highlight'],

    scenarios: [
        {
            id: 'highlight-text',
            title: 'Highlight — a query marked in a text',
            html: `
                <p data-test="para" style="max-width: 360px; padding: 8px;">
                    <pdx-highlight data-test="hl" text="Café au lait, café crème and a cafeteria" query="cafe"></pdx-highlight>
                </p>`,
        },
    ],

    contracts: {
        scenarios: {
            'highlight-text': {
                standalone: [
                    {
                        selector: `${S} [data-test="hl"] mark`,
                        description: 'three marks: «Café», «café» and the «cafe» of cafeteria',
                        count: { op: '==', value: 3 },
                    },
                    {
                        selector: `${S} [data-test="hl"] mark`,
                        description: 'a marked word reads on the highlighter (AA)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                ],
                composition: [
                    {
                        description: 'a mark sits on the line of the text around it',
                        parent: `${S} [data-test="para"]`,
                        children: {
                            mark: `${S} [data-test="hl"] mark`,
                            root: `${S} [data-test="hl"] [data-part="root"]`,
                        },
                        relations: [
                            { description: 'mark starts the line', left: 'mark.left', op: '==', right: 'root.left', tolerance: 1 },
                            { description: 'mark inside the paragraph (right)', left: 'mark.right', op: '<=', right: 'parent.right', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['highlight-text'],
    },

    isolation: {
        scenario: 'highlight-text',
        targets: [{ selector: `${S} [data-test="hl"] mark`, tolerancePx: 10 }],
    },

    visual: {
        scenarios: ['highlight-text'],
    },
};

export default highlight;
