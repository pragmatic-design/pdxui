/**
 * MANIFEST — pdx-scheduler (#1020, part 3: the time grid; part 4: month, year, agenda; part 5: timeline)
 *
 * Derived from:
 *  - source: packages/ui/src/scheduler/pdx-scheduler.pdx
 *      the HOST <pdx-scheduler> :state(disabled) → an inner
 *        <div class="pdx-scheduler" data-part="root" role="group" aria-label>
 *          <div data-part="toolbar" role="toolbar"> prev · today · next · <div data-part="period"> · views
 *          day / week / days:
 *          <div data-part="grid" role="grid" aria-labelledby="<period>"> one CSS grid; rows are display: contents
 *            header row(s): <div role="columnheader" data-part="columnHeader"> per day (and per resource)
 *            <div role="row" data-part="allDayRow"> → <div role="gridcell" data-part="slot" data-row="0" data-col>
 *            a row per slot → <div role="gridcell" data-part="slot" data-row data-col [data-off] [data-hour]>
 *              <button data-part="event" data-id> placed from the cell it starts in
 *          month: <div data-part="grid" role="grid"> a weekday header row, a row per week of
 *            <div role="gridcell" data-part="slot" data-row data-col [data-outside] [data-today]> →
 *              <button data-part="event" [data-line]> in lanes · <button data-part="more" data-date> «+N»
 *          year: twelve <div data-part="yearMonth" role="grid"> of <div role="gridcell" data-date [data-events]>
 *          agenda: <div data-part="agendaList"> → a date and a <ul> of <button data-part="event"> per day
 *          timeline: <div data-part="grid" role="grid|treegrid"> the scroll container; only the rows and columns in view
 *            a sticky header row of <div role="columnheader" data-part="columnHeader">, then a <div role="rowgroup"> of
 *            <div role="row" [aria-expanded]> placed at its top → <div role="rowheader" data-part="rowHeader" data-row data-col="0">
 *              and <div role="gridcell" data-part="slot" data-row data-col> → <button data-part="event" data-id>, in lanes
 *  - CSS: packages/design/src/components/scheduler.css
 *
 * The date, the zone and the locale are fixed and the now line is off, so the grid is the same every day.
 * Keyboard: the grid is one tab stop (roving tabindex on the cells), the arrows walk the cells.
 * Conservative rules: only invariants true on all themes, no exact px.
 */
import type { ComponentManifest } from './_types';

