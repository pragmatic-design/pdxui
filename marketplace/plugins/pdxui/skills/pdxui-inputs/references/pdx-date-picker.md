### `<pdx-date-picker>`

Pick a date from a calendar.

**Use it when** a form asks for a date, a date-time, a range, a week, a month, a quarter or a year — and,
with `editable`, lets it be typed.
**Not when** only a time is wanted → `pdx-time-picker`; a calendar always on screen, with no field →
`pdx-calendar`.

**Pitfalls**
- Without `editable` the date cannot be typed at all, and `editable` covers the modes `date` and `datetime` only.
- An editable value commits on Enter or blur — AFTER the native `change` of its text box. Listen to
  `value-change`, not `change`, or a resumed draft comes back without its end date.
- A typed date that does not exist, or falls outside `min`/`max`, marks the field invalid and keeps the last
  good value.
- The value has a shape per mode: the ISO date; the date and its time, `2026-03-14T09:30`, in `datetime`;
  `[start, end]` for a range or a week. `getDate()`, `getRange()` and `getTime()` read the parts.
- `calendar` changes the display only; the value and its math stay Gregorian ISO.
- The calendar inside has parts of its own, among them a `root`. Select the picker's parts as its
  children: `pdx-date-picker > [data-part="root"]` is the trigger; a bare `pdx-date-picker
  [data-part="root"]` also finds the calendar's frame.

