/**
 * MANIFEST — pdx-app-shell (#1023)
 *
 * Derived from:
 *  - source: packages/ui/src/app-shell/pdx-app-shell.pdx
 *      the HOST <pdx-app-shell> :state(collapsed|catalog|drawer) → an inner
 *        <div class="pdx-app-shell" data-part="root" data-side="expanded|collapsed" [data-open]>
 *          <pdx-sidebar data-part="rail"> brand slot · <pdx-nav-menu data-part="railNav"> · <button data-part="allButton"> · foot slot
 *          <div data-part="catalog" role="dialog" hidden> search · <pdx-nav-menu data-part="catalogNav">
 *          <div data-part="frame"> <button data-part="railToggle"> · <header data-part="bar"> bar slot · <main data-part="main"> page
 *  - CSS: packages/design/src/components/app-shell.css
 *      .pdx-app-shell → flex row; the rail 300px expanded, 80px collapsed; the frame takes the rest.
 *
 * Behaviour (navigation, favourites, recents, permissions, drawer) is app-shell-beta-contract.spec.ts.
 * Conservative rules: only invariants true on all themes, no exact px.
 */
import type { ComponentManifest } from './_types';

const ITEMS = `[{"key":"work","label":"Work","items":[{"key":"tickets","label":"Tickets","href":"#tickets","icon":"list","badge":"12"},{"key":"board","label":"Board","href":"#board","icon":"grid"}]},{"key":"you","label":"You","items":[{"key":"settings","label":"Settings","href":"#settings","icon":"settings"}]}]`;
const HOME = `{"key":"home","label":"Dashboard","href":"#home","icon":"home"}`;
const shell = (id: string, attrs = '') =>
    `<pdx-app-shell data-test="shell" storage-key="cert-${id}" ${attrs} items='${ITEMS}' home='${HOME}' default-favourites='["tickets"]'>`
    + `<strong slot="brand">PDX</strong><span slot="bar">Tickets</span><span slot="foot">v1.0</span><p>The page</p></pdx-app-shell>`;

