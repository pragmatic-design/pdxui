/**
 * MANIFEST — pdx-data-grid
 *
 * Contracts derived from the source (packages/ui/src/data-grid/*, grid-a11y.ts for the keyboard and the ARIA)
 * and from the CSS (packages/design/src/components/data-grid.css).
 *
 * ── DOM structure (light DOM, built imperatively in an rAF) ──
 *   <pdx-data-grid label="People">
 *     <div class="pdx-dg-root">
 *       <div class="pdx-dg">                                   ← wrapper: toolbar, group bar, grid, empty, pager
 *         [<div class="pdx-dg-toolbar" role="toolbar" aria-label>]
 *         <div class="pdx-dg-scroll" role="grid" aria-label     ← THE GRID: header + filters + body + totals
 *              aria-rowcount aria-colcount [aria-multiselectable]>
 *           <div class="pdx-dg-header" role="row" aria-rowindex="1">
 *             [<div class="pdx-dg-th pdx-dg-checkbox" role="columnheader"><input type="checkbox" aria-label="Select all">]
 *             <div class="pdx-dg-th" role="columnheader" data-field aria-sort>     ← aria-sort only when sortable
 *               <button class="pdx-dg-sort-btn">label + caret</button>             ← the sort command
 *               [<button class="pdx-dg-filter-icon" aria-label="Filter {col}">]   ← without the filter row
 *           [<div class="pdx-dg-filter-row" role="row" data-dg-nav-skip>          ← the arrows skip it
 *              <div role="gridcell"><pdx-input aria-label="Filter {col}">]
 *           <div class="pdx-dg-body" role="rowgroup">
 *             [<div class="pdx-dg-group-row" role="row"><div role="gridcell" aria-colspan>
 *                <button class="pdx-dg-group-toggle" aria-expanded aria-label="Category: Books, 2 rows">]
 *             <div class="pdx-dg-row" role="row" data-row-id aria-rowindex [aria-selected]>
 *               <div class="pdx-dg-td" role="gridcell" data-field>…
 *         <div class="pdx-dg-empty" role="status">
 *         <pdx-pagination>
 *
 * ── Tastiera (APG data grid) ──
 *   ONE tab stop across the cells, the header included: the cell, or its single control (a checkbox,
 *   the sort button, a group toggle) marked data-dg-widget. Arrows, Home/End,
 *   Ctrl+Home/End, PageUp/PageDown; Enter and Space on the sort button sort.
 *
 * ── Contracts: conservative, universal over the 13 themes ──
 *   The sort button sits inside its own header, and the header lines up with the
 *   column it heads: the button took the label's place, and must move nothing.
 */
import type { ComponentManifest } from './_types';

const COLUMNS = `[
    {"field":"name","header":"Name","sortable":true},
    {"field":"city","header":"City","sortable":false},
    {"field":"category","header":"Category","sortable":false}
]`;
const PEOPLE = `[
    {"id":1,"name":"Ada","city":"Torino","category":"Books"},
    {"id":2,"name":"Grace","city":"Milano","category":"Books"},
    {"id":3,"name":"Katherine","city":"Torino","category":"Music"}
]`;
const NARROW_COLUMNS = `[
    {"field":"code","header":"Code","sortable":true,"width":100},
    {"field":"name","header":"Name","sortable":true}
]`;
const PARTS = `[
    {"id":1,"code":"A1","name":"Bearing"},
    {"id":2,"code":"B2","name":"Gasket"}
]`;
/** City and Category as quick filters, Name searched. */
const QUICK_COLUMNS = `[
    {"field":"name","header":"Name","sortable":true,"searchable":true},
    {"field":"city","header":"City","quickFilter":true},
    {"field":"category","header":"Category","quickFilter":true}
]`;
/** Five columns: as a table at 360px they overflow sideways, which is what the cards replace (#1614). */
const ORDER_COLUMNS = `[
    {"field":"customer","header":"Customer","sortable":true},
    {"field":"city","header":"City","width":140},
    {"field":"status","header":"Status","width":120},
    {"field":"date","header":"Date","width":130},
    {"field":"total","header":"Total","type":"currency","sortable":true,"width":120}
]`;
const ORDERS = `[
    {"id":1,"customer":"Ada Lovelace","city":"Torino","status":"Paid","date":"2026-11-02","total":120},
    {"id":2,"customer":"Grace Hopper","city":"Milano","status":"Open","date":"2026-11-14","total":80},
    {"id":3,"customer":"Katherine Johnson","city":"Roma","status":"Paid","date":"2026-11-20","total":240}
]`;
/** A folder tree, nested (#1670): `src` holds two files and `lib`, which holds one. */
const TREE_COLUMNS = `[
    {"field":"name","header":"Name"},
    {"field":"size","header":"Size (KB)","type":"number","width":120}
]`;
const TREE_FILES = `[
    {"id":1,"name":"src","size":30,"children":[
        {"id":2,"name":"index.ts","size":10},
        {"id":3,"name":"util.ts","size":15},
        {"id":4,"name":"lib","size":5,"children":[{"id":5,"name":"format.ts","size":5}]}
    ]},
    {"id":6,"name":"README.md","size":1}
]`;
const DG = 'section:not([hidden]) [data-test="dg"]';
const DG_WIDE = 'section:not([hidden]) [data-test="dg-wide"]';
const CODE_TH = `${DG} .pdx-dg-th[data-field="code"]`;

