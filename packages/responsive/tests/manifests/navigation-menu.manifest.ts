/**
 * MANIFEST — pdx-navigation-menu (#1701)
 *
 * Derived from:
 *  - source: packages/ui/src/navigation-menu/pdx-navigation-menu.pdx
 *      <pdx-navigation-menu label value>
 *        <nav data-part="nav" aria-label>
 *          <div data-part="list" role="list">
 *            <pdx-navigation-menu-item role="listitem" label href value expanded>  ← pdx-navigation-menu-item.pdx
 *              <button data-part="trigger" aria-expanded aria-controls>Label <span data-part="chevron"/></button>
 *              <div data-part="content" hidden>(the panel snippet)</div>
 *              — or, with no panel, <a data-part="link" href aria-current>
 *            <span data-part="indicator"/>
 *          <div data-part="viewport"/>
 *  - CSS: packages/design/src/components/navigation-menu.css
 *
 * A panel is a snippet: a scenario page has no parent template to write `@snippet panel()` in, so
 * each scenario's setup gives the items their panels as functions, which is what a snippet is to the
 * element. The narrow layout and hover are measured in navigation-menu.spec.ts.
 */
import type { ComponentManifest } from './_types';

const NM = 'section:not([hidden]) [data-test="nm"]';
const item = (label: string) => `${NM} pdx-navigation-menu-item[label="${label}"]`;
const TRIGGER = (label: string) => `${item(label)} [data-part="trigger"]`;
const CONTENT = (label: string) => `${item(label)} [data-part="content"]`;

const HTML = `
    <div style="padding: 8px 8px 360px 8px; max-width: 960px;">
        <pdx-navigation-menu data-test="nm" label="Main">
            <pdx-navigation-menu-item label="Products"></pdx-navigation-menu-item>
            <pdx-navigation-menu-item label="Resources"></pdx-navigation-menu-item>
            <pdx-navigation-menu-item label="Pricing" href="#pricing"></pdx-navigation-menu-item>
        </pdx-navigation-menu>
    </div>`;

