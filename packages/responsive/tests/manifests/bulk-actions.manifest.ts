/**
 * MANIFEST — pdx-bulk-actions (the action bar of a multi-selection)
 *
 * ── DOM (light DOM, packages/ui/src/bulk-actions/pdx-bulk-actions.pdx) ──
 *   <pdx-bulk-actions>
 *     <div data-part="root" role="toolbar">                      ← inline-flex while count > 0, hidden at 0
 *       <span data-part="count">3 selected</span>
 *       <div class="pdx-bulk-buttons">
 *         <button data-part="action">…</button> × actions      ← a refused one is aria-disabled, not disabled
 *       <button data-part="clear" aria-label="Clear selection">✕</button>
 *       <p data-part="reason">Export <span id="…-why">reason</span></p> ← a visible line; aria-describedby names the span
 *
 * ── DETERMINISTIC DATA ──
 *   `actions` is an array of objects, set in the scenario's `setup`: Archive, Delete (danger) and
 *   Export, refused with a reason. `count` is an attribute.
 *
 * ── Contracts ──
 *   · the bar shows at count > 0 and is gone at 0 — the two scenarios are each other's control;
 *   · its count sits before its actions, and it stays inside a narrow container, wrapping;
 *   · a refused action stays in the tab order, marked aria-disabled, and names its reason.
 *
 * No visual block: the bar draws only with tokens the button and surface manifests already hold.
 */
import type { ComponentManifest } from './_types';

const SETUP = (test: string): string => `
    const host = document.querySelector('section:not([hidden]) [data-test="${test}"]');
    if (host) host.actions = [
        { key: 'archive', label: 'Archive' },
        { key: 'delete', label: 'Delete', tone: 'danger' },
        { key: 'export', label: 'Export', disabled: true, disabledReason: 'You need the export permission' },
    ];
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
`;

const BAR = 'section:not([hidden]) [data-test="ba"] [data-part="root"]';