// The week of Monday 21 September 2026, in Rome, all of it in summer time. Past, so never today:
// a scenario holding today would mark it, and its baseline would change with the date. Two events overlap on Tuesday; one is all day.
const EVENTS = `[{"id":"standup","title":"Stand-up","start":"2026-09-21T09:00","end":"2026-09-21T09:30"},{"id":"review","title":"Review","start":"2026-09-22T10:00","end":"2026-09-22T12:00"},{"id":"call","title":"Call","start":"2026-09-22T11:00","end":"2026-09-22T12:00"},{"id":"offsite","title":"Offsite","start":"2026-09-23","end":"2026-09-25"}]`;
const ROOMS = `[{"id":"a","label":"Room A"},{"id":"b","label":"Room B"}]`;
const ROOM_EVENTS = `[{"id":"a1","title":"Interview","start":"2026-09-22T09:00","end":"2026-09-22T10:00","resource":"a"},{"id":"b1","title":"Workshop","start":"2026-09-22T09:00","end":"2026-09-22T11:00","resource":"b"}]`;
// The grid's own mechanics, measured without the built-in editor: `editor="none"` keeps Enter on an
// event an `event-open` and a create a write. The editor has a scenario of its own.
const FIXED = `date="2026-09-21" time-zone="Europe/Rome" locale="en-US" start-hour="08:00" end-hour="18:00" now-indicator="false" editor="none"`;
const WITH_EDITOR = `date="2026-09-21" time-zone="Europe/Rome" locale="en-US" start-hour="08:00" end-hour="18:00" now-indicator="false"`;
// September 2026: a trip over a weekend into the next week, a busy Thursday (four events, two shown and
// «+2»), a call on Tuesday.
const MONTH_EVENTS = `[{"id":"trip","title":"Trip","start":"2026-09-25","end":"2026-09-30"},{"id":"call","title":"Call","start":"2026-09-22T10:30","end":"2026-09-22T11:00"},{"id":"t1","title":"One","start":"2026-09-24T09:00","end":"2026-09-24T10:00"},{"id":"t2","title":"Two","start":"2026-09-24T11:00","end":"2026-09-24T12:00"},{"id":"t3","title":"Three","start":"2026-09-24T14:00","end":"2026-09-24T15:00"},{"id":"t4","title":"Four","start":"2026-09-24T16:00","end":"2026-09-24T17:00"}]`;
const CALENDAR = `date="2026-09-22" first-day="1" time-zone="Europe/Rome" locale="en-US" now-indicator="false" editor="none"`;
// The timeline: two rooms under a site, and a van. The audit runs Tuesday noon to Wednesday noon in Room
// A; the van has two trips that overlap on Wednesday, so its row takes two lanes.
const SITES = `[{"id":"north","label":"North site","children":[{"id":"a","label":"Room A"},{"id":"b","label":"Room B"}]},{"id":"van","label":"Van"}]`;
const SITE_EVENTS = `[{"id":"audit","title":"Audit","start":"2026-09-22T12:00","end":"2026-09-23T12:00","resource":"a"},{"id":"move","title":"Move","start":"2026-09-21","end":"2026-09-24","resource":"van"},{"id":"pickup","title":"Pickup","start":"2026-09-23T09:00","end":"2026-09-23T13:00","resource":"van"},{"id":"talk","title":"Talk","start":"2026-09-24T09:00","end":"2026-09-24T10:00","resource":"b"}]`;
// A series: a stand-up every weekday at 9:00, from the week before the one on screen.
const SERIES = `[{"id":"daily","title":"Daily","start":"2026-09-14T09:00","end":"2026-09-14T09:30","rrule":"FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR"}]`;
// The same stand-up written as a weekly rule, which the editor's repetition fields can say.
const WEEKLY_SERIES = `[{"id":"daily","title":"Daily","start":"2026-09-14T09:00","end":"2026-09-14T09:30","rrule":"FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"}]`;
// Five hundred resources over a day of half-hour slots: 24 000 cells if every one were drawn.
const MANY = JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ id: `r${i}`, label: `Resource ${i + 1}` })));
const MANY_EVENTS = JSON.stringify([{ id: 'first', title: 'First', start: '2026-09-22T09:00', end: '2026-09-22T11:00', resource: 'r0' }, { id: 'last', title: 'Last', start: '2026-09-22T09:00', end: '2026-09-22T10:00', resource: 'r499' }]);

