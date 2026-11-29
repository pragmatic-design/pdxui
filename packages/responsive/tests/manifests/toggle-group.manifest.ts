/**
 * MANIFEST — pdx-toggle-group
 *
 * Source: packages/ui/src/toggle-group/pdx-toggle-group.pdx
 *   HOST <pdx-toggle-group class="pdx-toggle-group" role="radiogroup|group" orientation="horizontal|vertical">
 *        :state(disabled)                       (radiogroup for type="single", group for "multiple")
 *     └── <pdx-toggle> … (display: contents) └── <button class="pdx-toggle-btn" data-part="root">
 *                                               (role="radio" aria-checked | aria-pressed)
 * CSS: packages/design/src/components/toggle.css, generated from variant-sources: the toggles joined in
 * a row, in a column under the host's `orientation="vertical"`.
 *
 * Contracts: the toggles of a group share an edge (no gap, borders collapsed) and a height; a vertical
 * group stacks them on one left edge; a disabled group dims every toggle. No exact px.
 */
import type { ComponentManifest } from './_types';

const ITEMS = ['a', 'b', 'c'].map((v) =>
    `<pdx-toggle data-test="t-${v}" value="${v}">${v.toUpperCase()}</pdx-toggle>`).join('');

// One group per size, each beside the pdx-button of its size (#1515): a toggle group and a button group
// of a size line up.
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
const SIZED = SIZES.map((s) => {
    const size = s === 'md' ? '' : ` size="${s}"`;
    return `<div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:8px">`
        + `<pdx-toggle-group data-test="g-${s}" type="single" label="Size ${s}" value="a"${size}>`
        + `<pdx-toggle value="a">A</pdx-toggle><pdx-toggle value="b">B</pdx-toggle></pdx-toggle-group>`
        + `<pdx-button data-test="b-${s}" variant="outline"${size}>Button</pdx-button></div>`;
}).join('');
const sizedToggle = (s: string) => `section:not([hidden]) [data-test="g-${s}"] pdx-toggle:first-child [data-part="root"]`;
const sizedButton = (s: string) => `section:not([hidden]) [data-test="b-${s}"] [data-part="root"]`;

const FIRST = 'section:not([hidden]) [data-test="t-a"] [data-part="root"]';
const SECOND = 'section:not([hidden]) [data-test="t-b"] [data-part="root"]';
const LAST = 'section:not([hidden]) [data-test="t-c"] [data-part="root"]';

