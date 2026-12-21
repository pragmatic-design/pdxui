/**
 * MANIFEST — pdx-spinner
 *
 * Contracts DERIVED by inspecting the source and the CSS.
 *
 * The source (ui/src/spinner/pdx-spinner.pdx):
 *   - Sizes px: xs(12) sm(16) md(24) lg(32) xl(48). default 'md'.
 *   - The shape (#1618): with no `variant`, the theme's `--pdx-spinner-shape`; `variant` (spinner, arc,
 *     dots, pulse, bars, orbit, bar) overrides it, written on the root as `data-shape`.
 *   - DOM, one for every shape: <span data-part="root" role="status" aria-live="polite" :aria-label>
 *     > <span data-part="indicator"> > three <span class="pdx-spinner-piece">. spinner.css draws them,
 *     and sizes the indicator from the host's `size` variant. Which shape each theme draws is
 *     spinner-shape.spec.ts's.
 *   - The pieces animate, but the indicator's SIZE is fixed → stable to measure.
 *
 * Conservative contracts (true on all 13 themes): no theme redefines the spinner's width and height
 * (spinner.css draws them; they were an inline style before #291), so the geometry is independent of
 * the theme. Only the display and a cautious minimum size are asserted.
 * The animated state (transform/rotate) is NOT asserted: the runner freezes the animations,
 * but the box's size is invariant and enough for the contract.
 */
import type { ComponentManifest } from './_types';