export const bulkActions: ComponentManifest = {
    name: 'bulk-actions',
    tag: 'pdx-bulk-actions',
    tier: '5B',
    status: 'wip',
    imports: ['@pdxui/ui/bulk-actions'],

    scenarios: [
        {
            id: 'bulk-actions-basic',
            title: 'Bulk actions — 3 selected, three actions, one refused with a reason',
            html: `
                <div data-test="box" style="width: 360px;">
                    <pdx-bulk-actions data-test="ba" count="3"></pdx-bulk-actions>
                </div>`,
            setup: SETUP('ba'),
        },
        {
            // An action's run fails one of three (#1917): the bar reports 2 succeeded, the failed item
            // with its reason, and Retry failed, which succeeds the second time.
            id: 'bulk-actions-result',
            title: 'Bulk actions — an action that failed on one item, with Retry failed',
            html: `
                <div style="width: 360px;">
                    <pdx-bulk-actions data-test="bar" count="3"></pdx-bulk-actions>
                </div>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="bar"]');
                let calls = 0;
                host.ids = [1, 2, 3];
                host.actions = [{
                    key: 'archive', label: 'Archive',
                    run: (ids) => { calls++; return ids.map((id) => ({ id, ok: calls > 1 || id !== 2, reason: 'Locked by Ada' })); },
                }];
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                host.querySelector('[data-part="action"]').click();
                const shown = () => host.querySelector('[data-part="retry"]');
                for (let i = 0; i < 120 && !shown(); i++) await new Promise(r => requestAnimationFrame(r));
                if (!shown()) throw new Error('bulk-actions-result: the result was not drawn');`,
        },
        {
            // The app lays the bar out with its own rule, no !important (#1957): full width, a flex row.
            // The bar's inline display outranked it until its layout moved to its stylesheet.
            id: 'bulk-actions-app-layout',
            title: 'Bulk actions — laid out full width by an app rule',
            html: `
                <style>.app-bulk-bar .pdx-bulk-actions { display: flex; width: 100%; }</style>
                <div data-test="wide" class="app-bulk-bar" style="width: 480px;">
                    <pdx-bulk-actions data-test="baw" count="3"></pdx-bulk-actions>
                </div>`,
            setup: SETUP('baw'),
        },
        {
            id: 'bulk-actions-empty',
            title: 'Bulk actions — nothing selected: no bar',
            html: `
                <div style="width: 360px;">
                    <pdx-bulk-actions data-test="ba0" count="0"></pdx-bulk-actions>
                </div>`,
            setup: SETUP('ba0'),
        },
    ],

    contracts: {
        scenarios: {
            'bulk-actions-result': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="bar"] [data-part="result"][role="alert"]',
                      description: 'a result with a failure is an alert, shown', height: { op: '>', value: 0 } },
                    { selector: 'section:not([hidden]) [data-test="bar"] .pdx-bulk-result-failed li',
                      description: 'one failed item, listed', count: { op: '==', value: 1 } },
                    { selector: 'section:not([hidden]) [data-test="bar"] .pdx-bulk-result-summary',
                      description: 'the summary reads at 4.5:1', contrast: { op: '>=', value: 4.5 } },
                    { selector: 'section:not([hidden]) [data-test="bar"] [data-part="retry"]',
                      description: 'Retry failed is a button at least 24px tall', height: { op: '>=', value: 24 } },
                ],
            },
            'bulk-actions-basic': {
                standalone: [
                    {
                        selector: BAR,
                        description: 'with items selected the bar shows, as a flex row',
                        display: { op: 'oneOf', value: ['flex', 'inline-flex'] },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="ba"] [data-part="action"]',
                        description: 'one button per action',
                        count: { op: '==', value: 3 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="ba"] [data-part="action"][aria-disabled="true"]',
                        description: 'the refused action stays, marked aria-disabled',
                        count: { op: '==', value: 1 },
                    },
                    {
                        // The reason is for everyone (#1957), not only for a screen reader.
                        selector: 'section:not([hidden]) [data-test="ba"] [data-part="reason"]',
                        description: "the refused action's reason is a visible line",
                        height: { op: '>', value: 0 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="ba"] [data-part="reason"] [id]',
                        description: 'the reason reads at 4.5:1',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        // A `disabled` button would leave the tab order and take its reason with it.
                        selector: 'section:not([hidden]) [data-test="ba"] [data-part="action"][disabled]',
                        description: 'no action uses the disabled attribute',
                        count: { op: '==', value: 0 },
                    },
                ],
                composition: [
                    {
                        description: 'the bar stays inside its narrow container, its count before its actions',
                        parent: 'section:not([hidden]) [data-test="box"]',
                        children: {
                            bar: BAR,
                            count: 'section:not([hidden]) [data-test="ba"] [data-part="count"]',
                            first: 'section:not([hidden]) [data-test="ba"] [data-part="action"]',
                            reason: 'section:not([hidden]) [data-test="ba"] [data-part="reason"]',
                        },
                        relations: [
                            { description: 'the reason sits under the actions', left: 'reason.top', op: '>=', right: 'first.bottom', tolerance: 1 },
                            { description: 'the reason stays inside the container', left: 'reason.width', op: '<=', right: 'parent.width', tolerance: 1 },
                            { description: 'the bar is no wider than its container', left: 'bar.width', op: '<=', right: 'parent.width', tolerance: 1 },
                            // In reading order: on one row the count is to the left; in a theme whose
                            // wider type wraps the actions, the first one starts a row under it, at the
                            // same left edge. Either way never to its right, never below it.
                            { description: 'the count is not to the right of the first action', left: 'count.left', op: '<=', right: 'first.left' },
                            { description: 'the count is not below the first action', left: 'count.bottom', op: '<=', right: 'first.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'bulk-actions-app-layout': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="baw"] [data-part="root"]',
                        description: "an app's display rule reaches the bar without !important",
                        display: { op: 'is', value: 'flex' },
                    },
                ],
                composition: [
                    {
                        description: "an app's width rule makes the bar as wide as its container",
                        parent: 'section:not([hidden]) [data-test="wide"]',
                        children: { bar: 'section:not([hidden]) [data-test="baw"] [data-part="root"]' },
                        relations: [
                            { description: 'the bar fills its container', left: 'bar.width', op: '==', right: 'parent.width', tolerance: 1 },
                        ],
                    },
                ],
            },
            'bulk-actions-empty': {
                standalone: [
                    {
                        // The control: at count 0 there is no bar, not one saying "0 selected".
                        selector: 'section:not([hidden]) [data-test="ba0"] [data-part="root"]',
                        description: 'with nothing selected the bar is not shown',
                        display: { op: 'is', value: 'none' },
                    },
                ],
            },
        },
    },

    a11y: {
        // The bar is a named toolbar; the refused action is described by its reason.
        scenarios: ['bulk-actions-basic', 'bulk-actions-empty', 'bulk-actions-result'],
    },

    isolation: {
        scenario: 'bulk-actions-basic',
        targets: [
            { selector: BAR, tolerancePx: 8, skipHeight: true },
        ],
    },

    // Tab walks the actions, the refused one included — it is aria-disabled, and still reachable with
    // its reason — then the clear button.
    keyboard: [{
        scenario: 'bulk-actions-basic',
        steps: [
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="ba"] [data-part="action"]:nth-child(1)' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="ba"] [data-part="action"]:nth-child(2)' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="ba"] [data-part="action"]:nth-child(3)' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="ba"] [data-part="clear"]' },
        ],
    }, {
        // Retry failed (#1917) succeeds this time: the button goes, and the focus moves to the result,
        // which now says what happened, rather than dropping to the page.
        scenario: 'bulk-actions-result',
        initialFocus: 'section:not([hidden]) [data-test="bar"] [data-part="retry"]',
        steps: [
            { key: 'Enter', expectFocus: 'section:not([hidden]) [data-test="bar"] [data-part="result"]' },
        ],
    }],
};

export default bulkActions;
