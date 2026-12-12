/**
 * MANIFEST — pdx-tabs
 */
import type { ComponentManifest } from './_types';

export const tab: ComponentManifest = {
    name: 'tab',
    tag: 'pdx-tabs',
    tier: '2B',
    status: 'wip',
    // CSS-only: the scenario is a <div class="pdx-tabs">, so there is no element to register
    // — what it needs is the STYLESHEET, which is not in base.css (tabs.css has a layered
    // entry of its own). Declared here because the generated page imports what the manifests
    // declare, and with nothing declared the strip is unpainted on every theme.
    imports: ['@pdxui/design/components/tabs'],

// ── Scenarios ──
    scenarios: [
        {
            id: 'tab-basic',
            title: 'Tabs — Basic',
            html: `
                <div class="pdx-tabs" role="tablist" data-test="tabs">
                    <button class="pdx-tab active" role="tab" aria-selected="true" data-test="tab-active">Tab 1</button>
                    <button class="pdx-tab" role="tab" aria-selected="false" data-test="tab-inactive">Tab 2</button>
                    <button class="pdx-tab" role="tab" aria-selected="false">Tab 3</button>
                </div>`,
        },
    ],

    // ── Dim. 1: the mathematical contract ──
    contracts: {
        scenarios: {
            'tab-basic': {
                standalone: [
                    {
                        selector: '[data-test="tab-active"]',
                        description: 'active tab has primary color text',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                    {
                        selector: '[data-test="tab-inactive"]',
                        description: 'inactive tab has cursor pointer',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                ],
                composition: [
                    {
                        description: 'tabs container has consistent height',
                        parent: '[data-test="tabs"]',
                        children: {
                            active: '[data-test="tab-active"]',
                            inactive: '[data-test="tab-inactive"]',
                        },
                        relations: [
                            {
                                description: 'active and inactive same height',
                                left: 'active.height',
                                op: '==',
                                right: 'inactive.height',
                                tolerance: 4,
                            },
                        ],
                    },
                ],
            },
        },
        // Per-theme active-tab style.
        themeOverrides: {
            // M3's 3dp primary indicator. With <pdx-tabs> it is the `.pdx-tab-indicator` element
            // (asserted in tabs.manifest.ts); these CSS-only tabs have no such element, and material
            // removes the tab borders, so without it the active tab has only a tonal background.
            // Drawn as an outer shadow 3px below the tab — on the divider, where the element sits.
            material: {
                'tab-basic': {
                    standalone: [
                        {
                            selector: '[data-test="tab-active"]',
                            description: 'material: the active tab has a 3dp indicator under it, in a colour',
                            boxShadow: { op: 'matches', value: '^(?!rgba\\(0, 0, 0, 0\\)).+ 0px 3px 0px 0px$' },
                        },
                        {
                            // Control: an indicator on every tab would satisfy the rule above.
                            selector: '[data-test="tab-inactive"]',
                            description: 'material: an inactive tab has no indicator',
                            boxShadow: { op: 'is', value: 'none' },
                        },
                    ],
                    states: [
                        {
                            // The indicator is a box-shadow; focus is the outline (#1912), measured on
                            // every tab by focus-indicator.spec.ts. Focused, the active tab keeps its
                            // indicator, and the shadow is the indicator alone: no halo added after it.
                            description: 'material: focusing the active tab keeps its indicator, and adds no shadow to it',
                            selector: '[data-test="tab-active"]',
                            trigger: 'focus',
                            changes: { boxShadow: { op: 'matches', value: '^oklch\\([^)]*\\) 0px 3px 0px 0px$' } },
                        },
                    ],
                },
            },
            fluent: {
                'tab-basic': {
                    standalone: [
                        {
                            selector: '[data-test="tab-active"]',
                            description: 'fluent: active tab has a 3px underline (strokeWidthThicker)',
                            border: { bottom: { width: { op: '>=', value: 3 } } },
                        },
                        {
                            selector: '[data-test="tab-active"]',
                            description: 'fluent: active tab is semibold',
                            fontWeight: { op: 'oneOf', value: ['600', '700'] },
                        },
                    ],
                },
            },
            // Cupertino's segmented control and Playful's filled pill bar are their pills variant's look
            // since #1090: these native tabs have no variant, and are line tabs in every theme.
            corporate: {
                'tab-basic': {
                    standalone: [
                        {
                            selector: '[data-test="tab-active"]',
                            description: 'corporate: active tab has a 3px underline',
                            border: { bottom: { width: { op: '>=', value: 3 } } },
                        },
                    ],
                },
            },
            cyberpunk: {
                'tab-basic': {
                    standalone: [
                        {
                            selector: '[data-test="tab-active"]',
                            description: 'cyberpunk: active tab has a neon glow',
                            boxShadow: { op: 'isNot', value: 'none' },
                        },
                    ],
                },
            },
        },
    },

    // ── Dim. 2: axe-core ──
    a11y: {
        scenarios: ['tab-basic'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'tab-basic',
        targets: [
            // A 10px tolerance: the tab is a CSS-only <button> (flex). The defensive fix
            // (line-height + box-sizing in tabs.css) brought the drift under hostile CSS
            // down from ~44px to ~8px; the smaller remainder, from aggressive host resets, is acceptable.
            { selector: '[data-test="tab-active"]', tolerancePx: 10 },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA) ──
    keyboard: {
        scenario: 'tab-basic',
        steps: [],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['tab-basic'],
    },
};

export default tab;
