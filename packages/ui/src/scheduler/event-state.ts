// What a view of pdx-scheduler shows of an event's state while it is dragged and what the pointer may
// do with it, and the name a month's event reads under: shared by the component and its @internal
// views (#1020), which draw the events the component moves.

import { addDays } from '@pdxui/core';
import { uiString, format } from '../shared/i18n';
import './scheduler-strings';
import { allowed } from './drag-model';
import { clockLabel, dayRange, spanLabel } from './labels';
import { resourceLabels } from './event-style';
import { eventInstant, zonedParts } from './time';
import { eventDates, isAllDay, type SchedulerEvent, type SchedulerResource } from './grid-model';
import type { Draft } from './scheduler-drag';

/** The id the range being created is drawn under while it is dragged. */
export const DRAFT_ID = 'pdx-scheduler-draft';

/** The scheduler's own say over moves: off when disabled, and `readonly` for the events without their own. */
export type MoveRules = { disabled: boolean; readonly: boolean; resources: readonly SchedulerResource[] };

/** Whether the pointer may move (`move`) or resize (`resize`) the event; never the range being created. */
export function canDo(e: SchedulerEvent, what: 'move' | 'resize', rules: MoveRules): boolean {
    return !rules.disabled && e.id !== DRAFT_ID && allowed(e, what, rules.resources, { readonly: rules.readonly });
}

/** Whether the event is the one being dragged, or the range being created is. */
export function isDraggedEvent(e: SchedulerEvent, draft: Draft | null): boolean {
    return draft !== null && (e.id === draft.id || (draft.id === '' && e.id === DRAFT_ID));
}

/**
 * Where an event is, wherever it is: its time (or «All day») and its days, then its resources; what a
 * keyboard move says at each step.
 */
export function eventWhen(e: SchedulerEvent, timeZone: string, locale: string, resources: readonly SchedulerResource[]): string {
    const d = eventDates(e, timeZone);
    const days = dayRange(d.from, addDays(d.to, -1), locale);
    const minutes = (iso: string) => zonedParts(eventInstant(iso, timeZone), timeZone).minutes;
    const names = resourceLabels(e, resources);
    return (isAllDay(e) ? uiString('scheduler', 'allDay') : spanLabel(minutes(e.start), minutes(e.end), locale)) + ', ' + days + (names ? ', ' + names : '');
}

/** A month's event: its time (or «All day») and its days in this week, then its resources. */
export function monthEventName(e: SchedulerEvent, minutes: number | null, days: readonly string[], first: number, span: number,
    locale: string, resources: readonly SchedulerResource[]): string {
    const dates = dayRange(days[first], days[first + span - 1], locale);
    const names = resourceLabels(e, resources);
    // A timed event shows its time before its title: its name says them in that order (WCAG 2.5.3).
    const name = minutes === null
        ? format(uiString('scheduler', 'eventName'), { title: e.title, when: uiString('scheduler', 'allDay') + ', ' + dates })
        : format(uiString('scheduler', 'eventNameTimeFirst'), { time: clockLabel(minutes, locale), title: e.title, when: dates });
    return name + (names ? ', ' + names : '');
}
