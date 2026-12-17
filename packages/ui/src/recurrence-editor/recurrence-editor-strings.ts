// The English defaults of 'recurrence-editor', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-recurrence-editor (#1681), formerly pdx-scheduler's: `repeats` and the `every…` labels name how
// often it repeats, `customRule` a rule the fields cannot say, `every` with a `unit…` every how many,
// `onDays` a weekly rule's weekdays, `monthlyOn` a monthly rule's day — `onMonthDay`, `onLastMonthDay`
// or `onNthWeekday`, its `nth…` the ordinal — and `repeatEnds` / `endsAfter` / `endsOn` / `times` /
// `repeatUntil` when it stops. The `summary…` strings make the line under the fields, each wrapping
// the `{rule}` before it: «Every 2 weeks on Monday and Wednesday, until March 31, 2027».
registerComponentStrings('recurrence-editor', {
    label: 'Repeat',
    repeats: 'Repeats', repeatNever: 'Never', everyDay: 'Every day', everyWeek: 'Every week', everyMonth: 'Every month',
    everyYear: 'Every year', customRule: 'Custom rule', every: 'Every',
    unitDays: 'days', unitWeeks: 'weeks', unitMonths: 'months', unitYears: 'years', onDays: 'On',
    monthlyOn: 'On', onMonthDay: 'Day {day}', onLastMonthDay: 'The last day', onNthWeekday: 'The {nth} {weekday}',
    nth1: 'first', nth2: 'second', nth3: 'third', nth4: 'fourth', nthLast: 'last',
    repeatEnds: 'Ends', endsAfter: 'After', endsOn: 'On', times: 'Times', repeatUntil: 'End repeat',
    summaryNone: 'Does not repeat', summaryCustom: 'Custom rule',
    summaryDaily: '{n, plural, one {Every day} other {Every # days}}',
    summaryWeekly: '{n, plural, one {Every week} other {Every # weeks}}',
    summaryMonthly: '{n, plural, one {Every month} other {Every # months}}',
    summaryYearly: '{n, plural, one {Every year} other {Every # years}}',
    summaryOnDays: '{rule} on {days}', summaryOnMonthDay: '{rule} on day {day}',
    summaryOnLastMonthDay: '{rule} on the last day', summaryOnNthWeekday: '{rule} on the {nth} {weekday}',
    summaryCount: '{rule}, {n, plural, one {once} other {# times}}', summaryUntil: '{rule}, until {date}',
});