export const dataGrid: ComponentManifest = {
    name: 'data-grid',
    tag: 'pdx-data-grid',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/data-grid'],

    // ── Scenarios ──
    scenarios: [
        {
            id: 'data-grid-basic',
            title: 'Data grid — read-only, a sortable column, named',
            html: `
                <pdx-data-grid data-test="dg" label="People" columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            // Rows that open something say so, through the prop and the design system's CSS.
            id: 'data-grid-row-clickable',
            title: 'Data grid — rows that open a record (row-clickable)',
            html: `
                <pdx-data-grid data-test="dg" label="People" row-clickable columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            id: 'data-grid-select-filter',
            title: 'Data grid — multiple selection and the inline filter row',
            html: `
                <pdx-data-grid data-test="dg" label="People" selection="multiple" filterable
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            // A radio per row, one name for the grid, no select-all (#1526).
            id: 'data-grid-single-select',
            title: 'Data grid — single selection',
            html: `
                <pdx-data-grid data-test="dg" label="People" selection="single"
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            id: 'data-grid-grouped-toolbar',
            title: 'Data grid — grouped by category, with the toolbar',
            // `group-by`, the kebab form: an Array/Object prop is read at mount.
            html: `
                <pdx-data-grid data-test="dg" label="People" show-toolbar group-by='[{"field":"category"}]'
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            // A rectangle of cells (#1672): Name and City of the first two rows, selected by a drag in
            // the setup, so axe and the baseline see the marked cells and their outline.
            id: 'data-grid-cell-range',
            title: 'Data grid — a rectangle of cells selected (cell-selection)',
            html: `
                <pdx-data-grid data-test="dg" label="People" cell-selection
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                for (let i = 0; i < 40 && !(host && host.querySelector('.pdx-dg-row')); i++) await new Promise(r => requestAnimationFrame(r));
                const at = (id, f) => host.querySelector('.pdx-dg-row[data-row-id="' + id + '"] [data-field="' + f + '"]');
                at(1, 'name').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
                at(2, 'city').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, buttons: 1 }));
                document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
                await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // Tree data (#1670): nested rows, two levels open — a treegrid, its rows with their level,
            // the toggles in the first column, indented by depth.
            id: 'data-grid-tree',
            title: 'Data grid — tree data, nested rows, two levels open',
            html: `
                <pdx-data-grid data-test="dg" label="Files" tree-children="children" tree-expanded='[1,4]'
                    columns='${TREE_COLUMNS}' data='${TREE_FILES}'></pdx-data-grid>`,
        },
        {
            // The toolbar with an active filter: its chip and the clear-all button exist only then, so
            // no other axe scenario meets them. Only Dim 2.
            id: 'data-grid-filtered-toolbar',
            title: 'Data grid — the toolbar with an active filter',
            html: `
                <pdx-data-grid data-test="dg" label="People" show-toolbar
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                for (let i = 0; i < 30 && !(host && host.grid); i++) await new Promise(r => requestAnimationFrame(r));
                host.grid.source.setFilter([{ field: 'city', operator: 'eq', value: 'Torino' }]);
                await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // Undo and redo (#1706): an editable grid in batch mode, with the toolbar, after one edit —
            // Undo can take it back, Redo has nothing yet. The edit is a reader's: double-click, type,
            // Tab, then Escape out of the editor Tab opened.
            id: 'data-grid-undo',
            title: 'Data grid — undo and redo in the toolbar, after one batch edit',
            html: `
                <pdx-data-grid data-test="dg" label="People" editable edit-mode="batch" show-toolbar
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                for (let i = 0; i < 40 && !(host && host.querySelector('.pdx-dg-row')); i++) await frame();
                host.querySelector('.pdx-dg-row[data-row-id="2"] [data-field="city"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
                // The editors load on first use: typing into the input before pdx-input has upgraded
                // is typing into a node it replaces.
                const editor = () => host.querySelector('.pdx-dg-cell-editing pdx-input:defined input');
                for (let i = 0; i < 120 && !editor(); i++) await frame();
                editor().value = 'Genova';
                editor().dispatchEvent(new Event('input', { bubbles: true }));
                editor().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
                for (let i = 0; i < 120 && !editor(); i++) await frame();
                editor()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
                for (let i = 0; i < 120 && !(host.querySelector('[data-grid-undo]:enabled') && host.querySelector('[data-grid-undo] svg')); i++) await frame();
                if (host.querySelector('.pdx-dg-cell-editing') || !host.querySelector('[data-grid-undo]:enabled')) {
                    throw new Error('data-grid-undo: the edit did not land, or its editor is still open');
                }`,
        },
        {
            // Rows pinned to the top and bottom (#1707): sixty rows in 240px, so the body scrolls, with
            // a row held above it and one below. data-grid-pinned.spec.ts scrolls it and measures them.
            id: 'data-grid-pinned',
            title: 'Data grid — a row pinned above the body and one below it',
            html: `
                <pdx-data-grid data-test="dg" label="People" max-height="240"
                    columns='${COLUMNS}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                host.data = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, name: 'Person ' + (i + 1), city: i % 2 ? 'Torino' : 'Milano', category: 'Books' }));
                host.pinnedTop = [{ id: 'me', name: 'Me', city: 'Genova', category: 'Music' }];
                host.pinnedBottom = [{ id: 'total', name: 'Total', city: '60 people', category: '' }];
                const placed = () => host.querySelector('.pdx-dg-row[data-row-id="60"]')
                    && host.querySelector('.pdx-dg-pinned-top')?.style.top
                    && host.querySelector('.pdx-dg-pinned-bottom')?.style.bottom;
                for (let i = 0; i < 120 && !placed(); i++) await frame();
                if (!placed()) throw new Error('data-grid-pinned: the pinned rows were not placed');`,
        },
        {
            // A cell editor open (#1804): the grid at rest is not the only state a reader meets. axe
            // measures the editor's name here, which no other scenario had open.
            id: 'data-grid-cell-editing',
            title: 'Data grid — a cell editor open',
            html: `
                <pdx-data-grid data-test="dg" label="People" editable
                    columns='${COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                for (let i = 0; i < 40 && !(host && host.querySelector('.pdx-dg-row')); i++) await frame();
                host.querySelector('.pdx-dg-row[data-row-id="2"] [data-field="city"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
                for (let i = 0; i < 120 && !host.querySelector('.pdx-dg-cell-editing pdx-input:defined input'); i++) await frame();
                if (!host.querySelector('.pdx-dg-cell-editing pdx-input:defined input')) {
                    throw new Error('data-grid-cell-editing: no editor opened');
                }`,
        },
        {
            // A 100px column, the width the relation-picker demo needs: the funnel is invisible
            // at rest, and if it kept its 18px "Code" would render "C…".
            // `Code` has an explicit width, `Name` does not — with every column fixed the grid
            // shares the leftover space out, and the narrow one would not stay narrow.
            id: 'data-grid-narrow-column',
            title: 'Data grid — a 100px column, and the filter icon that shares it',
            html: `
                <pdx-data-grid data-test="dg" label="Parts" columns='${NARROW_COLUMNS}' data='${PARTS}'></pdx-data-grid>`,
        },
        {
            // A left-aligned and a right-aligned sortable, filterable column: hovering a header shows
            // its filter funnel, and nothing else in the header moves (#1607).
            id: 'data-grid-header-align',
            title: 'Data grid — a left- and a right-aligned filterable header',
            html: `
                <pdx-data-grid data-test="dg" label="Orders" style="max-width: 520px"
                    columns='[{"field":"customer","header":"Customer","sortable":true},{"field":"amount","header":"Amount","sortable":true,"align":"right"}]'
                    data='[{"id":1,"customer":"Ada","amount":120},{"id":2,"customer":"Grace","amount":80}]'></pdx-data-grid>`,
        },
        {
            // Right to left, in Arabic (#1687): the first column starts at the grid's right, the
            // second follows it to the left.
            id: 'data-grid-rtl',
            title: 'Data grid — right to left, in Arabic',
            rtl: { locale: 'ar' },
            html: `
                <pdx-data-grid data-test="dg" label="الطلبات" style="max-width: 520px"
                    columns='[{"field":"customer","header":"العميل","sortable":true},{"field":"city","header":"المدينة"}]'
                    data='[{"id":1,"customer":"Ada","city":"Torino"},{"id":2,"customer":"Grace","city":"Milano"}]'></pdx-data-grid>`,
        },
        {
            // The filters a list is narrowed by, on screen before any is set, and a search field:
            // the empty chips and the field are surfaces of their own in the toolbar.
            id: 'data-grid-quick-filters',
            title: 'Data grid — quick-filter chips and the search field',
            html: `
                <pdx-data-grid data-test="dg" label="People" show-toolbar search
                    columns='${QUICK_COLUMNS}' data='${PEOPLE}'></pdx-data-grid>`,
        },
        {
            id: 'data-grid-empty',
            title: 'Data grid — no rows',
            html: `
                <pdx-data-grid data-test="dg" label="People" columns='${COLUMNS}' data='[]'></pdx-data-grid>`,
        },
        {
            // A load that failed (#1916): the error alert and its Retry, in the empty state's place.
            // The transport always rejects, so Retry leaves the alert where it is.
            id: 'data-grid-error',
            title: 'Data grid — the load failed',
            html: `
                <pdx-data-grid data-test="dg" label="People" columns='${COLUMNS}'></pdx-data-grid>`,
            setup: `
                const { createDataSource } = await import('@pdxui/core');
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                host.source = createDataSource({
                    transport: { read: () => Promise.reject(new Error('503 Service Unavailable')) },
                    pageSize: 10,
                });
                const shown = () => host.querySelector('[data-part="error"] button');
                for (let i = 0; i < 120 && !shown(); i++) await frame();
                if (!shown()) throw new Error('data-grid-error: the error state was not drawn');`,
        },
        {
            // A reload that failed after a good load (#1957): the source keeps the old rows, and the
            // grid hides them under the alert rather than show them as the answer to the failed query.
            id: 'data-grid-error-after-rows',
            title: 'Data grid — a reload failed after rows were shown',
            html: `
                <pdx-data-grid data-test="dg" label="People" columns='${COLUMNS}'></pdx-data-grid>`,
            setup: `
                const { createDataSource } = await import('@pdxui/core');
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                let failing = false;
                const source = createDataSource({
                    transport: { read: () => failing
                        ? Promise.reject(new Error('503 Service Unavailable'))
                        : Promise.resolve({ data: [{ id: 1, name: 'Ada', city: 'London', category: 'Engineering' }], total: 1 }) },
                    pageSize: 10,
                });
                host.source = source;
                const rowShown = () => host.querySelector('[data-part="row"]');
                for (let i = 0; i < 120 && !rowShown(); i++) await frame();
                if (!rowShown()) throw new Error('data-grid-error-after-rows: the rows were not drawn');
                failing = true;
                await source.refresh();
                const shown = () => host.querySelector('[data-part="error"] button');
                for (let i = 0; i < 120 && !shown(); i++) await frame();
                if (!shown()) throw new Error('data-grid-error-after-rows: the error state was not drawn');`,
        },
        {
            // What the header checkbox selected (#1917): three people, two a page. After it the grid
            // says "2 selected on this page. Select all 3", above the rows.
            id: 'data-grid-select-scope',
            title: 'Data grid — a page selected, and every row offered',
            html: `
                <pdx-data-grid data-test="dg" label="People" selection="multiple" columns='${COLUMNS}'></pdx-data-grid>`,
            setup: `
                const { createDataSource } = await import('@pdxui/core');
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                const frame = () => new Promise(r => requestAnimationFrame(r));
                host.source = createDataSource({ data: ${PEOPLE}, pageSize: 2 });
                // The grid is built again on its new source: the rows are drawn when it is.
                const box = () => host.querySelector('.pdx-dg-row') && host.querySelector('.pdx-dg-header input[type="checkbox"]');
                for (let i = 0; i < 120 && !box(); i++) await frame();
                await frame();
                box().click();
                const shown = () => host.querySelector('[data-part="select-scope"]:not([hidden]) button');
                for (let i = 0; i < 120 && !shown(); i++) await frame();
                if (!shown()) throw new Error('data-grid-select-scope: the scope message was not drawn');`,
        },
        {
            // A row's own menu, OPEN. The panel is a surface: 13
            // themes have to agree on how wide it is, that a refused entry is dimmed, and that the
            // entries stay inside it. The columns are set from JS because `rowMenu` carries
            // functions, which a JSON attribute cannot express.
            id: 'data-grid-row-menu',
            title: 'Data grid — a row\'s own menu, open',
            html: `
                <pdx-data-grid data-test="dg" label="People" data='${PEOPLE}'></pdx-data-grid>`,
            setup: `
                const { rowMenu } = await import('@pdxui/core');
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                host.columns = [
                    { field: 'name', header: 'Name' },
                    { field: 'rowMenu', header: '', width: 56, command: true, cell: rowMenu({
                        label: (row) => 'Actions for ' + row.name,
                        items: [
                            { key: 'duplicate', icon: 'copy', label: 'Duplicate', onSelect: () => {} },
                            { key: 'open', icon: 'external-link', label: 'Open in a new tab',
                              href: (row) => '/people/' + row.id, target: '_blank' },
                            { key: 'export', icon: 'download', label: 'Export this one', disabled: true,
                              disabledReason: 'A closed record is archived.', onSelect: () => {} },
                        ],
                    }) },
                ];
                let trigger = null;
                for (let i = 0; i < 40 && !trigger; i++) {
                    await new Promise(r => requestAnimationFrame(r));
                    trigger = host.querySelector('[role="row"] [aria-haspopup="menu"]');
                }
                trigger.click();
                await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // What each column header is CALLED (#263): a sortable filterable column, one whose header
            // the page draws, a plain filterable one. A header's name is its label alone, not the
            // sort and filter buttons inside it. Built from JS: the header is the `header(column)`
            // snippet, a function on the element, set before the grid connects (#492).
            id: 'data-grid-header-names',
            title: 'Data grid — header names: a sortable filterable column, a drawn header, a plain one',
            html: `
                <div data-test="dg-host"></div>`,
            setup: `
                const stage = document.querySelector('section:not([hidden]) [data-test="dg-host"]');
                const grid = document.createElement('pdx-data-grid');
                grid.setAttribute('data-test', 'dg');
                grid.setAttribute('label', 'People');
                grid.columns = [
                    { field: 'name', header: 'Name', sortable: true },
                    { field: 'city', header: 'City', sortable: true },
                    { field: 'category', header: 'Category', sortable: false },
                ];
                grid.data = ${PEOPLE};
                grid.header = (column) => {
                    if (column.field !== 'city') return null;
                    const em = document.createElement('em');
                    em.textContent = 'Town';
                    return em;
                };
                stage.appendChild(grid);
                for (let i = 0; i < 30 && !grid.querySelector('[role="columnheader"]'); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // The card layout (#1614): the same grid, 360px wide and 900px wide. Cards follow the
            // GRID's width, not the viewport's, so the two widths sit side by side on one page:
            // below `cards-below` (600) a card per row, above it the table it always was.
            id: 'data-grid-cards',
            title: 'Data grid — mobile-layout="cards", at 360px and at 900px',
            html: `
                <pdx-data-grid data-test="dg" label="Orders" mobile-layout="cards" selection="multiple" style="width: 360px"
                    columns='${ORDER_COLUMNS}' data='${ORDERS}'></pdx-data-grid>
                <pdx-data-grid data-test="dg-wide" label="Orders, wide" mobile-layout="cards" style="width: 900px; margin-top: 24px"
                    columns='${ORDER_COLUMNS}' data='${ORDERS}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                for (let i = 0; i < 40 && !(host && host.matches(':state(cards)') && host.querySelector('.pdx-dg-row')); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // A grouped table wider than its grid, scrolled to its far end (#1957): the group row spans
            // the rows it groups, and its label stays at the start of what is shown.
            id: 'data-grid-grouped-scrolled',
            title: 'Data grid — grouped, 360px wide, scrolled sideways to the end',
            html: `
                <pdx-data-grid data-test="dg" label="Orders" style="width: 360px" group-by='[{"field":"status"}]'
                    columns='${ORDER_COLUMNS}' data='${ORDERS}'></pdx-data-grid>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="dg"]');
                for (let i = 0; i < 40 && !(host && host.querySelector('.pdx-dg-group-row') && host.querySelector('.pdx-dg-row')); i++) await new Promise(r => requestAnimationFrame(r));
                const scroller = host.querySelector('.pdx-dg-scroll');
                scroller.scrollLeft = scroller.scrollWidth;
                await new Promise(r => requestAnimationFrame(r));`,
        },
    ],

    // ── Dim. 1: the mathematical contract (universal, every theme) ──
    contracts: {
        scenarios: {
            // Undo and Redo are toolbar buttons like Reload: the same square, the icon inside it, and
            // the one with nothing to do drawn as disabled (#1706).
            'data-grid-undo': {
                standalone: [
                    {
                        selector: `${DG} [data-grid-redo]`,
                        description: 'Redo with nothing to redo is drawn disabled: dimmed, not-allowed',
                        opacity: { op: '<', value: 1 },
                        cursor: { op: 'is', value: 'not-allowed' },
                    },
                    {
                        selector: `${DG} [data-grid-undo]`,
                        description: 'Undo with a step to take is drawn enabled',
                        opacity: { op: '==', value: 1 },
                        cursor: { op: 'is', value: 'pointer' },
                    },
                    // Save All and Revert keep the <button> pdx-button drew (#1805): their text was
                    // written over it, and the toolbar showed two bare words. 20px, not 24: they are
                    // size xs, which fluent and metro draw 21.2px tall; a bare word is not found at all.
                    {
                        selector: `${DG} .pdx-dg-toolbar-batch-save > button`,
                        description: 'Save All is a button, at least 20px tall',
                        height: { op: '>=', value: 20 },
                    },
                    {
                        selector: `${DG} .pdx-dg-toolbar-batch-revert > button`,
                        description: 'Revert is a button, at least 20px tall',
                        height: { op: '>=', value: 20 },
                    },
                ],
                composition: [
                    {
                        description: 'Undo and Redo are the toolbar\'s square, with their icon inside',
                        parent: `${DG} .pdx-dg-toolbar`,
                        children: {
                            reload: `${DG} .pdx-dg-toolbar > .pdx-dg-toolbar-btn:first-child`,
                            undo: `${DG} [data-grid-undo]`,
                            redo: `${DG} [data-grid-redo]`,
                            icon: `${DG} [data-grid-undo] pdx-icon`,
                        },
                        relations: [
                            { description: 'Undo is as tall as Reload', left: 'undo.height', op: '==', right: 'reload.height' },
                            { description: 'Undo is as wide as Reload', left: 'undo.width', op: '==', right: 'reload.width' },
                            { description: 'Redo is as tall as Undo', left: 'redo.height', op: '==', right: 'undo.height' },
                            { description: 'the icon is inside its button', left: 'icon', op: 'contained-in', right: 'undo' },
                        ],
                    },
                ],
            },
            // With `row-clickable` the row takes a pointer, so a page does not reach into
            // `.pdx-dg-row` to draw it.
            'data-grid-row-clickable': {
                standalone: [
                    {
                        selector: `${DG} .pdx-dg-row`,
                        description: 'a row that opens something says so: cursor pointer',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                ],
            },
            'data-grid-basic': {
                standalone: [
                    {
                        // The control for `data-grid-row-clickable`: without the prop a row is not a
                        // link, and must not look like one.
                        selector: `${DG} .pdx-dg-row`,
                        description: 'without row-clickable, a row does not take a pointer',
                        cursor: { op: 'isNot', value: 'pointer' },
                    },
                    {
                        // THE RHYTHM, and it is one number in all 13 themes.
                        //
                        // A row's height is declared, not whatever its cells' padding produces: it is
                        // `--pdx-row-height`, read by the cell as
                        // `min-height: calc(var(--pdx-row-height) - 1px)` (the 1px is the row's own
                        // separator), so an application states 49 and every row is 49.
                        //
                        // The band is the rhythm and its separator, nothing wider: a theme that
                        // draws a fourth value fails here.
                        selector: `${DG} .pdx-dg-body .pdx-dg-row:not(:last-child)`,
                        description: 'a row is the declared rhythm (45) and not a value of its own',
                        height: { op: '>=', value: 45 },
                    },
                    {
                        selector: `${DG} .pdx-dg-body .pdx-dg-row:not(:last-child)`,
                        description: 'and no taller than that rhythm',
                        height: { op: '<=', value: 46 },
                    },
                ],
                composition: [
                    {
                        // Numeric edges, not `contained-in` between names: see pagination.manifest.
                        description: 'the sort button sits inside its column header',
                        parent: `${DG} .pdx-dg-header`,
                        children: {
                            th: `${DG} [role="columnheader"][data-field="name"]`,
                            btn: `${DG} [role="columnheader"][data-field="name"] .pdx-dg-sort-btn`,
                        },
                        relations: [
                            { description: 'button left edge within the header', left: 'btn.left', op: '>=', right: 'th.left' },
                            { description: 'button right edge within the header', left: 'btn.right', op: '<=', right: 'th.right' },
                            { description: 'button no taller than the header', left: 'btn.height', op: '<=', right: 'th.height' },
                        ],
                    },
                    {
                        description: 'a column header lines up with the column it heads',
                        parent: `${DG} .pdx-dg-scroll`,
                        children: {
                            th: `${DG} [role="columnheader"][data-field="city"]`,
                            td: `${DG} [data-row-id="1"] [role="gridcell"][data-field="city"]`,
                        },
                        relations: [
                            { description: 'same left edge', left: 'th.left', op: '==', right: 'td.left', tolerance: 1 },
                            { description: 'same width', left: 'th.width', op: '==', right: 'td.width', tolerance: 1 },
                        ],
                    },
                ],
            },
            'data-grid-quick-filters': {
                standalone: [
                    {
                        selector: `${DG} .pdx-dg-toolbar-chip-quick[data-empty][data-field="city"]`,
                        description: 'the City quick filter is there before any filter, as an empty chip',
                        height: { op: '>=', value: 18 },
                    },
                    {
                        selector: `${DG} .pdx-dg-toolbar-chip-quick[data-empty][data-field="category"]`,
                        description: 'and so is the Category one',
                        height: { op: '>=', value: 18 },
                    },
                    {
                        selector: `${DG} .pdx-dg-toolbar-chip-quick[data-field="city"]`,
                        description: 'an empty chip shows its whole name, not «Ci…»',
                        contentOverflowX: { op: '==', value: 0, tolerance: 0.5 },
                    },
                ],
                composition: [
                    {
                        description: 'the chips and the search field sit inside the toolbar',
                        parent: `${DG} .pdx-dg-toolbar`,
                        children: {
                            bar: `${DG} .pdx-dg-toolbar`,
                            chip: `${DG} .pdx-dg-toolbar-chip-quick[data-field="city"]`,
                            search: `${DG} [data-grid-search]`,
                        },
                        relations: [
                            { description: 'chip within the bar, vertically', left: 'chip.bottom', op: '<=', right: 'bar.bottom' },
                            { description: 'search field within the bar, on the right', left: 'search.right', op: '<=', right: 'bar.right' },
                            { description: 'search field within the bar, vertically', left: 'search.bottom', op: '<=', right: 'bar.bottom' },
                        ],
                    },
                ],
            },
            'data-grid-rtl': {
                composition: [
                    {
                        description: 'right to left: the first column starts at the grid\'s right, the second is left of it',
                        parent: DG,
                        children: {
                            grid: DG,
                            first: `${DG} .pdx-dg-th[data-field="customer"]`,
                            second: `${DG} .pdx-dg-th[data-field="city"]`,
                        },
                        relations: [
                            { description: 'the first column is nearer the right edge than the left', left: 'grid.right - first.right', op: '<', right: 'first.left - grid.left' },
                            { description: 'the second column is left of the first', left: 'second.right', op: '<=', right: 'first.left', tolerance: 1 },
                        ],
                    },
                ],
            },
            // The funnel is invisible until the header is hovered or focused, and then it lies over
            // the cell (#1607): it never takes the label's room, which would truncate.
            'data-grid-narrow-column': {
                standalone: [
                    {
                        selector: `${CODE_TH} .pdx-dg-filter-icon`,
                        description: 'at rest the funnel is invisible',
                        opacity: { op: '==', value: 0, tolerance: 0.01 },
                    },
                    {
                        selector: `${CODE_TH} .pdx-dg-th-label`,
                        description: 'a 100px column shows its whole header, not "C…"',
                        contentOverflowX: { op: '==', value: 0, tolerance: 0.5 },
                    },
                ],
                states: [
                    {
                        // Tabbing onto it must not draw a focus ring around nothing.
                        description: 'focus makes the funnel appear',
                        selector: `${CODE_TH} .pdx-dg-filter-icon`,
                        trigger: 'focus',
                        changes: { opacity: { op: '>=', value: 0.6 }, mustDiffer: ['opacity'] },
                    },
                ],
            },
            // The other two states the funnel shows in — a hovered header, and `.active` on a
            // filtered column — are measured in `packages/design/tests/data-grid-filter-icon.spec.ts`
            // on static markup: a `hover` state rule hovers the element it measures, and a
            // collapsed funnel is 0px wide, which Playwright refuses to hover; and `.active` is set
            // only by the filter popover (grid-filter-popover.ts:21), which a scenario cannot drive.
            // The setup really left a filter active: the clear-all button axe is meant to see is shown.
            'data-grid-select-scope': {
                standalone: [
                    { selector: `${DG} [data-part="select-scope"][role="status"]`, description: 'what the select-all covered is a status, shown',
                      height: { op: '>', value: 0 } },
                    { selector: `${DG} .pdx-dg-select-scope-text`, description: 'its text reads at 4.5:1',
                      contrast: { op: '>=', value: 4.5 } },
                    { selector: `${DG} .pdx-dg-select-scope-action`, description: 'its action reads at 4.5:1, in the primary ink',
                      contrast: { op: '>=', value: 4.5 }, colorVar: '--pdx-color-primary-ink' },
                    { selector: `${DG} .pdx-dg-select-scope-action`, description: 'its action is at least 24px tall',
                      height: { op: '>=', value: 24 } },
                ],
                composition: [{
                    description: 'the message sits above the rows it is about',
                    parent: DG,
                    children: { scope: `${DG} [data-part="select-scope"]`, grid: `${DG} [data-part="grid"]` },
                    relations: [{ description: 'the message ends where the grid begins, or above', left: 'scope.bottom', op: '<=', right: 'grid.top', tolerance: 1 }],
                }],
            },
            'data-grid-error': {
                standalone: [
                    { selector: `${DG} [data-part="error"][role="alert"]`, description: 'the failed load is an alert, shown',
                      height: { op: '>', value: 0 } },
                    { selector: `${DG} [data-part="empty"]`, description: 'and the empty status is not shown beside it',
                      display: { op: 'is', value: 'none' } },
                    { selector: `${DG} .pdx-dg-error-text`, description: 'the message reads at 4.5:1, in the danger ink',
                      contrast: { op: '>=', value: 4.5 }, colorVar: '--pdx-color-danger-ink' },
                    { selector: `${DG} .pdx-dg-error-retry`, description: 'Retry is a button, at least 20px tall',
                      height: { op: '>=', value: 20 } },
                ],
            },
            'data-grid-error-after-rows': {
                standalone: [
                    { selector: `${DG} [data-part="error"][role="alert"]`, description: 'the failed reload is an alert, shown',
                      height: { op: '>', value: 0 } },
                    { selector: `${DG} [data-part="body"]`, description: 'and the rows of the load before it are not shown under it',
                      display: { op: 'is', value: 'none' } },
                ],
            },
            'data-grid-filtered-toolbar': {
                standalone: [
                    { selector: `${DG} .pdx-dg-toolbar-chip-remove-all`, description: 'the clear-all-filters button is shown',
                      width: { op: '>', value: 0 } },
                ],
            },
            'data-grid-cell-range': {
                composition: [
                    {
                        description: 'the outlined corners span the selected columns, Name to City',
                        parent: `${DG} .pdx-dg-scroll`,
                        children: {
                            topLeft: `${DG} .pdx-dg-in-range.pdx-dg-range-top.pdx-dg-range-left`,
                            bottomRight: `${DG} .pdx-dg-in-range.pdx-dg-range-bottom.pdx-dg-range-right`,
                            nameHead: `${DG} [role="columnheader"][data-field="name"]`,
                            cityHead: `${DG} [role="columnheader"][data-field="city"]`,
                        },
                        relations: [
                            { description: 'top-left corner under Name', left: 'topLeft.left', op: '==', right: 'nameHead.left', tolerance: 1 },
                            { description: 'bottom-right corner under City', left: 'bottomRight.right', op: '==', right: 'cityHead.right', tolerance: 1 },
                            { description: 'two rows tall', left: 'bottomRight.top', op: '>', right: 'topLeft.top' },
                        ],
                    },
                ],
            },
            'data-grid-tree': {
                composition: [
                    {
                        description: 'a child row is indented under its parent, its toggle within its row',
                        parent: `${DG} .pdx-dg-body`,
                        children: {
                            parentToggle: `${DG} .pdx-dg-row[data-row-id="1"] .pdx-dg-tree-toggle`,
                            childToggle: `${DG} .pdx-dg-row[data-row-id="4"] .pdx-dg-tree-toggle`,
                            childRow: `${DG} .pdx-dg-row[data-row-id="4"]`,
                        },
                        relations: [
                            { description: 'one level in, at least 10px', left: 'childToggle.left', op: '>=', right: 'parentToggle.left + 10' },
                            { description: 'toggle top within the row', left: 'childToggle.top', op: '>=', right: 'childRow.top' },
                            { description: 'toggle bottom within the row', left: 'childToggle.bottom', op: '<=', right: 'childRow.bottom' },
                        ],
                    },
                ],
            },
            'data-grid-grouped-toolbar': {
                composition: [
                    {
                        description: 'the group toggle sits inside its group row',
                        parent: `${DG} .pdx-dg-body`,
                        children: {
                            row: `${DG} .pdx-dg-group-row`,
                            toggle: `${DG} .pdx-dg-group-row .pdx-dg-group-toggle`,
                            cell: `${DG} .pdx-dg-group-row .pdx-dg-group-cell`,
                        },
                        relations: [
                            { description: 'toggle top within the row', left: 'toggle.top', op: '>=', right: 'row.top' },
                            { description: 'toggle bottom within the row', left: 'toggle.bottom', op: '<=', right: 'row.bottom' },
                            // Unscrolled, the sticky label stays where the row's padding puts it (#1957).
                            { description: 'unscrolled, the toggle starts where its cell does', left: 'toggle.left', op: '<=', right: 'cell.left + 0.5' },
                        ],
                    },
                ],
            },
            'data-grid-grouped-scrolled': {
                composition: [
                    {
                        description: 'scrolled to the end, a group row spans its rows and its label is in view',
                        parent: `${DG} .pdx-dg-scroll`,
                        children: {
                            scroller: `${DG} .pdx-dg-scroll`,
                            group: `${DG} .pdx-dg-group-row`,
                            // The last cell, not the row: a flex row is as wide as its container and its
                            // cells overflow it, so the row's box ends where the group row's did.
                            lastCell: `${DG} .pdx-dg-body .pdx-dg-row > :last-child`,
                            toggle: `${DG} .pdx-dg-group-row .pdx-dg-group-toggle`,
                        },
                        relations: [
                            { description: 'the scroller did scroll: the cells start before it', left: 'group.left', op: '<', right: 'scroller.left - 50' },
                            { description: 'the group row reaches the end of the cells', left: 'group.right', op: '>=', right: 'lastCell.right - 1' },
                            { description: 'the group label starts inside the visible part', left: 'toggle.left', op: '>=', right: 'scroller.left' },
                            { description: 'and ends inside it', left: 'toggle.right', op: '<=', right: 'scroller.right' },
                        ],
                    },
                ],
            },
            'data-grid-cards': {
                standalone: [
                    {
                        // The table's five columns would need ~650px; a card per row needs none of that.
                        selector: `${DG} .pdx-dg-scroll`,
                        description: 'at 360px the grid does not scroll sideways',
                        contentOverflowX: { op: '==', value: 0, tolerance: 0.5 },
                    },
                    {
                        selector: `${DG} .pdx-dg-header`,
                        description: 'at 360px the header row is not displayed',
                        display: { op: 'is', value: 'none' },
                    },
                    {
                        // 90% of the grid's 360px: a card spans the grid, it is not a column of it.
                        selector: `${DG} .pdx-dg-body .pdx-dg-row`,
                        description: 'at 360px each row is a card at least 90% as wide as the grid',
                        width: { op: '>=', value: 324 },
                    },
                    {
                        // Without the header a reader sorts from here.
                        selector: `${DG} .pdx-dg-sort-menu-btn`,
                        description: 'at 360px the Sort menu button is shown',
                        display: { op: 'isNot', value: 'none' },
                    },
                    {
                        selector: `${DG_WIDE} .pdx-dg-header`,
                        description: 'at 900px the same grid is still a table, its header shown',
                        display: { op: 'isNot', value: 'none' },
                    },
                    {
                        selector: `${DG_WIDE} .pdx-dg-sort-menu-btn`,
                        description: 'and at 900px the header sorts, so the Sort menu button is not shown',
                        display: { op: 'is', value: 'none' },
                    },
                ],
                composition: [
                    {
                        description: 'a card stays inside the grid',
                        parent: `${DG} .pdx-dg-scroll`,
                        children: {
                            grid: `${DG} .pdx-dg-scroll`,
                            card: `${DG} [data-row-id="1"]`,
                            total: `${DG} [data-row-id="1"] [role="gridcell"][data-field="total"]`,
                        },
                        relations: [
                            { description: 'card right edge within the grid', left: 'card.right', op: '<=', right: 'grid.right', tolerance: 1 },
                            { description: 'its last field within the card', left: 'total.right', op: '<=', right: 'card.right', tolerance: 1 },
                        ],
                    },
                ],
            },
            'data-grid-row-menu': {
                standalone: [
                    {
                        selector: '.pdx-dg-row-menu',
                        description: 'the row menu is at least as wide as a menu needs to be',
                        minWidth: { op: '>=', value: 180 },
                    },
                    {
                        // Three entries, and a refused one is still ONE of them: withholding it
                        // would read as a menu with two.
                        selector: '.pdx-dg-row-menu [role="menuitem"]',
                        description: 'the menu draws one entry per action, the refused one included',
                        count: { op: '==', value: 3 },
                    },
                    {
                        selector: '.pdx-dg-row-menu-item[aria-disabled="true"]',
                        description: 'a refused entry is dimmed, and says so with the cursor',
                        opacity: { op: '<', value: 1 },
                        cursor: { op: 'is', value: 'not-allowed' },
                    },
                    {
                        // The trigger is an icon button and the column is 56px: a control that
                        // overflows its cell is one a thumb misses.
                        selector: '.pdx-dg-row-menu-btn',
                        description: 'the trigger fits the column it sits in',
                        width: { op: '<=', value: 56 },
                    },
                ],
                composition: [
                    {
                        description: 'every entry stays inside the panel',
                        parent: '.pdx-dg-row-menu',
                        children: {
                            panel: '.pdx-dg-row-menu',
                            first: '.pdx-dg-row-menu [role="menuitem"]:first-of-type',
                            last: '.pdx-dg-row-menu [role="menuitem"]:last-of-type',
                        },
                        relations: [
                            { description: 'the first entry is inside the panel', left: 'first', op: 'contained-in', right: 'panel' },
                            { description: 'the last entry is inside the panel', left: 'last', op: 'contained-in', right: 'panel' },
                        ],
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // The grid owns only rows (the toolbar, the group bar and the pager sit beside it); every row has cells
    // with a role (the filter row and the totals row included); every control has a name. No
    // rule is disabled.
    a11y: {
        scenarios: ['data-grid-basic', 'data-grid-select-filter', 'data-grid-single-select', 'data-grid-grouped-toolbar', 'data-grid-filtered-toolbar', 'data-grid-empty', 'data-grid-header-names', 'data-grid-cards', 'data-grid-tree', 'data-grid-cell-range', 'data-grid-undo', 'data-grid-cell-editing', 'data-grid-pinned', 'data-grid-error', 'data-grid-select-scope'],
    },

    // ── Dim. 4: keyboard (APG data grid) ──
    // The initial tab stop is "Name"'s sort button (the header's first cell). At HEAD the
    // cells were tabindex -1 and the arrows did nothing without `editable`.
    keyboard: [{
        scenario: 'data-grid-basic',
        initialFocus: `${DG} [role="columnheader"][data-field="name"] .pdx-dg-sort-btn`,
        steps: [
            { key: 'ArrowDown', expectFocus: `${DG} [data-row-id="1"] [role="gridcell"][data-field="name"]` },
            { key: 'ArrowRight', expectFocus: `${DG} [data-row-id="1"] [role="gridcell"][data-field="city"]` },
            { key: 'End', expectFocus: `${DG} [data-row-id="1"] [role="gridcell"][data-field="category"]` },
            { key: 'Control+End', expectFocus: `${DG} [data-row-id="3"] [role="gridcell"][data-field="category"]` },
            { key: 'Home', expectFocus: `${DG} [data-row-id="3"] [role="gridcell"][data-field="name"]` },
            { key: 'Control+Home', expectFocus: `${DG} [role="columnheader"][data-field="name"] .pdx-dg-sort-btn` },
            // Enter on the button sorts; the header is rebuilt and the focus returns to the new button.
            { key: 'Enter',
                expectAttr: { selector: `${DG} [role="columnheader"][data-field="name"]`, name: 'aria-sort', value: 'ascending' },
                expectFocus: `${DG} [role="columnheader"][data-field="name"] .pdx-dg-sort-btn` },
            { key: 'Space',
                expectAttr: { selector: `${DG} [role="columnheader"][data-field="name"]`, name: 'aria-sort', value: 'descending' } },
            // Katherine, Grace, Ada: the first row is Katherine now.
            { key: 'ArrowDown', expectFocus: `${DG} [data-row-id="3"] [role="gridcell"][data-field="name"]` },
        ],
    }, {
        // A failed load (#1916): Tab reaches Retry, and Enter on it loads again; the transport fails
        // again, and the alert stays with the focus on Retry rather than dropping it to the page.
        scenario: 'data-grid-error',
        initialFocus: `${DG} .pdx-dg-error-retry`,
        steps: [
            { key: 'Enter', expectFocus: `${DG} .pdx-dg-error-retry` },
        ],
        tabReachesAll: `${DG} [data-part="error"]`,
    }, {
        // "Select all 3" (#1917): every row is selected, and the focus stays on the action, now
        // "Clear selection"; Enter on that clears it and hands the focus to the header checkbox.
        scenario: 'data-grid-select-scope',
        initialFocus: `${DG} .pdx-dg-select-scope-action`,
        steps: [
            { key: 'Enter', expectFocus: `${DG} .pdx-dg-select-scope-action` },
            { key: 'Enter', expectFocus: `${DG} .pdx-dg-header input[type="checkbox"]` },
        ],
    }],

    // ── Dim. 5: visual regression (Docker) — the header with its sort button, and a group ──
    visual: {
        scenarios: ['data-grid-basic', 'data-grid-grouped-toolbar', 'data-grid-cards', 'data-grid-tree', 'data-grid-cell-range'],
    },
};

export default dataGrid;