/** Products gets two columns of links with a line each; Resources one short column. */
const PANELS = `
    const el = document.querySelector('${NM}');
    const column = (links) => {
        const ul = document.createElement('ul');
        ul.style.cssText = 'list-style: none; margin: 0; padding: 0; display: grid; gap: 8px;';
        for (const [name, line] of links) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = '#' + name.toLowerCase();
            a.textContent = name;
            a.style.cssText = 'display: block; font-weight: 600;';
            li.appendChild(a);
            if (line) {
                const p = document.createElement('p');
                p.textContent = line;
                p.style.cssText = 'margin: 2px 0 0; font-size: var(--pdx-text-sm); color: var(--pdx-color-muted);';
                li.appendChild(p);
            }
            ul.appendChild(li);
        }
        return ul;
    };
    el.querySelector('[label="Products"]').panel = () => {
        const grid = document.createElement('div');
        grid.style.cssText = 'display: grid; grid-template-columns: repeat(2, 14rem); gap: 16px;';
        grid.append(
            column([['Analytics', 'Reports on what happened'], ['Billing', 'Invoices and payments']]),
            column([['Inventory', 'Stock in every warehouse'], ['Support', 'Tickets and replies']]),
        );
        return grid;
    };
    el.querySelector('[label="Resources"]').panel = () => column([['Docs'], ['Guides'], ['Changelog']]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;

export const navigationMenu: ComponentManifest = {
    name: 'navigation-menu',
    tag: 'pdx-navigation-menu',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/navigation-menu'],

    scenarios: [
        {
            id: 'navigation-menu-bar',
            title: 'Navigation menu — the bar, closed',
            html: HTML,
            setup: PANELS,
        },
        {
            // Open in the picture: the visual runner never clicks.
            id: 'navigation-menu-open',
            title: 'Navigation menu — a panel open under its item',
            html: HTML,
            setup: `${PANELS}
    el.value = 'Products';
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
    ],

    contracts: {
        scenarios: {
            'navigation-menu-bar': {
                standalone: [
                    { selector: TRIGGER('Products'), description: 'a trigger is a touch target: at least 24px high', height: { op: '>=', value: 24 } },
                    { selector: `${item('Pricing')} [data-part="link"]`, description: 'a link is a touch target: at least 24px high', height: { op: '>=', value: 24 } },
                ],
                composition: [
                    {
                        description: 'the items stand in one row, the panels closed',
                        parent: `${NM} [data-part="list"]`,
                        children: {
                            products: TRIGGER('Products'),
                            resources: TRIGGER('Resources'),
                            pricing: `${item('Pricing')} [data-part="link"]`,
                        },
                        relations: [
                            { description: 'Products before Resources', left: 'products.right', op: '<=', right: 'resources.left', tolerance: 1 },
                            { description: 'Resources before Pricing', left: 'resources.right', op: '<=', right: 'pricing.left', tolerance: 1 },
                            { description: 'one row: same top', left: 'products.top', op: '==', right: 'pricing.top', tolerance: 1 },
                        ],
                    },
                ],
            },
            'navigation-menu-open': {
                composition: [
                    {
                        description: 'the open panel hangs under the bar, in the viewport sized to it, starting under its item',
                        parent: `${NM} [data-part="nav"]`,
                        children: {
                            trigger: TRIGGER('Products'),
                            content: CONTENT('Products'),
                            viewport: `${NM} [data-part="viewport"]`,
                            list: `${NM} [data-part="list"]`,
                        },
                        relations: [
                            { description: 'panel below the bar', left: 'content.top', op: '>=', right: 'list.bottom', tolerance: 1 },
                            { description: 'panel starts under its trigger', left: 'content.left', op: '==', right: 'trigger.left', tolerance: 1 },
                            { description: 'viewport starts where the panel does', left: 'viewport.left', op: '==', right: 'content.left', tolerance: 1 },
                            { description: 'viewport as wide as the panel', left: 'viewport.width', op: '==', right: 'content.width', tolerance: 1 },
                            { description: 'viewport as tall as the panel', left: 'viewport.height', op: '==', right: 'content.height', tolerance: 1 },
                            { description: 'viewport top at the panel top', left: 'viewport.top', op: '==', right: 'content.top', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'the indicator lies under the open trigger',
                        parent: `${NM} [data-part="list"]`,
                        children: { trigger: TRIGGER('Products'), indicator: `${NM} [data-part="indicator"]` },
                        relations: [
                            { description: 'indicator starts at the trigger', left: 'indicator.left', op: '==', right: 'trigger.left', tolerance: 1 },
                            { description: 'indicator as wide as the trigger', left: 'indicator.width', op: '==', right: 'trigger.width', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['navigation-menu-bar', 'navigation-menu-open'],
    },

    isolation: {
        scenario: 'navigation-menu-bar',
        targets: [{ selector: TRIGGER('Products'), tolerancePx: 10 }],
    },

    // Tab reaches the first trigger; Enter opens its panel and moves into it; Escape closes it and gives
    // the focus back; Right moves along the bar.
    keyboard: {
        scenario: 'navigation-menu-bar',
        steps: [
            { key: 'Tab', expectFocus: TRIGGER('Products') },
            { key: 'Enter', expectFocus: `${CONTENT('Products')} a[href="#analytics"]` },
            { key: 'Escape', expectFocus: TRIGGER('Products') },
            { key: 'ArrowRight', expectFocus: TRIGGER('Resources') },
            { key: 'ArrowDown', expectFocus: `${CONTENT('Resources')} a[href="#docs"]` },
        ],
    },

    visual: {
        scenarios: ['navigation-menu-bar', 'navigation-menu-open'],
    },
};

export default navigationMenu;