export const appShell: ComponentManifest = {
    name: 'app-shell',
    tag: 'pdx-app-shell',
    tier: '3C',
    status: 'wip',
    imports: ['@pdxui/ui/app-shell'],

    scenarios: [
        { id: 'app-shell-basic', title: 'App shell — Basic', html: shell('basic') },
        { id: 'app-shell-collapsed', title: 'App shell — Collapsed', html: shell('collapsed', 'collapsed') },
        {
            // The shell adapts to its own width, not the window's (#1533): the same shell in a 1100, a 700
            // and a 420px frame inside the 1280px window. It kept a 300px rail in all three.
            id: 'app-shell-widths',
            title: 'App shell — in a 1100, a 700 and a 420px frame',
            html: (['1100', '700', '420'] as const).map((w) =>
                `<div data-test="frame-${w}" style="width: ${w}px; --pdx-app-shell-height: 320px; margin-bottom: 16px; border: 1px dashed var(--pdx-color-border);">`
                + shell(`widths-${w}`).replace('data-test="shell"', `data-test="shell-${w}"`)
                + '</div>').join(''),
        },
        {
            // The tokens are set where the docs say (#2010): on the element and on a subtree. They were
            // declared on the inner root, which hid both, and the rail's width was fixed in the template:
            // the token moved the catalogue only. Four wide shells: a plain one, the rail width on the
            // element and on a subtree, and the `wide` threshold raised past the frame on a subtree.
            id: 'app-shell-tokens',
            title: 'App shell — rail width and threshold set on the element and on a subtree',
            html: [
                ['plain', '', ''],
                ['host', '', 'style="--pdx-app-shell-rail-width: 220px"'],
                ['subtree', '--pdx-app-shell-rail-width: 220px;', ''],
                ['threshold', '--pdx-app-shell-wide: 1200px;', ''],
            ].map(([id, wrapper, attrs]) =>
                `<div style="width: 1100px; --pdx-app-shell-height: 240px; margin-bottom: 8px; ${wrapper}">`
                + shell(`tokens-${id}`, attrs).replace('data-test="shell"', `data-test="shell-${id}"`)
                + '</div>').join(''),
        },
    ],

    contracts: {
        scenarios: {
            'app-shell-tokens': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="shell-threshold"] [data-part="rail"]',
                        description: '--pdx-app-shell-wide set on a subtree past the shell\'s width collapses the rail',
                        width: { op: '<=', value: 96 },
                    },
                ],
                composition: [
                    {
                        description: '--pdx-app-shell-rail-width set on the element or on a subtree sizes the rail',
                        parent: 'body',
                        children: {
                            plain: 'section:not([hidden]) [data-test="shell-plain"] [data-part="rail"]',
                            host: 'section:not([hidden]) [data-test="shell-host"] [data-part="rail"]',
                            subtree: 'section:not([hidden]) [data-test="shell-subtree"] [data-part="rail"]',
                            frame: 'section:not([hidden]) [data-test="shell-host"] [data-part="frame"]',
                        },
                        relations: [
                            { description: 'a rail set on the element is narrower than the default', left: 'host.width', op: '<', right: 'plain.width' },
                            { description: 'a rail set on a subtree is narrower than the default', left: 'subtree.width', op: '<', right: 'plain.width' },
                            { description: 'the element and the subtree give the same rail', left: 'host.width', op: '==', right: 'subtree.width', tolerance: 1 },
                            { description: 'the frame still starts where the narrower rail ends', left: 'frame.left', op: '>=', right: 'host.right', tolerance: 1 },
                        ],
                    },
                ],
            },
            'app-shell-basic': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="shell"] [data-part="root"]',
                        description: 'the rail and the frame sit side by side',
                        display: { op: 'oneOf', value: ['flex', 'inline-flex'] },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="shell"] [data-part="rail"]',
                        description: 'the expanded rail has room for labels (>= 240px)',
                        width: { op: '>=', value: 240 },
                    },
                ],
                composition: [
                    {
                        description: 'the frame starts where the rail ends',
                        parent: 'body',
                        children: {
                            rail: 'section:not([hidden]) [data-test="shell"] [data-part="rail"]',
                            frame: 'section:not([hidden]) [data-test="shell"] [data-part="frame"]',
                        },
                        relations: [
                            { description: 'frame.left >= rail.right', left: 'frame.left', op: '>=', right: 'rail.right', tolerance: 1 },
                        ],
                    },
                ],
            },
            'app-shell-widths': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="shell-1100"] [data-part="rail"]',
                        description: 'at 1100px (wide) the rail is its full width',
                        width: { op: '>=', value: 240 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="shell-700"] [data-part="rail"]',
                        description: 'at 700px (between compact and wide) the rail is collapsed to its icons',
                        width: { op: '<=', value: 96 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="shell-420"] [data-part="rail"]',
                        description: 'at 420px (below compact) the rail is the drawer, closed: not drawn',
                        display: { op: 'is', value: 'none' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="shell-420"] [data-part="menuButton"]',
                        description: 'at 420px the bar shows the button that opens the drawer',
                        display: { op: 'isNot', value: 'none' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="shell-1100"] [data-part="menuButton"]',
                        description: 'control: at 1100px there is no drawer button',
                        display: { op: 'is', value: 'none' },
                    },
                ],
                composition: [
                    {
                        description: 'at 420px the page takes the whole frame',
                        parent: 'body',
                        children: {
                            frame: 'section:not([hidden]) [data-test="frame-420"]',
                            page: 'section:not([hidden]) [data-test="shell-420"] [data-part="frame"]',
                        },
                        relations: [
                            { description: 'page.left == frame.left', left: 'page.left', op: '==', right: 'frame.left', tolerance: 2 },
                        ],
                    },
                ],
            },
            'app-shell-collapsed': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="shell"] [data-part="rail"]',
                        description: 'the collapsed rail is icons only (<= 96px)',
                        width: { op: '<=', value: 96 },
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ── two named navigation landmarks, a named search, a named handle.
    a11y: {
        scenarios: ['app-shell-basic', 'app-shell-collapsed'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'app-shell-basic',
        targets: [
            { selector: 'section:not([hidden]) [data-test="shell"] [data-part="rail"]', tolerancePx: 12 },
        ],
    },

    // ── Dim. 4: keyboard ── the rail's entries are one tab stop (home first; the arrows walk them),
    // the pin beside a favourite is its own (pdx-nav-menu's itemActions), then «All» and the handle.
    keyboard: {
        scenario: 'app-shell-basic',
        steps: [
            { key: 'Tab', expectFocus: '[data-test="shell"] [data-part="railNav"] a[data-nav-key="home"]' },
            { key: 'Tab', expectFocus: '[data-test="shell"] [data-part="pin"]' },
            { key: 'Tab', expectFocus: '[data-test="shell"] [data-part="allButton"]' },
            { key: 'Tab', expectFocus: '[data-test="shell"] [data-part="railToggle"]' },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['app-shell-basic', 'app-shell-collapsed'],
    },
};

export default appShell;
