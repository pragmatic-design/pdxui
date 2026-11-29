/**
 * MANIFEST — pdx-masked-input
 *
 * A specialised input (the same wrapper pattern as pdx-input): the host renders
 * a `.pdx-input-wrap` with an inner `input.pdx-input`. It formats itself with the mask as
 * you type; its states (`disabled`/`invalid`) are custom states on the host, `:state()` (#286).
 *
 * Conservative contracts: true on every theme. No exact px.
 *
 * An a11y NOTE: the component does NOT forward `aria-label` to the inner <input> (the render
 * binds only value/placeholder/inputmode/disabled/name/aria-invalid). The scenario
 * puts an aria-label on the host anyway, to be fair to the axe test, but a fix is needed
 * (an ariaLabel prop plus :aria-label on the input, as number-input, password, slider and search do).
 * See the report.
 */
import type { ComponentManifest } from './_types';

export const maskedInput: ComponentManifest = {
    name: 'masked-input',
    tag: 'pdx-masked-input',
    tier: '1C',
    status: 'wip',
    imports: ['@pdxui/ui/masked-input'],

    // ── Scenarios ──
    scenarios: [
        {
            id: 'masked-input-basic',
            title: 'Masked Input — Basic (phone)',
            // aria-label: on its own it needs an accessible name (axe's "label" rule).
            // In real use <pdx-form-field> provides it.
            html: `<pdx-masked-input data-test="masked" mask="phone" aria-label="Phone number"></pdx-masked-input>`,
        },
        {
            id: 'masked-input-disabled',
            title: 'Masked Input — Disabled',
            html: `<pdx-masked-input data-test="masked" mask="phone" disabled aria-label="Phone number"></pdx-masked-input>`,
        },
        {
            id: 'masked-input-sizes',
            title: 'Masked Input — Sizes',
            html: `
                <div style="display: flex; flex-direction: column; gap: 12px; max-width: 300px;">
                    <pdx-masked-input data-test="masked-sm" mask="phone" size="sm" aria-label="Small"></pdx-masked-input>
                    <pdx-masked-input data-test="masked-md" mask="phone" aria-label="Medium"></pdx-masked-input>
                    <pdx-masked-input data-test="masked-lg" mask="phone" size="lg" aria-label="Large"></pdx-masked-input>
                </div>`,
        },
        {
            // The longest preset value a form field commonly holds (#1512): an Italian IBAN, 27
            // characters in seven groups, 33 with the spaces, in a field as wide as a form's column.
            id: 'masked-input-iban',
            title: 'Masked Input — IBAN, filled',
            html: `
                <div data-test="column" style="max-width: 360px;">
                    <pdx-masked-input data-test="masked" mask="iban" value="IT60X0542811101000000123456" aria-label="IBAN"></pdx-masked-input>
                </div>`,
        },
    ],

    // ── Dim. 1: the mathematical contract (rules scoped to their scenario) ──
    contracts: {
        scenarios: {
            'masked-input-basic': {
                standalone: [
                    {
                        // Aligned with the input/button minimum (>=28): the dense themes stay valid.
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="root"]',
                        description: 'input wrapper height >= 28px',
                        height: { op: '>=', value: 28 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="root"]',
                        description: 'wrapper radius >= 0 (mai negativo)',
                        radius: { all: { op: '>=', value: 0 } },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="input"]',
                        description: 'inner input has no visible own border',
                        border: {
                            top: { style: { op: 'is', value: 'none' } },
                            left: { style: { op: 'is', value: 'none' } },
                            right: { style: { op: 'is', value: 'none' } },
                        },
                    },
                ],
            },
            'masked-input-disabled': {
                standalone: [
                    {
                        // A state already in the markup: a standalone rule (NOT states/trigger) → no flake.
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="root"]',
                        description: 'disabled wrapper is dimmed (opacity < 1)',
                        opacity: { op: '<', value: 1 },
                    },
                ],
                states: [
                    {
                        description: 'disabled is the custom state :state(disabled)',
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="root"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="masked"]', name: 'disabled' },
                        changes: {},
                    },
                ],
            },
            'masked-input-sizes': {
                composition: [
                    {
                        description: 'size hierarchy: sm < md < lg heights',
                        parent: 'body',
                        children: {
                            sm: '[data-test="masked-sm"] [data-part="root"]',
                            md: '[data-test="masked-md"] [data-part="root"]',
                            lg: '[data-test="masked-lg"] [data-part="root"]',
                        },
                        relations: [
                            { description: 'sm < md', left: 'sm.height', op: '<', right: 'md.height' },
                            { description: 'md < lg', left: 'md.height', op: '<', right: 'lg.height' },
                        ],
                    },
                ],
            },
            'masked-input-iban': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="masked"] [data-part="input"]',
                        description: 'a filled IBAN is shown whole, not cut at the field\'s edge',
                        // 1px: on a box of fractional width the two integers round apart. Editorial's
                        // input is 355.22px wide, clientWidth 355 and scrollWidth 356, with nothing cut
                        // (the same 1 at any column width); a cut IBAN is tens of pixels over.
                        contentOverflowX: { op: '==', value: 0, tolerance: 1 },
                    },
                ],
                composition: [
                    {
                        description: 'the IBAN field stays inside its form column',
                        parent: 'section:not([hidden]) [data-test="column"]',
                        children: {
                            column: 'section:not([hidden]) [data-test="column"]',
                            field: 'section:not([hidden]) [data-test="masked"] [data-part="root"]',
                        },
                        relations: [{ description: 'field inside the column', left: 'field', op: 'contained-in', right: 'column' }],
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    a11y: {
        scenarios: ['masked-input-basic'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'masked-input-basic',
        targets: [
            { selector: 'section:not([hidden]) [data-test="masked"] [data-part="root"]', tolerancePx: 10 },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA) ──
    keyboard: {
        scenario: 'masked-input-basic',
        steps: [
            // Tab lands INSIDE the component (the inner input): what is checked is the containment.
            { key: 'Tab', expectFocusWithin: '[data-test="masked"] [data-part="root"]' },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['masked-input-basic'],
    },
};

export default maskedInput;
