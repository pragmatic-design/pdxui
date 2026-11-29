/**
 * MANIFEST — pdx-time-picker (tier 4, a SEGMENTED time input)
 *
 * Contracts DERIVED by inspecting the source (packages/ui/src/time-picker/pdx-time-picker.pdx)
 * and the CSS (packages/design/variant-sources/components/time-picker.css).
 *
 * Every segment (hours / minutes / [seconds] / [AM-PM]) is a <div role="spinbutton"> set with the keys,
 * the wheel or typed digits, in a role="group" frame (data-part="root"). Two renderings (#1517):
 *   · the FIELD (default): the frame is a text input's, `.pdx-input-wrap.pdx-time-field`, the input's
 *     height at each size; a clock button (data-part="toggle") and Alt+Down open a popup
 *     (data-part="popup", aria-hidden) with an arrow above and below each segment's readout. Escape
 *     closes it. Its keyboard and popup are time-picker-field.spec.ts; its height beside pdx-input is
 *     `time-picker-field-row` below;
 *   · INLINE (`inline`, how pdx-date-picker draws its time): the frame `.pdx-time-picker` holds a column
 *     per segment, its arrows (data-part="arrow", aria-hidden, tabindex -1) above and below it.
 * Size and disabled are the host's (attribute, :state()), #287.
 *
 * ── DETERMINISM (CRITICAL) ──
 *   · value="14:30" FIXED + format="24h" FIXED. 12h/24h is auto-detected from the locale (is12HourClock,
 *     src:45-50): without an explicit format the number of segments (and therefore the selectors) would depend
 *     on the runner's locale → NOT deterministic. With format="24h": hours=14, minutes=30, NO
 *     period segment. parseTime sets _hour=14 (24h does not remap, src:58-62).
 *   · The value is parsed in a setTimeout(0) (src:65) and the DOM is built in a rAF (src:177): both
 *     asynchronous. The runner already waits (waitUntil networkidle + waitForTimeout) → the selectors
 *     .pdx-time-picker / .pdx-time-value are stable when the runner measures.
 *
 * ── a11y (verified) ──
 *   role="group" with aria-label (src:190-191) → a container with an accessible name.
 *   Every .pdx-time-value: role="spinbutton" + aria-label (Hour/Minute/Second/AM-PM) + aria-valuenow.
 *   The arrows are aria-hidden + tabindex=-1 → they enter neither the tab order nor the a11y tree.
 *   ⚠️ aria-valuemin/aria-valuemax are NOT set on the spinbuttons (a note, not blocking).
 *
 * ── Keyboard (verified, src:152-159) ──
 *   ArrowUp → increments the focused segment (aria-valuenow changes); ArrowDown → decrements.
 *   Digit/Tab are handled; NO Enter, NO Escape (there is nothing to open or close). The closest
 *   WAI-ARIA pattern: spinbutton → steps that check aria-valuenow changing under the arrows (deterministic: value=14:30 → hours=14,
 *   ArrowUp → 15). initialFocus on the hours segment.
 *
 * ── Contracts: CONSERVATIVE, no theme-specific px. Invariants universal across the 13 themes:
 *   · the wrap is a visible inline-flex box, radius >= 0 (metro zeroes it, never < 0);
 *   · the segments (spinbuttons) are contained in the wrap, aligned in a row (hours.left <= minutes.left);
 *   · the segments have an interactive cursor (text) and are visible.
 */
import type { ComponentManifest } from './_types';