export const scheduler: ComponentManifest = {
    name: 'scheduler',
    tag: 'pdx-scheduler',
    tier: '3C',
    status: 'wip',
    imports: ['@pdxui/ui/scheduler'],

    scenarios: [
        {
            // The all-day row (#1495): its label was 13px tall and clipped, and the bar touched the grid
            // lines. scheduler-allday-row.spec.ts measures it with one lane and with two.
            id: 'scheduler-allday-one',
            title: 'Scheduler — one all-day event',
            html: `<pdx-scheduler data-test="sched-allday-1" label="Team" view="week" first-day="1" ${FIXED} events='[{"id":"offsite","title":"Offsite","start":"2026-09-23","end":"2026-09-25"}]'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-allday-two',
            title: 'Scheduler — two overlapping all-day events, two lanes',
            html: `<pdx-scheduler data-test="sched-allday-2" label="Team" view="week" first-day="1" ${FIXED} events='[{"id":"offsite","title":"Offsite","start":"2026-09-23","end":"2026-09-25"},{"id":"trip","title":"Trip","start":"2026-09-24","end":"2026-09-26"}]'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-week',
            title: 'Scheduler — A week',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="week" first-day="1" ${FIXED} events='${EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-resources',
            title: 'Scheduler — A day by room',
            html: `<pdx-scheduler data-test="scheduler" label="Rooms" view="day" date="2026-09-22" time-zone="Europe/Rome" locale="en-US" start-hour="08:00" end-hour="18:00" now-indicator="false" editor="none" resources='${ROOMS}' events='${ROOM_EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-editor',
            title: 'Scheduler — The built-in editor',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="week" first-day="1" ${WITH_EDITOR} events='${EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-editor-series',
            title: 'Scheduler — The editor on a series',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="week" first-day="1" ${WITH_EDITOR} events='${WEEKLY_SERIES}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-recurring',
            title: 'Scheduler — A recurring event',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="week" first-day="1" ${FIXED} events='${SERIES}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-disabled',
            title: 'Scheduler — Disabled',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="week" disabled ${FIXED} events='${EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-month',
            title: 'Scheduler — A month',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="month" day-max-events="2" ${CALENDAR} events='${MONTH_EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-year',
            title: 'Scheduler — A year',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="year" ${CALENDAR} events='${MONTH_EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-agenda',
            title: 'Scheduler — An agenda',
            html: `<pdx-scheduler data-test="scheduler" label="Team" view="agenda" ${CALENDAR} events='${MONTH_EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-timeline',
            title: 'Scheduler — A week by resource',
            html: `<pdx-scheduler data-test="scheduler" label="Sites" view="timeline" ${CALENDAR} resources='${SITES}' events='${SITE_EVENTS}'></pdx-scheduler>`,
        },
        {
            id: 'scheduler-timeline-many',
            title: 'Scheduler — A day of 500 resources',
            html: `<pdx-scheduler data-test="scheduler" label="Fleet" view="timeline" timeline-scale="day" ${CALENDAR} resources='${MANY}' events='${MANY_EVENTS}'></pdx-scheduler>`,
        },
        {
            // The tokens are set where the docs say (#1996): on the element and on a subtree. They were
            // declared on the inner root, which hid both. A scheduler without them is the measure.
            id: 'scheduler-tokens',
            title: 'Scheduler — slot height set on the element and on a subtree',
            html: `<pdx-scheduler data-test="sched-default" label="Default" view="day" ${FIXED}></pdx-scheduler>
                <pdx-scheduler data-test="sched-host" label="On the element" view="day" style="--pdx-scheduler-slot-height: 3rem" ${FIXED}></pdx-scheduler>
                <div style="--pdx-scheduler-slot-height: 3rem"><pdx-scheduler data-test="sched-subtree" label="On a subtree" view="day" ${FIXED}></pdx-scheduler></div>`,
        },
        {
            // A failed load (#1916): the app sets load-error; the toolbar stays, the alert is in the view's place.
            id: 'scheduler-error',
            title: 'Scheduler — the load failed',
            html: `<pdx-scheduler data-test="scheduler-error" label="Team" view="week" first-day="1" ${FIXED}></pdx-scheduler>`,
            setup: `
                const host = document.querySelector('section:not([hidden]) [data-test="scheduler-error"]');
                host.loadError = new Error('503 Service Unavailable');
                const shown = () => host.querySelector('[data-part="error"] button');
                for (let i = 0; i < 120 && !shown(); i++) await new Promise(r => requestAnimationFrame(r));
                if (!shown()) throw new Error('scheduler-error: the error state was not drawn');
                if (!host.matches(':state(error)')) throw new Error('scheduler-error: the host is not :state(error)');`,
        },
    ],

    contracts: {
        scenarios: {
            'scheduler-error': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="scheduler-error"] [data-part="error"][role="alert"]',
                      description: 'the failed load is an alert, shown', height: { op: '>', value: 0 } },
                    { selector: 'section:not([hidden]) [data-test="scheduler-error"] [data-part="toolbar"]',
                      description: 'the toolbar stays, so the period can still be moved', height: { op: '>', value: 0 } },
                    { selector: 'section:not([hidden]) [data-test="scheduler-error"] .pdx-data-error-text',
                      description: 'the message reads at 4.5:1, in the danger ink',
                      contrast: { op: '>=', value: 4.5 }, colorVar: '--pdx-color-danger-ink' },
                    { selector: 'section:not([hidden]) [data-test="scheduler-error"] .pdx-data-error-retry',
                      description: 'Retry is a button, at least 24px tall', height: { op: '>=', value: 24 } },
                ],
            },
            'scheduler-week': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="grid"]',
                        description: 'the grid is one CSS grid',
                        display: { op: 'is', value: 'grid' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-id="standup"]',
                        description: 'a half-hour event is tall enough to read a line (>= 16px)',
                        height: { op: '>=', value: 16 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="root"]',
                        description: 'an enabled scheduler is opaque',
                        opacity: { op: '==', value: 1, tolerance: 0.01 },
                    },
                ],
                composition: [
                    {
                        // Review (10–12) and Call (11–12) overlap on Tuesday: side by side, half the column each.
                        description: 'overlapping events share their day column',
                        parent: 'body',
                        children: {
                            review: '[data-test="scheduler"] [data-id="review"]',
                            call: '[data-test="scheduler"] [data-id="call"]',
                            standup: '[data-test="scheduler"] [data-id="standup"]',
                            tuesday: '[data-test="scheduler"] [data-row="1"][data-col="1"]',
                        },
                        relations: [
                            { description: 'Review is left of Call', left: 'review.right', op: '<=', right: 'call.left' },
                            { description: 'a two-hour event is taller than a half-hour one', left: 'review.height', op: '>', right: 'standup.height' },
                            { description: 'two overlapping events fit in one day column', left: 'call.right', op: '<=', right: 'tuesday.right', tolerance: 1 },
                            { description: 'Call starts lower than Review: an hour later', left: 'call.top', op: '>', right: 'review.top' },
                        ],
                    },
                ],
            },
            'scheduler-tokens': {
                composition: [
                    {
                        description: '--pdx-scheduler-slot-height set on the element or on a subtree sizes the slots',
                        parent: 'body',
                        children: {
                            plain: 'section:not([hidden]) [data-test="sched-default"] [data-part="slot"][data-row="1"][data-col="0"]',
                            host: 'section:not([hidden]) [data-test="sched-host"] [data-part="slot"][data-row="1"][data-col="0"]',
                            subtree: 'section:not([hidden]) [data-test="sched-subtree"] [data-part="slot"][data-row="1"][data-col="0"]',
                        },
                        relations: [
                            { description: 'a slot set on the element is taller than the default', left: 'host.height', op: '>', right: 'plain.height' },
                            { description: 'a slot set on a subtree is taller than the default', left: 'subtree.height', op: '>', right: 'plain.height' },
                            { description: 'the element and the subtree give the same slot', left: 'host.height', op: '==', right: 'subtree.height', tolerance: 1 },
                        ],
                    },
                ],
            },
            'scheduler-resources': {
                composition: [
                    {
                        description: 'each room has its own column',
                        parent: 'body',
                        children: {
                            a: '[data-test="scheduler"] [data-id="a1"]',
                            b: '[data-test="scheduler"] [data-id="b1"]',
                        },
                        relations: [
                            { description: 'Room A\'s event is left of Room B\'s', left: 'a.right', op: '<=', right: 'b.left' },
                            { description: 'both start at nine: the same top', left: 'a.top', op: '==', right: 'b.top', tolerance: 1 },
                        ],
                    },
                ],
            },
            'scheduler-month': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="grid"]',
                        description: 'the month is one CSS grid',
                        display: { op: 'is', value: 'grid' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="more"]',
                        description: 'the «+N» of a full day is tall enough to read and hit (>= 12px)',
                        height: { op: '>=', value: 12 },
                    },
                ],
                composition: [
                    {
                        // The week of 21 September is row 3 (from 31 August); Tuesday is column 1, Thursday 3, Friday 4, Sunday 6.
                        description: 'a multi-day event is one bar over its days; a timed one stays in its day',
                        parent: 'body',
                        children: {
                            trip: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="4"] [data-id="trip"]',
                            friday: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="4"]',
                            sunday: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="6"]',
                            call: 'section:not([hidden]) [data-test="scheduler"] [data-id="call"]',
                            tuesday: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="1"]',
                            one: 'section:not([hidden]) [data-test="scheduler"] [data-id="t1"]',
                            two: 'section:not([hidden]) [data-test="scheduler"] [data-id="t2"]',
                            thursday: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="3"]',
                        },
                        relations: [
                            { description: 'the trip starts in Friday', left: 'trip.left', op: '>=', right: 'friday.left' },
                            { description: 'and runs into Sunday', left: 'trip.right', op: '>', right: 'sunday.left' },
                            { description: 'the call is inside Tuesday', left: 'call.right', op: '<=', right: 'tuesday.right', tolerance: 1 },
                            { description: 'Thursday\'s second event is under its first', left: 'two.top', op: '>=', right: 'one.bottom', tolerance: 1 },
                            { description: 'and both are inside the day', left: 'two.bottom', op: '<=', right: 'thursday.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'scheduler-year': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="yearMonth"]',
                        description: 'a month of the year is a grid of seven columns',
                        display: { op: 'is', value: 'grid' },
                    },
                ],
            },
            'scheduler-agenda': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="agendaList"] [data-part="event"]',
                        description: 'an agenda event is a full-height row to hit (>= 24px)',
                        height: { op: '>=', value: 24 },
                    },
                ],
            },
            'scheduler-timeline': {
                composition: [
                    {
                        // Rows: North site 0, Room A 1, Room B 2, Van 3. Columns: Monday 21 is data-col 1, Tuesday 2, Wednesday 3.
                        description: 'an event lies along its row from its start to its end; overlapping ones stack',
                        parent: 'body',
                        children: {
                            audit: 'section:not([hidden]) [data-test="scheduler"] [data-id="audit"]',
                            tuesday: 'section:not([hidden]) [data-test="scheduler"] [data-row="1"][data-col="2"]',
                            wednesday: 'section:not([hidden]) [data-test="scheduler"] [data-row="1"][data-col="3"]',
                            roomA: 'section:not([hidden]) [data-test="scheduler"] [data-row="1"][data-col="0"]',
                            van: 'section:not([hidden]) [data-test="scheduler"] [data-row="3"][data-col="0"]',
                            move: 'section:not([hidden]) [data-test="scheduler"] [data-id="move"]',
                            pickup: 'section:not([hidden]) [data-test="scheduler"] [data-id="pickup"]',
                        },
                        relations: [
                            { description: 'the audit starts inside Tuesday', left: 'audit.left', op: '>', right: 'tuesday.left' },
                            { description: 'and ends inside Wednesday', left: 'audit.right', op: '<', right: 'wednesday.right' },
                            { description: 'past Tuesday\'s end', left: 'audit.right', op: '>', right: 'wednesday.left' },
                            { description: 'the audit is in Room A\'s row', left: 'audit.bottom', op: '<=', right: 'roomA.bottom', tolerance: 1 },
                            { description: 'the van\'s overlapping trips stack: the pickup under the move', left: 'pickup.top', op: '>=', right: 'move.bottom', tolerance: 1 },
                            { description: 'the van\'s row holds both lanes', left: 'van.height', op: '>', right: 'roomA.height' },
                        ],
                    },
                ],
            },
            'scheduler-disabled': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="scheduler"] [data-part="root"]',
                        description: 'a disabled scheduler has reduced opacity',
                        opacity: { op: '<', value: 1 },
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ── the grid pattern: columnheaders, rowheaders, gridcells, named events.
    a11y: {
        scenarios: ['scheduler-week', 'scheduler-resources', 'scheduler-month', 'scheduler-year', 'scheduler-agenda', 'scheduler-timeline', 'scheduler-error'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'scheduler-week',
        targets: [
            { selector: 'section:not([hidden]) [data-test="scheduler"] [data-id="review"]', tolerancePx: 12 },
        ],
    },

    // ── Dim. 4: keyboard ── the bar's eleven buttons (with «Export»), then the grid's one tab stop; the arrows walk the cells.
    keyboard: [{
        scenario: 'scheduler-week',
        steps: [
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="prev"]' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="todayButton"]' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="next"]' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(1)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(2)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(3)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(4)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(5)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(6)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="viewSwitcher"] button:nth-child(7)' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-part="exportButton"]' },
            { key: 'Tab', expectFocus: '[data-test="scheduler"] [data-row="1"][data-col="0"]' },
            { key: 'ArrowRight', expectFocus: '[data-test="scheduler"] [data-row="1"][data-col="1"]' },
            { key: 'ArrowDown', expectFocus: '[data-test="scheduler"] [data-row="2"][data-col="1"]' },
            { key: 'ArrowUp', expectFocus: '[data-test="scheduler"] [data-row="1"][data-col="1"]' },
            { key: 'ArrowUp', expectFocus: '[data-test="scheduler"] [data-row="0"][data-col="1"]' },
        ],
    }, {
        // A failed load (#1916): Tab reaches Retry, and Enter on it asks the app to load again.
        scenario: 'scheduler-error',
        initialFocus: 'section:not([hidden]) [data-test="scheduler-error"] .pdx-data-error-retry',
        steps: [
            { key: 'Enter', expectEvent: { selector: 'section:not([hidden]) [data-test="scheduler-error"]', name: 'pdx-retry' } },
        ],
        tabReachesAll: 'section:not([hidden]) [data-test="scheduler-error"] [data-part="error"]',
    }],

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['scheduler-week', 'scheduler-month', 'scheduler-timeline'],
    },
};

export default scheduler;