**Composes with** `pdx-form` + `pdx-form-field` (bound through its model, `::value="f.x"`) · `pdx-auto-form` / `pdx-form-template` (a
schema `date` field is drawn as an editable picker) · `@form` touched state (it emits `pdx-blur` when focus
leaves both the field and its panel).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `rangeStart` | `rangestart` | string | `''` | Range start (ISO). |
| `rangeEnd` | `rangeend` | string | `''` | Range end (ISO). |
| `mode` | `mode` | string | `'date'` | Picker mode. |
| `locale` | `locale` | string | `''` | Locale for formatting and i18n. Empty: the page's language (`lang`), then the browser's. |
| `format` | `format` | string | `''` | A date format's name, registered once in `initI18n({ dateFormats })` or `defineFormats()`: the date the field shows. Empty, or a name no date format has (a dev warning, `PDX_UNKNOWN_FORMAT`): the locale's medium date. What a typed date is read as does not change. |
| `calendar` | `calendar` | string | `'gregory'` | Calendar system for display. |
| `numberOfMonths` | `numberofmonths` | number | `0` | Number of calendar months to show (1-3). |
| `weekNumbers` | `weeknumbers` | boolean | `false` | Show week numbers. |
| `min` | `min` | string | `''` | Minimum date (ISO). |
| `max` | `max` | string | `''` | Maximum date (ISO). |
| `disabledDates` | — | Record<string, unknown> \| null | `null` | Function: (iso) => boolean for disabled dates. |
| `highlightedDates` | — | Record<string, unknown> \| null | `null` | Function: (iso) => string\|false for highlighted dates. |
| `fiscalStartMonth` | `fiscalstartmonth` | number | `1` | Fiscal year start month (1-12). |
| `presets` | — | unknown[] | `[]` | Preset date options (array of { label, value }). |
| `showCompare` | `showcompare` | boolean | `false` | Show comparison range toggle. |
| `compareStart` | `comparestart` | string | `''` | Compare range start (ISO). |
| `compareEnd` | `compareend` | string | `''` | Compare range end (ISO). |
| `showTime` | `showtime` | boolean | `false` | Show time picker alongside date. |
| `timeFormat` | `timeformat` | string | `'auto'` | Time format (12h/24h/auto). |
| `showSeconds` | `showseconds` | boolean | `false` | Show seconds in time picker. |
| `timeStep` | `timestep` | number | `1` | Time step (1/5/15/30). |
| `clearable` | `clearable` | boolean | `true` | Allow clearing the value. |
| `disabled` | `disabled` | boolean | `false` | Disabled state. |
| `readonly` | `readonly` | boolean | `false` | Readonly state. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text. |
| `name` | `name` | string | `''` | Name for form participation. |
| `inline` | `inline` | boolean | `false` | Inline calendar (no popover, always visible). |
| `fixedWeeks` | `fixedweeks` | boolean | `true` | Fixed weeks in calendar. |
| `firstDay` | `firstday` | number | `-1` | First day of week (-1 = auto). |
| `ariaLabel` | `arialabel` | string | `''` | Aria label. |
| `editable` | `editable` | boolean | `false` | The date can be typed: the trigger's text is an input (still the combobox), read in the locale's numeric pattern or as ISO, committed on Enter and blur. The calendar icon opens the popup, as does Alt+ArrowDown. Modes `date` and `datetime` (its date part); the others keep the plain trigger. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input. |
| `value` | `value` | string \| string[] | `''` | The date, or `[start, end]` with `mode="daterange"` or `"datetimerange"`. A form submits it; a range as two entries, one per date (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getDate()` | The date chosen, ISO: the range's start in a range or week mode; '' with none. |
| `getRange()` | The range chosen, or the one a week, month, quarter or year covers: `[start, end]`, ISO dates. |
| `getTime()` | The time, `HH:mm[:ss]`: the start's in a range. |
| `getEndTime()` | The end's time in a range with times. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `show()` | Open the popup; open already, it stays open. |
| `close()` | Close the popup. |
| `toggle()` | Open the popup when closed, close it when open. |

**Events:** `open-change` → `detail: { value: boolean }` — The popup opened (`true`) or closed (`false`): its open state, read-only, as an overlay's (#287).; `pdx-blur` — Fired when the focus leaves the component: the trigger, the panel and what they hold.; `pdx-clear` — Fired when the clear button or `clear()` empties the value, after its `value-change`.; `value-change` → `detail: { value: string | string[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `combobox` · `dialog`

**States:** `:state(open)` — The popup is open.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.

**Parts:** `[data-part="root"]` — The trigger, the combobox unless `editable`: the frame, its border and background.; `[data-part="input"]` — The text field inside the trigger, while `editable`: the combobox then.; `[data-part="clear"]` — The clear button, while `clearable`, something is chosen and not `disabled`.; `[data-part="popup"]` — The floating panel, a `role="dialog"`, that holds the calendar, the time and the presets.; `[data-part="preset"]` — A preset button in the panel's sidebar.; `[data-part="calendar"]` — The `pdx-calendar` the picker draws, in the panel or `inline`.

**Tokens:** `--pdx-input-border-color` — The trigger is the text input's frame, `.pdx-input-wrap`, and reads pdx-input's tokens (#761): its border at rest (the outlined input style).; `--pdx-input-border-color-focus` — The frame's border while focused (the outlined input style).; `--pdx-input-border-width` — The frame's bottom border, in the filled input style.; `--pdx-input-min-height` — The frame's height, at the md size.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `DatePreset { label: string; value: string | [string, string] }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Date Picker** — Click to open calendar. Select a date. Clearable by default.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Default (empty)</span>
    <pdx-date-picker placeholder="Pick a date"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Pre-selected value</span>
    <pdx-date-picker value="2024-06-15"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Disabled</span>
    <pdx-date-picker disabled value="2024-06-15"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Readonly</span>
    <pdx-date-picker readonly value="2024-03-10"></pdx-date-picker>
  </div>
</div>
```

**9 Selection Modes** — date, datetime, daterange, datetimerange, time, week, month, year, quarter.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">date</span>
    <pdx-date-picker mode="date" placeholder="Select date"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">datetime</span>
    <pdx-date-picker mode="datetime" placeholder="Date + time"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">daterange</span>
    <pdx-date-picker mode="daterange" placeholder="Start — End"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">time</span>
    <pdx-date-picker mode="time" placeholder="Select time"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">week</span>
    <pdx-date-picker mode="week" placeholder="Select week"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">month</span>
    <pdx-date-picker mode="month" placeholder="Select month"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">year</span>
    <pdx-date-picker mode="year" placeholder="Select year"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">quarter</span>
    <pdx-date-picker mode="quarter" placeholder="Select quarter"></pdx-date-picker>
  </div>
</div>
```

**Calendar Systems (13)** — All powered by `Intl.DateTimeFormat` — zero translation files. Display only, math stays Gregorian.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Gregorian (default)</span>
    <pdx-date-picker value="2024-06-15" calendar="gregory"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Islamic (Umm al-Qura)</span>
    <pdx-date-picker value="2024-06-15" calendar="islamic-umalqura" locale="ar"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Hebrew</span>
    <pdx-date-picker value="2024-06-15" calendar="hebrew" locale="he"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Japanese (Imperial era)</span>
    <pdx-date-picker value="2024-06-15" calendar="japanese" locale="ja"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Buddhist</span>
    <pdx-date-picker value="2024-06-15" calendar="buddhist" locale="th"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Persian</span>
    <pdx-date-picker value="2024-06-15" calendar="persian" locale="fa"></pdx-date-picker>
  </div>
</div>
```

**Min/Max & Disabled Dates** — Constrain selectable dates. Disabled dates are grayed out.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Min: 2024-01-01, Max: 2024-12-31</span>
    <pdx-date-picker min="2024-01-01" max="2024-12-31" placeholder="2024 only"></pdx-date-picker>
  </div>
</div>
```

**Editable** — With `editable` the date can be typed, in the locale's pattern or as ISO (2024-06-23), and is committed on Enter or when the field loses focus. A date that does not exist, or one outside min/max, marks the field invalid and keeps the last good value. In `datetime` the time typed after the date is read too. The calendar button, or Alt+ArrowDown, opens the calendar.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">en-US — month/day/year, 2024 only</span>
    <pdx-date-picker editable locale="en-US" min="2024-01-01" max="2024-12-31" value="2024-06-23" aria-label="Delivery date"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">it-IT — day/month/year</span>
    <pdx-date-picker editable locale="it-IT" aria-label="Data di consegna"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">datetime — the time after the date, 24-hour or with AM/PM</span>
    <pdx-date-picker editable mode="datetime" locale="en-US" aria-label="Appointment"></pdx-date-picker>
  </div>
</div>
```

**Standalone Calendar** — `<pdx-calendar>` can be used standalone without the picker wrapper. Inline mode, week numbers, multiple months.

```html
<div class="demo-row">
  <pdx-calendar inline></pdx-calendar>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">With Week Numbers</h3>
<div class="demo-row">
  <pdx-calendar inline :week-numbers="true"></pdx-calendar>
</div>
```

**Time Picker Standalone** — `<pdx-time-picker>` — segmented input with spinbutton semantics. Up/Down arrows, digit typing, Tab between segments.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">24h (default)</span>
    <pdx-time-picker value="14:30" format="24h"></pdx-time-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">12h with AM/PM</span>
    <pdx-time-picker value="14:30" format="12h"></pdx-time-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">With seconds</span>
    <pdx-time-picker value="09:15:30" format="24h" showseconds></pdx-time-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">15-minute step</span>
    <pdx-time-picker value="10:00" format="24h" :step="15"></pdx-time-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Auto (Italian locale → 24h, no AM/PM)</span>
    <pdx-time-picker value="14:30" format="auto" locale="it"></pdx-time-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Auto (US locale → 12h with AM/PM)</span>
    <pdx-time-picker value="14:30" format="auto" locale="en-US"></pdx-time-picker>
  </div>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Sizes</h3>
<div class="demo-row">
  <pdx-time-picker value="10:30" size="sm" format="24h"></pdx-time-picker>
  <pdx-time-picker value="10:30" format="24h"></pdx-time-picker>
  <pdx-time-picker value="10:30" size="lg" format="24h"></pdx-time-picker>
</div>
```

**Date Range** — Click start, hover preview, click end. Auto-swap if end < start. 2-month view for range mode.

```html
<div class="demo-row">
  <pdx-date-picker mode="daterange" :number-of-months="2" placeholder="Select range"></pdx-date-picker>
</div>
```

**Presets** — Quick-select buttons in the panel sidebar. Pass an array of `{ label, value }` objects.

```html
<div class="demo-row">
  <pdx-date-picker mode="daterange" :number-of-months="2" placeholder="With presets" :presets="rangePresets"></pdx-date-picker>
</div>
```

```js
import { addDays, addMonths, getMonthRange, parseISO, today } from '@pdxui/core';
import type { DatePreset } from '@pdxui/ui/date-picker';

function monthOf(iso: string): [string, string] {
  const { year, month } = parseISO(iso);
  const { start, end } = getMonthRange(year, month);
  return [start, end];
}

const now = today();
const rangePresets: DatePreset[] = [
  { label: 'Today', value: [now, now] },
  { label: 'Last 7 days', value: [addDays(now, -6), now] },
  { label: 'Last 30 days', value: [addDays(now, -29), now] },
  { label: 'This month', value: monthOf(now) },
  { label: 'Last month', value: monthOf(addMonths(now, -1)) },
];
```

**Highlighted Dates** — Mark specific dates with a dot indicator via `highlightedDates` callback. The standalone calendar below highlights the 5th, 15th, and 25th of each month.

```html
<div class="demo-row">
  <pdx-calendar inline :highlightedDates="highlightFn"></pdx-calendar>
</div>
```

```js
function highlightFn(iso) {
  const d = parseInt(iso.split('-')[2]);
  return d === 5 || d === 15 || d === 25 ? 'event' : false;
}
```

**Fiscal Year / Quarter** — Configurable fiscal start month. Q1 starts in April if `fiscal-start-month="4"`.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Quarter picker (fiscal April start)</span>
    <pdx-date-picker mode="quarter" :fiscal-start-month="4" placeholder="Select fiscal quarter"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Quarter picker (calendar year)</span>
    <pdx-date-picker mode="quarter" :fiscal-start-month="1" placeholder="Select calendar quarter"></pdx-date-picker>
  </div>
</div>
```

**Inline Calendar (No Popover)** — Calendar rendered directly in the page. Ideal for dashboards.

```html
<div class="demo-row">
  <pdx-date-picker inline value="2024-06-15"></pdx-date-picker>
</div>
```

**Sizes**

```html
<div class="demo-row">
  <pdx-date-picker size="sm" placeholder="Small"></pdx-date-picker>
  <pdx-date-picker placeholder="Medium (default)"></pdx-date-picker>
  <pdx-date-picker size="lg" placeholder="Large"></pdx-date-picker>
</div>
```

**Locale Support** — Month/day names, date format, first day of week — all from Intl. Zero translation files.

```html
<div class="demo-stack">
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Italian</span>
    <pdx-date-picker value="2024-06-15" locale="it"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">German</span>
    <pdx-date-picker value="2024-06-15" locale="de"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Japanese</span>
    <pdx-date-picker value="2024-06-15" locale="ja"></pdx-date-picker>
  </div>
  <div class="demo-labeled">
    <span class="pdx-txt-small pdx-ink-muted">Arabic</span>
    <pdx-date-picker value="2024-06-15" locale="ar"></pdx-date-picker>
  </div>
</div>
```

