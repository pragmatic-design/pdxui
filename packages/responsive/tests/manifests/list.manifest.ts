/**
 * MANIFEST — pdx-list
 *
 * Contracts written by inspecting the source (packages/ui/src/list/pdx-list.pdx) and the CSS
 * (packages/design/src/components/list.css, the .pdx-list* block).
 *
 * DOM structure (host vs inner):
 *   <pdx-list>                          ← HOST: :state(bordered) (the default), :state(dividers) — no class (#292)
 *     <div data-part="overlay">          ← the loading overlay (display:none at rest)
 *     <div data-part="empty">            ← the empty state (display:none when there are items)
 *     <div data-part="list" role="list"> ← the INNER box: a flex column, the items' container
 *       <div data-part="item" role="listitem" data-list-index="0"> ... </div>
 *       ...
 *
 * CRITICAL, host vs inner:
 *   - the border and the radius (:state(bordered)) are on the HOST <pdx-list>, NOT on the list part.
 *   - display:flex / role="list" are on the list part.
 *   - the item parts (role="listitem", flex, align-items:center, min-height:40px)
 *     hold avatar+text+action aligned horizontally.
 *   So: the radius and the border → measure the HOST [data-test="list"]; the items' layout → the list part.
 *
 * Content-driven (a list of items, its height the sum of the rows) → isolation with skipHeight: true.
 *
 * STATES in the markup: clickable is a prop on the component (every item becomes clickable),
 * not a per-item state in the markup → a dedicated standalone scenario (cursor pointer), not a state rule.
 *
 * a11y / KEYBOARD: clickable items take tabindex=0 and Enter/Space emit pdx-click. With
 * selection="single"|"multiple" the list part is role="listbox" and the rows role="option": the
 * selection controller (a chunk loaded after the mount) gives them a roving tabindex, arrows move the
 * focus, Space toggles, Shift+Space takes the range, Ctrl+A takes them all, Enter still emits pdx-click.
 * The keyboard dimension runs on 'list-selection'.
 *
 * VIRTUAL: virtual rows render only what the scroll box shows; the box is capped by
 * --pdx-list-max-height (24rem), which 'list-virtual' measures.
 */
import type { ComponentManifest } from './_types';