export const timePicker: ComponentManifest = {
    name: 'time-picker',
    tag: 'pdx-time-picker',
    tier: '4',
    status: 'wip',
    imports: ['@pdxui/ui/time-picker'],

    // ── Scenarios ──
    // format="24h" FIXED → 2 segments (hours, minutes), no period → deterministic selectors.
    scenarios: [
        {
            id: 'time-picker-default',
            title: 'Time Picker — 24h, value 14:30 (segmented spinbutton input)',
            html: `
                <pdx-time-picker data-test="tp"
                    value="14:30"
                    format="24h"
                    aria-label="Meeting time">
                </pdx-time-picker>`,
        },
        {
            // INLINE: the arrows above and below each segment, always shown (#1517).
            id: 'time-picker-inline',
            title: 'Time Picker — inline, 24h, value 14:30 (the arrows beside the segments)',
            html: `
                <pdx-time-picker data-test="tp-in"
                    inline
                    value="14:30"
                    format="24h"
                    aria-label="Meeting time">
                </pdx-time-picker>`,
        },
        {
            // DISABLED: the host's :state(disabled) (#287), drawn faded and inert.
            id: 'time-picker-disabled',
            title: 'Time Picker — Disabled',
            html: `
                <pdx-time-picker data-test="tp-dis"
                    value="14:30"
                    format="24h"
                    aria-label="Meeting time"
                    disabled>
                </pdx-time-picker>`,
        },
        {
            // The component's tokens (#761), set on one element: the fill and text of the segment being
            // edited. The setup focuses that picker's first segment; the one beside it, unfocused, is the
            // control.
            id: 'time-picker-tokens',
            title: 'Time Picker — Component tokens on one element, a segment focused',
            html: `
                <div style="display: grid; gap: 12px; width: 240px;">
                    <pdx-time-picker data-test="tok" value="09:30" style="--pdx-time-picker-segment-bg-focus: rgb(20, 30, 40); --pdx-time-picker-segment-color-focus: rgb(21, 31, 41)"></pdx-time-picker>
                    <pdx-time-picker data-test="tok-plain" value="09:30"></pdx-time-picker>
                </div>`,
            setup: `
                document.querySelector('section:not([hidden]) [data-test="tok"] .pdx-time-value')?.focus();
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // A field the height of the inputs (#1517): beside a pdx-input of its size, in one row. It was
            // a box with an arrow above and below each segment, 96px against the input's 40.
            id: 'time-picker-field-row',
            title: 'Time Picker — beside a pdx-input, in a row, at sm, md and lg',
            html: `
                <div style="display: grid; gap: 12px; width: 460px;">
                    <div data-test="row-sm" style="display: flex; gap: 8px; align-items: flex-start;">
                        <pdx-input data-test="in-sm" size="sm" aria-label="Place, small"></pdx-input>
                        <pdx-time-picker data-test="tp-sm" size="sm" value="09:30" format="24h" aria-label="Start, small"></pdx-time-picker>
                    </div>
                    <div data-test="row-md" style="display: flex; gap: 8px; align-items: flex-start;">
                        <pdx-input data-test="in-md" aria-label="Place"></pdx-input>
                        <pdx-time-picker data-test="tp-md" value="09:30" format="24h" aria-label="Start"></pdx-time-picker>
                    </div>
                    <div data-test="row-lg" style="display: flex; gap: 8px; align-items: flex-start;">
                        <pdx-input data-test="in-lg" size="lg" aria-label="Place, large"></pdx-input>
                        <pdx-time-picker data-test="tp-lg" size="lg" value="09:30" format="24h" aria-label="Start, large"></pdx-time-picker>
                    </div>
                </div>`,
        },
    ],

    // ── Dim. 1: the mathematical contract (universal, every theme) ──
    contracts: {
        scenarios: {
            'time-picker-field-row': {
                composition: (['sm', 'md', 'lg'] as const).map((s) => ({
                    description: `${s}: the time field is the input's height, its frame on the input's top`,
                    parent: `section:not([hidden]) [data-test="row-${s}"]`,
                    children: {
                        input: `section:not([hidden]) [data-test="in-${s}"] [data-part="root"]`,
                        time: `section:not([hidden]) [data-test="tp-${s}"] [data-part="root"]`,
                    },
                    relations: [
                        { description: 'equal heights', left: 'time.height', op: '==' as const, right: 'input.height', tolerance: 1 },
                        { description: 'frames share a top', left: 'time.top', op: '==' as const, right: 'input.top', tolerance: 1 },
                    ],
                })),
            },
            'time-picker-tokens': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="tok"] .pdx-time-value', description: '--pdx-time-picker-segment-bg-focus on the element is the focused segment\'s fill', backgroundColor: { op: 'is', value: 'rgb(20, 30, 40)' } },
                    { selector: 'section:not([hidden]) [data-test="tok"] .pdx-time-value', description: '--pdx-time-picker-segment-color-focus on the element is the focused segment\'s text', colorVar: '--pdx-time-picker-segment-color-focus' },
                    { selector: 'section:not([hidden]) [data-test="tok-plain"] .pdx-time-value', description: 'control: an unfocused segment does not take the focus fill', backgroundColor: { op: 'isNot', value: 'rgb(20, 30, 40)' } },
                ],
            },
            'time-picker-default': {
                standalone: [
                    {
                        // CSS:4 → .pdx-time-picker { display: inline-flex } → box visibile.
                        selector: 'section:not([hidden]) [data-test="tp"] [data-part="root"]',
                        description: 'time picker wrap is a visible inline-flex box',
                        display: { op: 'isNot', value: 'none' },
                    },
                    {
                        // CSS:8 → border-radius: var(--pdx-radius-md). Non-negative (metro zeroes it, never < 0).
                        selector: 'section:not([hidden]) [data-test="tp"] [data-part="root"]',
                        description: 'time picker wrap radius is non-negative',
                        radius: {
                            topLeft: { op: '>=', value: 0 },
                            topRight: { op: '>=', value: 0 },
                            bottomLeft: { op: '>=', value: 0 },
                            bottomRight: { op: '>=', value: 0 },
                        },
                    },
                    {
                        // The field's popup of arrows is closed at rest (#1517).
                        selector: 'section:not([hidden]) [data-test="tp"] [data-part="popup"]',
                        description: 'the field\'s popup is closed at rest',
                        display: { op: 'is', value: 'none' },
                    },
                    {
                        // CSS:75 → .pdx-time-value { cursor: text } → an editable segment (interactive).
                        selector: 'section:not([hidden]) [data-test="tp"] [data-part="segment"]',
                        description: 'segment is an editable interactive field (cursor text)',
                        cursor: { op: 'is', value: 'text' },
                    },
                ],
                composition: [
                    {
                        // The segments (spinbuttons) and the separators live inside the wrap, in a row.
                        // first = segmento ORE, last = segmento MINUTI (format 24h → 2 segmenti).
                        description: 'segments are contained in the wrap and laid out left-to-right',
                        parent: 'section:not([hidden]) [data-test="tp"] [data-part="root"]',
                        children: {
                            wrap: 'section:not([hidden]) [data-test="tp"] [data-part="root"]',
                            hour: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Hour"]',
                            minute: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Minute"]',
                        },
                        relations: [
                            { description: 'hour segment within wrap', left: 'hour', op: 'contained-in', right: 'wrap' },
                            { description: 'minute segment within wrap', left: 'minute', op: 'contained-in', right: 'wrap' },
                            { description: 'hour is to the left of minute', left: 'hour.left', op: '<=', right: 'minute.left' },
                        ],
                    },
                ],
            },

            'time-picker-inline': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="tp-in"] .pdx-time-picker[data-part="root"]', description: 'inline: the frame is the arrows\' box', display: { op: 'isNot', value: 'none' } },
                    { selector: 'section:not([hidden]) [data-test="tp-in"] [data-part="arrow"]', description: 'inline: an up and a down arrow per segment, shown', count: { op: '==', value: 4 } },
                    { selector: 'section:not([hidden]) [data-test="tp-in"] [data-part="toggle"]', description: 'inline: no clock button', count: { op: '==', value: 0 } },
                ],
                composition: [
                    {
                        description: 'inline: the hour\'s arrows above and below it',
                        parent: 'section:not([hidden]) [data-test="tp-in"] [data-part="root"]',
                        children: {
                            up: 'section:not([hidden]) [data-test="tp-in"] .pdx-time-arrow-up',
                            hour: 'section:not([hidden]) [data-test="tp-in"] [data-part="segment"][aria-label="Hour"]',
                            down: 'section:not([hidden]) [data-test="tp-in"] .pdx-time-arrow-down',
                        },
                        relations: [
                            { description: 'up arrow above the hour', left: 'up.bottom', op: '<=', right: 'hour.top', tolerance: 1 },
                            { description: 'down arrow below the hour', left: 'down.top', op: '>=', right: 'hour.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },

            'time-picker-disabled': {
                states: [
                    {
                        description: 'disabled is the custom state :state(disabled)',
                        selector: 'section:not([hidden]) [data-test="tp-dis"] [data-part="root"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="tp-dis"]', name: 'disabled' },
                        changes: { pointerEvents: { op: 'is', value: 'none' } },
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // role="group" + aria-label="Meeting time" (the scenario fills aria-label in) → an accessible name.
    // Every spinbutton has aria-label + aria-valuenow. The arrows are aria-hidden+tabindex=-1.
    // No disableRule: I am not masking real bugs.
    a11y: {
        scenarios: ['time-picker-default', 'time-picker-inline'],
    },

    // ── Dim. 3: style isolation ──
    // The frame must keep its box under hostile global CSS. The height depends on the
    // content (padding + the segments' height + the host's line-height) → not a clean structural invariant →
    // skipHeight. The radius (a CSS value, not scaled) stays asserted. A generous tolerance on the box.
    isolation: {
        scenario: 'time-picker-default',
        targets: [
            { selector: 'section:not([hidden]) [data-test="tp"] [data-part="root"]', tolerancePx: 10, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard (spinbutton — NOT listbox/menu/dialog) ──
    // ArrowUp/ArrowDown on the focused segment change aria-valuenow; the field's popup (Alt+Down,
    // Escape) is time-picker-field.spec.ts.
    // value="14:30" + format="24h" → ore=14. initialFocus = segmento ore. ArrowUp → 15, ArrowDown → 14.
    // The steps check aria-valuenow.
    keyboard: {
        scenario: 'time-picker-default',
        initialFocus: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Hour"]',
        steps: [
            // ArrowUp: ore 14 → 15.
            { key: 'ArrowUp', expectAttr: { selector: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Hour"]', name: 'aria-valuenow', value: '15' } },
            // ArrowDown: hours 15 → 14 (back to the initial value).
            { key: 'ArrowDown', expectAttr: { selector: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Hour"]', name: 'aria-valuenow', value: '14' } },
            // The focus stays on the hours segment after the arrows (the arrows do not move it).
            { key: 'ArrowUp', expectFocus: 'section:not([hidden]) [data-test="tp"] [data-part="segment"][aria-label="Hour"]' },
        ],
    },

    // ── Dim. 5: visual regression (Docker) — a single scenario ──
    visual: {
        scenarios: ['time-picker-default', 'time-picker-inline'],
    },
};

export default timePicker;