export const toggleGroup: ComponentManifest = {
    name: 'toggle-group',
    tag: 'pdx-toggle-group',
    tier: '1B',
    status: 'wip',
    imports: ['@pdxui/ui/toggle', '@pdxui/ui/button'],

    // ── Scenarios ──
    scenarios: [
        {
            id: 'toggle-group-basic',
            title: 'Toggle group — multiple, two pressed',
            html: `<pdx-toggle-group data-test="group" type="multiple" label="Formatting" value="a,c">${ITEMS}</pdx-toggle-group>`,
        },
        {
            id: 'toggle-group-single',
            title: 'Toggle group — single, a radio group, one checked',
            html: `<pdx-toggle-group data-test="group" type="single" label="Alignment" value="b">${ITEMS}</pdx-toggle-group>`,
        },
        {
            id: 'toggle-group-vertical',
            title: 'Toggle group — vertical, one pressed',
            html: `<pdx-toggle-group data-test="group" type="single" label="Alignment" orientation="vertical" value="b">${ITEMS}</pdx-toggle-group>`,
        },
        {
            id: 'toggle-group-disabled',
            title: 'Toggle group — disabled',
            html: `<pdx-toggle-group data-test="group" type="single" label="Alignment" value="a" disabled>${ITEMS}</pdx-toggle-group>`,
        },
        {
            id: 'toggle-group-sizes',
            title: 'Toggle group — xs, sm, default, lg and xl, each beside the button of its size',
            html: SIZED,
        },
    ],

    // ── Dim. 1: the mathematical contract ──
    contracts: {
        scenarios: {
            'toggle-group-basic': {
                standalone: [
                    { selector: FIRST, description: 'a toggle is a usable target (height >= 28px)', height: { op: '>=', value: 28 } },
                ],
                composition: [
                    {
                        description: 'the toggles are joined in a row: one top, one height, no gap',
                        parent: 'section:not([hidden]) [data-test="group"]',
                        children: { first: FIRST, second: SECOND, last: LAST },
                        relations: [
                            { description: 'same top', left: 'first.top', op: '==', right: 'last.top', tolerance: 1 },
                            { description: 'same height', left: 'first.height', op: '==', right: 'last.height', tolerance: 1 },
                            { description: 'no gap: the second starts where the first ends, borders collapsed', left: 'second.left', op: '<=', right: 'first.right' },
                        ],
                    },
                ],
            },
            'toggle-group-vertical': {
                // A column's inner corners are square: the row's rounding of the first toggle's
                // bottom-left and the last's top-right does not leak into it.
                standalone: [
                    { selector: FIRST, description: 'the first toggle of a column has a square bottom-left corner', radius: { bottomLeft: { op: '==', value: 0 }, bottomRight: { op: '==', value: 0 } } },
                    { selector: SECOND, description: 'a middle toggle of a column is square', radius: { all: { op: '==', value: 0 } } },
                    { selector: LAST, description: 'the last toggle of a column has a square top-right corner', radius: { topLeft: { op: '==', value: 0 }, topRight: { op: '==', value: 0 } } },
                ],
                composition: [
                    {
                        description: 'the toggles are joined in a column: one left edge, no gap',
                        parent: 'section:not([hidden]) [data-test="group"]',
                        children: { first: FIRST, second: SECOND },
                        relations: [
                            { description: 'same left', left: 'first.left', op: '==', right: 'second.left', tolerance: 1 },
                            { description: 'stacked', left: 'second.top', op: '>', right: 'first.top' },
                            { description: 'no gap: the second starts where the first ends, borders collapsed', left: 'second.top', op: '<=', right: 'first.bottom' },
                        ],
                    },
                ],
            },
            'toggle-group-sizes': {
                composition: [
                    {
                        description: 'a size reaches the toggles: heights rise xs < sm < md < lg < xl, each the button\'s of its size',
                        parent: 'section:not([hidden])',
                        children: Object.fromEntries(SIZES.flatMap((s) => [[`t${s}`, sizedToggle(s)], [`b${s}`, sizedButton(s)]])),
                        relations: [
                            ...SIZES.slice(1).map((s, i) => ({
                                description: `${SIZES[i]} < ${s}`, left: `t${SIZES[i]}.height`, op: '<' as const, right: `t${s}.height`,
                            })),
                            ...SIZES.map((s) => ({
                                description: `${s}: the toggle is the button's height`, left: `t${s}.height`, op: '==' as const, right: `b${s}.height`, tolerance: 1,
                            })),
                        ],
                    },
                ],
            },
            'toggle-group-disabled': {
                standalone: [
                    { selector: FIRST, description: 'every toggle of a disabled group is dimmed (opacity < 1)', opacity: { op: '<', value: 1 } },
                    { selector: LAST, description: 'every toggle of a disabled group is dimmed (opacity < 1)', opacity: { op: '<', value: 1 } },
                ],
                states: [
                    {
                        description: 'a disabled group is the custom state :state(disabled)',
                        selector: FIRST,
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="group"]', name: 'disabled' },
                        changes: {},
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // `multiple`: the host is a `group` named by `label`, each toggle a <button> named by its text, its
    // state in aria-pressed. `single`: a `radiogroup` of `radio` buttons with aria-checked.
    a11y: {
        scenarios: ['toggle-group-basic', 'toggle-group-single', 'toggle-group-vertical', 'toggle-group-disabled'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'toggle-group-basic',
        targets: [
            { selector: FIRST, tolerancePx: 10, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA) ──
    // The pattern with a keyboard of its own is the radio group (`single`, the one pdx-button-group's
    // mode="single" measured until #286 moved it here): Tab reaches the checked radio, the one tab stop;
    // the arrows move the focus and aria-checked together and wrap at the ends; Home and End select the
    // first and the last. `multiple`'s arrows move focus only: toggle-group-beta-contract.spec.ts.
    keyboard: {
        scenario: 'toggle-group-single',
        steps: [
            { key: 'Tab', expectFocus: SECOND },
            { key: 'ArrowRight', expectFocus: LAST, expectAttr: { selector: LAST, name: 'aria-checked', value: 'true' } },
            { key: 'ArrowRight', expectFocus: FIRST, expectAttr: { selector: FIRST, name: 'aria-checked', value: 'true' } },
            { key: 'End', expectFocus: LAST, expectAttr: { selector: LAST, name: 'aria-checked', value: 'true' } },
            { key: 'Home', expectFocus: FIRST, expectAttr: { selector: SECOND, name: 'aria-checked', value: 'false' } },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['toggle-group-basic', 'toggle-group-single', 'toggle-group-vertical', 'toggle-group-disabled'],
    },
};

export default toggleGroup;
