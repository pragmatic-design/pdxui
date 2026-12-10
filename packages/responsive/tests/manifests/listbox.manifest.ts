/**
 * MANIFEST — pdx-listbox (#1673)
 *
 * Derived from:
 *  - source: packages/ui/src/listbox/pdx-listbox.pdx
 *      <pdx-listbox name label items label-field value-field disabled-field group-field multiple
 *                   filterable checkmarks> :state(disabled) :state(multiple)
 *        → <div class="pdx-listbox" data-part="root">
 *            [<input type="search" class="pdx-listbox-search" data-part="search"> with filterable]
 *            <div class="pdx-listbox-list" data-part="list" role="listbox" tabindex="0"
 *                 aria-label aria-multiselectable aria-activedescendant>
 *              [<div role="group" data-part="group" aria-labelledby> heading + options] with group-field
 *              <div class="pdx-listbox-option" data-part="option" role="option" id aria-selected
 *                   aria-disabled> × N
 *      The focus stays on the list; aria-activedescendant names the active option. Single: the
 *      arrows move and choose. Multiple: Space toggles. Type-ahead. Form-associated.
 *      `virtual` (#1721): the list is `@for … @virtual`, only the options in view in the DOM, each
 *      with aria-setsize and aria-posinset.
 *  - CSS: packages/design/src/components/listbox.css
 *
 * Conservative rules, true in all 13 themes: the options inside the list, the chosen option's
 * contrast, a disabled option's reduced opacity.
 */
import type { ComponentManifest } from './_types';

const LB = 'section:not([hidden]) [data-test="lb"]';
const OPT = (label: string) => `${LB} [role="option"][data-test-label="${label}"]`;
const PEOPLE = `[
    {"id":"a","name":"Ada","team":"Core"},
    {"id":"g","name":"Grace","team":"Core"},
    {"id":"k","name":"Katherine","team":"Data"},
    {"id":"m","name":"Margaret","team":"Data","off":true}
]`;

export const listbox: ComponentManifest = {
    name: 'listbox',
    tag: 'pdx-listbox',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/listbox'],

    scenarios: [
        {
            id: 'listbox-basic',
            title: 'Listbox — single choice, one option disabled',
            html: `<pdx-listbox data-test="lb" label="Owner" name="owner" value="g" label-field="name" value-field="id"
                disabled-field="off" items='${PEOPLE}'></pdx-listbox>`,
            // A stable hook per option for the keyboard steps: the option's id is generated.
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="lb"]');
                for (let i = 0; i < 40 && !(host && host.querySelector('[role="option"]')); i++) await new Promise(r => requestAnimationFrame(r));
                for (const o of host.querySelectorAll('[role="option"]')) o.setAttribute('data-test-label', o.textContent.trim());`,
        },
        {
            id: 'listbox-multiple-groups',
            title: 'Listbox — several choices, grouped, with check boxes',
            html: `<pdx-listbox data-test="lb" label="Reviewers" multiple checkmarks value='["a","k"]' label-field="name"
                value-field="id" disabled-field="off" group-field="team" items='${PEOPLE}'></pdx-listbox>`,
        },
        {
            // `virtual` (#1721): 2,000 options, only those in view in the DOM. The guard in
            // listbox-virtual.spec.ts walks it with the keyboard.
            id: 'listbox-virtual',
            title: 'Listbox — 2,000 options, only those in view rendered',
            html: `<pdx-listbox data-test="lb" label="Customer" name="customer" virtual></pdx-listbox>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="lb"]');
                host.items = Array.from({ length: 2000 }, (_, i) => ({ value: 'c' + i, label: 'Customer ' + (i + 1) }));
                for (let i = 0; i < 60 && !host.querySelector('[role="option"]'); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            id: 'listbox-filterable',
            title: 'Listbox — with a filter field',
            html: `<pdx-listbox data-test="lb" label="Owner" filterable label-field="name" value-field="id"
                disabled-field="off" items='${PEOPLE}'></pdx-listbox>`,
        },
    ],

    contracts: {
        scenarios: {
            // The window of a virtual list: its options stacked inside the list, the first at its top.
            'listbox-virtual': {
                composition: [
                    {
                        description: 'the options in view are inside the list, from its top',
                        parent: `${LB} [role="listbox"]`,
                        children: {
                            first: `${LB} [role="option"][aria-posinset="1"]`,
                            second: `${LB} [role="option"][aria-posinset="2"]`,
                        },
                        relations: [
                            { description: 'first option within the list (left)', left: 'first.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'first option within the list (right)', left: 'first.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'the second option under the first', left: 'second.top', op: '>=', right: 'first.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            // The value written as an attribute (a JSON array) chooses its options: their check boxes
            // are drawn checked. It was read as one string, and nothing was chosen.
            'listbox-multiple-groups': {
                standalone: [
                    {
                        selector: `${LB} [role="option"][aria-selected="true"] .pdx-listbox-check`,
                        description: "a chosen option's check box is drawn",
                        width: { op: '>', value: 0 },
                    },
                ],
            },
            'listbox-basic': {
                composition: [
                    {
                        description: 'the options are inside the list',
                        parent: `${LB} [role="listbox"]`,
                        children: {
                            first: `${LB} [role="option"]:first-of-type`,
                            chosen: `${LB} [role="option"][aria-selected="true"]`,
                        },
                        relations: [
                            { description: 'first option within the list (left)', left: 'first.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'first option within the list (right)', left: 'first.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'the chosen option below the first', left: 'chosen.top', op: '>', right: 'first.top' },
                        ],
                    },
                ],
                standalone: [
                    {
                        selector: `${LB} [role="option"][aria-disabled="true"]`,
                        description: 'a disabled option has reduced opacity',
                        opacity: { op: '<', value: 1 },
                    },
                    {
                        selector: `${LB} [role="option"][aria-selected="true"]`,
                        description: 'an option is a pointer target',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['listbox-basic', 'listbox-multiple-groups', 'listbox-filterable', 'listbox-virtual'],
    },

    isolation: {
        scenario: 'listbox-basic',
        targets: [{ selector: `${LB} [data-part="root"]`, tolerancePx: 10 }],
    },

    // The list is the tab stop; the arrows move the active option (aria-activedescendant) and,
    // single, choose it; Home and End jump past the disabled last option.
    keyboard: {
        scenario: 'listbox-basic',
        steps: [
            { key: 'Tab', expectFocus: `${LB} [role="listbox"]` },
            { key: 'ArrowDown', expectFocus: `${LB} [role="listbox"]`, expectAttr: { selector: OPT('Katherine'), name: 'aria-selected', value: 'true' } },
            { key: 'ArrowUp', expectFocus: `${LB} [role="listbox"]`, expectAttr: { selector: OPT('Grace'), name: 'aria-selected', value: 'true' } },
            { key: 'End', expectFocus: `${LB} [role="listbox"]`, expectAttr: { selector: OPT('Katherine'), name: 'aria-selected', value: 'true' } },
            { key: 'Home', expectFocus: `${LB} [role="listbox"]`, expectAttr: { selector: OPT('Ada'), name: 'aria-selected', value: 'true' } },
        ],
    },

    visual: {
        scenarios: ['listbox-basic', 'listbox-multiple-groups'],
    },
};

export default listbox;
