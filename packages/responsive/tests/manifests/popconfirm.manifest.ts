/**
 * MANIFEST — pdx-popconfirm (#1677)
 *
 * Derived from:
 *  - source: packages/ui/src/popconfirm/pdx-popconfirm.pdx
 *      <pdx-popconfirm title description confirm-label cancel-label tone placement disabled>
 *        <trigger/>                                           ← the author's, projected
 *        <pdx-popover data-part="popover" dialog-role="alertdialog" :anchor="trigger">
 *          <div class="pdx-popover-float" role="alertdialog" aria-labelledby aria-describedby>
 *            <div class="pdx-popconfirm-panel" data-part="root">
 *              <p data-part="title"/> <p data-part="description"/>
 *              <div data-part="actions"><button data-part="cancel"/><button data-part="confirm"/></div>
 *  - CSS: packages/design/src/components/popconfirm.css (the panel is popover.css's)
 *
 * The question opens beside its trigger on a click, as pdx-popover does — the same positioning, the
 * same gap token. Focus goes to Cancel; Escape closes and gives it back to the trigger.
 */
import type { ComponentManifest } from './_types';

const PC = 'section:not([hidden]) [data-test="pc"]';
const TRIGGER = 'section:not([hidden]) [data-test="trigger"]';
const FLOAT = `${PC} .pdx-popover-float`;

export const popconfirm: ComponentManifest = {
    name: 'popconfirm',
    tag: 'pdx-popconfirm',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/popconfirm'],

    scenarios: [
        {
            id: 'popconfirm-bottom',
            title: 'Popconfirm — a destructive action, opened by a click',
            html: `
                <div style="padding: 8px 8px 160px 8px;">
                    <pdx-popconfirm data-test="pc" title="Delete this row?" description="It cannot be undone."
                        confirm-label="Delete" tone="danger" placement="bottom-start">
                        <button data-test="trigger" type="button">Delete</button>
                    </pdx-popconfirm>
                </div>`,
        },
        {
            // Open in the picture: the visual runner never clicks (see popover.manifest.ts).
            id: 'popconfirm-open',
            title: 'Popconfirm — open',
            html: `
                <div style="padding: 8px 8px 160px 8px;">
                    <pdx-popconfirm data-test="pc" title="Delete this row?" description="It cannot be undone."
                        confirm-label="Delete" tone="danger" placement="bottom-start" open>
                        <button data-test="trigger" type="button">Delete</button>
                    </pdx-popconfirm>
                </div>`,
        },
    ],

    contracts: {
        scenarios: {
            'popconfirm-bottom': {
                positioning: [
                    {
                        description: 'the question opens below its trigger after a click, at the float gap',
                        trigger: { selector: TRIGGER, action: 'click' },
                        floating: FLOAT,
                        placement: 'bottom',
                        gap: { op: '==', value: 4, tolerance: 1 },
                        withinViewport: true,
                        tolerance: 6,
                    },
                ],
            },
            'popconfirm-open': {
                composition: [
                    {
                        description: 'the answers sit inside the panel, Cancel before Confirm',
                        parent: FLOAT,
                        children: {
                            cancel: `${PC} [data-part="cancel"]`,
                            confirm: `${PC} [data-part="confirm"]`,
                        },
                        relations: [
                            { description: 'cancel inside (left)', left: 'cancel.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'confirm inside (right)', left: 'confirm.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'cancel before confirm', left: 'cancel.right', op: '<=', right: 'confirm.left', tolerance: 1 },
                            { description: 'the two on one line', left: 'cancel.top', op: '==', right: 'confirm.top', tolerance: 2 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['popconfirm-bottom', 'popconfirm-open'],
    },

    isolation: {
        scenario: 'popconfirm-bottom',
        targets: [{ selector: PC, tolerancePx: 10 }],
    },

    // Tab reaches the trigger; Enter opens the question with focus on Cancel, the safe answer; Escape
    // closes it and gives the focus back to the trigger.
    keyboard: {
        scenario: 'popconfirm-bottom',
        steps: [
            { key: 'Tab', expectFocus: TRIGGER },
            { key: 'Enter', expectFocus: `${PC} [data-part="cancel"]` },
            { key: 'Tab', expectFocus: `${PC} [data-part="confirm"]` },
            { key: 'Tab', expectFocus: `${PC} [data-part="cancel"]` },
            { key: 'Escape', expectFocus: TRIGGER },
        ],
    },

    visual: {
        scenarios: ['popconfirm-open'],
    },
};

export default popconfirm;