export const list: ComponentManifest = {
    name: 'list',
    tag: 'pdx-list',
    tier: '5B',
    status: 'wip',
    imports: ['@pdxui/ui/list'],

    // ── Scenarios ──
    scenarios: [
        {
            id: 'list-basic',
            title: 'List — Basic (bordered, dividers)',
            html: `
                <div style="max-width: 480px;">
                    <pdx-list
                        data-test="list"
                        dividers
                        items='[
                            {"id":1,"name":"Alice Johnson"},
                            {"id":2,"name":"Bob Martin"},
                            {"id":3,"name":"Carol White"}
                        ]'>
                    </pdx-list>
                </div>`,
        },
        {
            id: 'list-clickable',
            title: 'List — Clickable items',
            html: `
                <div style="max-width: 480px;">
                    <pdx-list
                        data-test="list-clickable"
                        clickable
                        items='[
                            {"id":1,"name":"Inbox"},
                            {"id":2,"name":"Drafts"}
                        ]'>
                    </pdx-list>
                </div>`,
        },
        {
            // Two lists on a page are told apart by name (#1053): an aria-label or an aria-labelledby
            // written on the host, which the list writes on its role="list" element.
            id: 'list-named',
            title: 'List — Named lists',
            html: `
                <div style="max-width: 480px;">
                    <pdx-list data-test="by-label" aria-label="Comments"
                        items='[{"id":1,"name":"Looks good"}]'></pdx-list>
                    <h3 id="tasks-heading">Tasks</h3>
                    <pdx-list data-test="by-labelledby" aria-labelledby="tasks-heading"
                        items='[{"id":1,"name":"Call the client"}]'></pdx-list>
                </div>`,
        },
        {
            // A listbox (#1705). The selection controller is a chunk the list imports once `selection`
            // is set, so the options get their roving tabindex a little after the mount: wait for it.
            id: 'list-selection',
            title: 'List — Multiple selection',
            html: `
                <div style="max-width: 480px;">
                    <pdx-list
                        data-test="list-select"
                        selection="multiple"
                        clickable
                        aria-label="Team members"
                        dividers
                        items='[
                            {"id":1,"name":"Ada Lovelace"},
                            {"id":2,"name":"Alan Turing"},
                            {"id":3,"name":"Grace Hopper"},
                            {"id":4,"name":"Edsger Dijkstra"}
                        ]'>
                    </pdx-list>
                </div>`,
            setup: `
                const first = () => document.querySelector('section:not([hidden]) [data-test="list-select"] [role="option"][data-list-index="0"]');
                for (let i = 0; i < 60 && !(first() && first().getAttribute('tabindex') === '0'); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // 2,000 rows (#1705): only those in the scroll box are in the page.
            id: 'list-virtual',
            title: 'List — Virtual rows',
            html: `
                <div style="max-width: 480px;">
                    <pdx-list data-test="list-virtual" virtual item-height="40" aria-label="Contacts"></pdx-list>
                </div>`,
            setup: `
                const list = document.querySelector('section:not([hidden]) [data-test="list-virtual"]');
                list.items = Array.from({ length: 2000 }, (_, i) => ({ id: i + 1, name: 'Contact ' + (i + 1) }));
                const rows = () => list.querySelectorAll('[data-part="item"]').length;
                for (let i = 0; i < 60 && rows() === 0; i++) await new Promise(r => requestAnimationFrame(r));`,
        },
    ],

    // ── Dim. 1: the mathematical contract ──
    contracts: {
        scenarios: {
            'list-basic': {
                standalone: [
                    {
                        // THE INNER BOX: the items' container is a flex column.
                        selector: 'section:not([hidden]) [data-test="list"] [data-part="list"]',
                        description: 'inner list container is a flex/block column box (display set)',
                        display: { op: 'oneOf', value: ['flex', 'block', 'grid'] },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="list"] [data-part="list"]',
                        description: 'inner list is tall enough to hold the rows (content-driven)',
                        height: { op: '>=', value: 40 },
                    },
                    {
                        // THE HOST: the border and the radius live here (:state(bordered)), not on the list part.
                        selector: 'section:not([hidden]) [data-test="list"]',
                        description: 'bordered list host has non-negative radius (metro/cyberpunk may zero it)',
                        radius: { all: { op: '>=', value: 0 } },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="list"]',
                        description: 'bordered list host has a visible outer border',
                        border: { all: { width: { op: '>=', value: 0.5 } } },
                    },
                    {
                        // Item: a row tall enough to hold avatar+text+action.
                        selector: 'section:not([hidden]) [data-test="list"] [data-part="item"]',
                        description: 'list item row is at least min-height tall',
                        height: { op: '>=', value: 36 },
                    },
                ],
                // Composition: the items are aligned and contained in the inner list box; the first
                // item is vertically above the second (a stacking column) and does not cross the edges.
                composition: [
                    {
                        description: 'list items are stacked and contained within the inner list box',
                        parent: 'section:not([hidden]) [data-test="list"] [data-part="list"]',
                        children: {
                            listbox: 'section:not([hidden]) [data-test="list"] [data-part="list"]',
                            first: 'section:not([hidden]) [data-test="list"] [data-part="item"][data-list-index="0"]',
                            second: 'section:not([hidden]) [data-test="list"] [data-part="item"][data-list-index="1"]',
                        },
                        relations: [
                            { description: 'first item within list', left: 'first', op: 'contained-in', right: 'listbox' },
                            { description: 'second item within list', left: 'second', op: 'contained-in', right: 'listbox' },
                            {
                                description: 'items share the same left edge (aligned column)',
                                left: 'first',
                                op: 'flush-left',
                                right: 'second',
                                tolerance: 1,
                            },
                            {
                                description: 'first item sits above the second (vertical stacking)',
                                left: 'first.bottom',
                                op: '<=',
                                right: 'second.bottom',
                                tolerance: 1,
                            },
                            {
                                description: 'item right edge does not overflow the list right edge',
                                left: 'first.right',
                                op: '<=',
                                right: 'listbox.right',
                                tolerance: 1,
                            },
                        ],
                    },
                ],
            },
            'list-clickable': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="list-clickable"] [data-part="item"].pdx-list-item-clickable',
                        description: 'clickable list item has cursor pointer',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                ],
            },
            'list-selection': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="list-select"] [role="option"]',
                        description: 'an option has cursor pointer',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="list-select"] [data-part="check"]',
                        description: 'the check box of a multiple-selection option is at least 14px wide',
                        width: { op: '>=', value: 14 },
                    },
                ],
                // The row's own background also changes on hover, which a click brings with it: the
                // check box changes only when its row is selected, so the click is measured there.
                states: [
                    {
                        description: 'a click selects the option: its check box fills',
                        selector: 'section:not([hidden]) [data-test="list-select"] [data-list-index="0"] [data-part="check"]',
                        trigger: 'click',
                        changes: { mustDiffer: ['backgroundColor'] },
                    },
                ],
            },
            'list-virtual': {
                standalone: [
                    {
                        // 2,000 rows of 40px would be 80,000px: the box is capped and scrolls instead.
                        selector: 'section:not([hidden]) [data-test="list-virtual"] [data-part="list"]',
                        description: 'the virtual list box is capped by --pdx-list-max-height (24rem)',
                        height: { op: '<=', value: 400 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="list-virtual"] [data-part="list"]',
                        description: 'the virtual list box is tall enough to show rows',
                        height: { op: '>=', value: 120 },
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // The inner box uses role="list" + role="listitem", or role="listbox" + role="option" with a
    // selection; virtual rows carry aria-setsize/aria-posinset. No disableRules.
    a11y: {
        scenarios: ['list-basic', 'list-named', 'list-selection', 'list-virtual'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'list-basic',
        targets: [
            // A content-driven container (items): skip height, assert width/radius/border (host).
            { selector: 'section:not([hidden]) [data-test="list"]', tolerancePx: 12, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA listbox, multi-select) ──
    keyboard: {
        scenario: 'list-selection',
        initialFocus: 'section:not([hidden]) [data-test="list-select"] [data-list-index="0"]',
        steps: [
            { key: 'ArrowDown', expectFocus: 'section:not([hidden]) [data-test="list-select"] [data-list-index="1"]' },
            {
                key: 'Space',
                expectAttr: { selector: 'section:not([hidden]) [data-test="list-select"] [data-list-index="1"]', name: 'aria-selected', value: 'true' },
                expectEvent: { selector: 'section:not([hidden]) [data-test="list-select"]', name: 'selected-change' },
            },
            { key: 'ArrowDown', expectFocus: 'section:not([hidden]) [data-test="list-select"] [data-list-index="2"]' },
            { key: 'ArrowDown', expectFocus: 'section:not([hidden]) [data-test="list-select"] [data-list-index="3"]' },
            // The range from the last option chosen (index 1) to the focused one (index 3).
            { key: 'Shift+Space', expectAttr: { selector: 'section:not([hidden]) [data-test="list-select"] [data-list-index="2"]', name: 'aria-selected', value: 'true' } },
            { key: 'Control+a', expectAttr: { selector: 'section:not([hidden]) [data-test="list-select"] [data-list-index="0"]', name: 'aria-selected', value: 'true' } },
            // Enter activates the row of a clickable list and does not change the selection.
            {
                key: 'Enter',
                expectEvent: { selector: 'section:not([hidden]) [data-test="list-select"]', name: 'pdx-click' },
                expectAttr: { selector: 'section:not([hidden]) [data-test="list-select"] [data-list-index="3"]', name: 'aria-selected', value: 'true' },
            },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['list-basic'],
    },
};

export default list;
