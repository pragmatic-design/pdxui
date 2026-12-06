/**
 * MANIFEST — pdx-recurrence-editor (#1681)
 *
 * Derived from:
 *  - source: packages/ui/src/recurrence-editor/pdx-recurrence-editor.pdx
 *      <pdx-recurrence-editor value start label disabled locale>
 *        <div class="pdx-recurrence-editor" data-part="root" role="group">
 *          <pdx-form-field Repeats><pdx-select/></pdx-form-field>
 *          <div data-part="every"> Every <pdx-number-input/> weeks </div>
 *          <pdx-toggle-group> Mon … Sun </pdx-toggle-group>       ← a weekly rule
 *          <div data-part="end"> Ends <pdx-select/> <pdx-number-input/> </div>
 *          <p data-part="summary" aria-live="polite"/>
 *  - CSS: packages/design/src/components/recurrence-editor.css (the fields are the controls' own)
 *
 * Formerly pdx-scheduler's repetition fields: the scheduler's editor renders this one, and its own
 * certification (scheduler-editor-repeat.spec.ts) drives it there.
 */
import type { ComponentManifest } from './_types';

const S = 'section:not([hidden])';
const RE = `${S} [data-test="re"]`;

export const recurrenceEditor: ComponentManifest = {
    name: 'recurrence-editor',
    tag: 'pdx-recurrence-editor',
    tier: '1B',
    status: 'wip',
    imports: ['@pdxui/ui/recurrence-editor'],

    scenarios: [
        {
            id: 'recurrence-editor-weekly',
            title: 'Recurrence editor — every 2 weeks on Monday and Wednesday, 6 times',
            html: `
                <div style="padding: 16px; max-width: 420px;">
                    <pdx-recurrence-editor data-test="re" locale="en-US" start="2026-03-16"
                        value="FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=6"></pdx-recurrence-editor>
                </div>`,
        },
    ],

    contracts: {
        scenarios: {
            'recurrence-editor-weekly': {
                standalone: [
                    {
                        selector: `${RE} [data-part="summary"]`,
                        description: 'the summary reads on the page (AA)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: `${RE} pdx-toggle`,
                        description: 'seven weekday toggles',
                        count: { op: '==', value: 7 },
                    },
                ],
                composition: [
                    {
                        description: 'the fields stack in order, the summary last, all inside the editor',
                        parent: `${RE} [data-part="root"]`,
                        children: {
                            every: `${RE} [data-part="every"]`,
                            days: `${RE} pdx-toggle-group`,
                            end: `${RE} [data-part="end"]`,
                            summary: `${RE} [data-part="summary"]`,
                        },
                        relations: [
                            { description: 'every above the weekdays', left: 'every.bottom', op: '<=', right: 'days.top', tolerance: 1 },
                            { description: 'the weekdays above the end', left: 'days.bottom', op: '<=', right: 'end.top', tolerance: 1 },
                            { description: 'the end above the summary', left: 'end.bottom', op: '<=', right: 'summary.top', tolerance: 1 },
                            { description: 'summary inside (bottom)', left: 'summary.bottom', op: '<=', right: 'parent.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['recurrence-editor-weekly'],
    },

    isolation: {
        scenario: 'recurrence-editor-weekly',
        targets: [{ selector: `${RE} [data-part="summary"]`, tolerancePx: 10 }],
    },

    visual: {
        scenarios: ['recurrence-editor-weekly'],
    },
};

export default recurrenceEditor;