export const spinner: ComponentManifest = {
    name: 'spinner',
    tag: 'pdx-spinner',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/spinner'],

    // ── Scenarios ──
    scenarios: [
        {
            // The theme's shape first (no variant), then each shape by name.
            id: 'spinner-variants',
            title: 'Spinner — the theme\'s shape, then the seven by name',
            html: `
                <div class="row">
                    <pdx-spinner data-test="spin-default" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-ring" variant="spinner" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-arc" variant="arc" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-dots" variant="dots" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-pulse" variant="pulse" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-bars" variant="bars" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-orbit" variant="orbit" label="Loading content"></pdx-spinner>
                    <pdx-spinner data-test="spin-bar" variant="bar" label="Loading content"></pdx-spinner>
                </div>`,
        },
        {
            id: 'spinner-sizes',
            title: 'Spinner — Sizes',
            html: `
                <div class="row">
                    <pdx-spinner data-test="spin-sm" size="sm" label="Loading"></pdx-spinner>
                    <pdx-spinner data-test="spin-md" size="md" label="Loading"></pdx-spinner>
                    <pdx-spinner data-test="spin-lg" size="lg" label="Loading"></pdx-spinner>
                </div>`,
        },
        {
            // Who wins over the size (#2010): the token set on the element beats the `size` attribute, and
            // the attribute beats a size inherited from a subtree. The ring by name: its box is the size.
            id: 'spinner-size-precedence',
            title: 'Spinner — size set on the element and on a subtree, with and without the attribute',
            html: `
                <div class="row" style="--pdx-spinner-size:40px">
                    <pdx-spinner data-test="spin-inherited" variant="spinner" label="Loading"></pdx-spinner>
                    <pdx-spinner data-test="spin-attribute" variant="spinner" size="sm" label="Loading"></pdx-spinner>
                    <pdx-spinner data-test="spin-element" variant="spinner" size="sm" label="Loading" style="--pdx-spinner-size:28px"></pdx-spinner>
                </div>`,
        },
    ],

    // ── Dim. 1: the mathematical contract ──
    contracts: {
        scenarios: {
            'spinner-size-precedence': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="spin-inherited"] [data-part="indicator"]',
                      description: 'without the attribute, a size set on a subtree applies', width: { op: '==', value: 40, tolerance: 0.5 } },
                    { selector: 'section:not([hidden]) [data-test="spin-attribute"] [data-part="indicator"]',
                      description: 'size="sm" beats a size inherited from a subtree', width: { op: '==', value: 16, tolerance: 0.5 } },
                    { selector: 'section:not([hidden]) [data-test="spin-element"] [data-part="indicator"]',
                      description: 'a size set on the element beats size="sm"', width: { op: '==', value: 28, tolerance: 0.5 } },
                ],
            },
            'spinner-variants': {
                standalone: [
                    {
// the outer wrapper <span role="status"> = inline-flex (from the component)
                        selector: 'section:not([hidden]) [data-test="spin-default"] [role="status"]',
                        description: 'spinner status wrapper is inline-flex',
                        display: { op: 'is', value: 'inline-flex' },
                    },
                    {
                        // md container span: width/height = 24px (size 'md' default)
                        // The ring by name: the theme's shape may be a bar, 4px tall (#1618).
                        selector: 'section:not([hidden]) [data-test="spin-ring"] [data-part="indicator"]',
                        description: 'spinner (md) container height >= 16px',
                        height: { op: '>=', value: 16 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="spin-ring"] [data-part="indicator"]',
                        description: 'spinner (md) container width >= 16px',
                        width: { op: '>=', value: 16 },
                    },
                    // The bar is spinner.css's own, a track (the second piece) and a segment (the first).
                    {
                        selector: 'section:not([hidden]) [data-test="spin-bar"] .pdx-spinner-piece:nth-child(2)',
                        description: 'bar shape: the track has a height',
                        height: { op: '>', value: 0 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="spin-bar"] .pdx-spinner-piece:first-child',
                        description: 'bar shape: the segment is painted',
                        backgroundColor: { op: 'isNot', value: 'rgba(0, 0, 0, 0)' },
                    },
                    // Three pieces drawn: the dots and the bars use all three.
                    {
                        selector: 'section:not([hidden]) [data-test="spin-dots"] .pdx-spinner-piece:nth-child(3)',
                        description: 'dots shape: the third dot is drawn',
                        width: { op: '>', value: 0 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="spin-bars"] .pdx-spinner-piece:nth-child(3)',
                        description: 'bars shape: the third bar is drawn',
                        height: { op: '>', value: 0 },
                    },
                ],
                composition: [
                    {
                        // A bar, not a square: wider than tall, and the segment a slice of its track.
                        description: 'bar shape: the segment is a slice of a track wider than tall',
                        parent: 'section:not([hidden]) [data-test="spin-bar"]',
                        children: {
                            track: 'section:not([hidden]) [data-test="spin-bar"] [data-part="indicator"]',
                            bar: 'section:not([hidden]) [data-test="spin-bar"] .pdx-spinner-piece:first-child',
                        },
                        relations: [
                            { description: 'the track is wider than tall', left: 'track.width', op: '>', right: 'track.height' },
                            { description: 'the segment is narrower than its track', left: 'bar.width', op: '<', right: 'track.width' },
                        ],
                    },
                ],
            },
            'spinner-sizes': {
                composition: [
                    {
                        // The size is drawn on the indicator by spinner.css (xs12<sm16<md24<lg32<xl48):
                        // an invariant on every theme, because the design system does not redefine width/height.
                        description: 'size hierarchy: sm < md < lg container size',
                        parent: 'section:not([hidden]) .row',
                        children: {
                            sm: 'section:not([hidden]) [data-test="spin-sm"] [data-part="indicator"]',
                            md: 'section:not([hidden]) [data-test="spin-md"] [data-part="indicator"]',
                            lg: 'section:not([hidden]) [data-test="spin-lg"] [data-part="indicator"]',
                        },
                        relations: [
                            { description: 'sm < md', left: 'sm.height', op: '<', right: 'md.height' },
                            { description: 'md < lg', left: 'md.height', op: '<', right: 'lg.height' },
                        ],
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // The spinner has role="status" + aria-label (the label prop) → accessible text for a screen reader.
    // In the scenarios the label is explicit ("Loading content"), so axe passes cleanly with no disableRules.
    a11y: {
        scenarios: ['spinner-variants'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'spinner-variants',
        targets: [
            // The size is spinner.css's (24px, inline before #291) → it must resist hostile global CSS.
            { selector: 'section:not([hidden]) [data-test="spin-ring"] [data-part="indicator"]', tolerancePx: 8 },
        ],
    },

    // ── Dim. 4: keyboard ──
    // A spinner is NOT interactive → no keyboard pattern (the keyboard block is omitted).

    // ── Dim. 5: visual regression (Docker) ──
    // The runner freezes the animations. No mask (#1618): the first spinner IS the theme's shape, which
    // each theme's baseline is there to show.
    visual: {
        scenarios: ['spinner-variants'],
    },
};

export default spinner;
