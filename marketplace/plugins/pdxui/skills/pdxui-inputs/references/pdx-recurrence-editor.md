### `<pdx-recurrence-editor>`

Edit how often something repeats, as an RFC 5545 RRULE, with a summary in words.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `start` | `start` | string | `''` | The first occurrence, `YYYY-MM-DD`: the weekday and the day of the month a rule leaves to it. |
| `label` | `label` | string | `''` | The group's accessible name; empty, the component string «Repeat». |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `locale` | `locale` | string | `''` | The locale the weekdays, the dates and the summary are written in; empty is the app's, then the page's `lang`, then the browser's. |
| `value` | `value` | string | `''` | The rule, an RFC 5545 RRULE such as `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE`; empty does not repeat. Written on each edit, with `value-change`. |

**Events:** `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group`

**Parts:** `[data-part="root"]` — The group of fields.; `[data-part="every"]` — The «every N days, weeks…» row.; `[data-part="end"]` — The «ends never, after N times, on a date» row.; `[data-part="summary"]` — The rule in words, announced politely when it changes.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `RepeatForm { freq: 'none' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'custom'; interval: number; days: string; monthBy: 'start' | 'day' | 'weekday'; monthDay: number; nth: number; nthDay: string; ends: 'never' | 'count' | 'until'; count: number; until: string; raw: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A recurring invoice** — The rule is edited through fields, never typed. The value is an RFC 5545 RRULE, shown under the editor as it changes; the line under the fields says it in words. `start` gives the weekday and the day of the month a rule leaves to it.

```html
<div class="demo-grid">
  <pdx-recurrence-editor ::value="rule" start="2026-03-17"></pdx-recurrence-editor>
  <div>
    <p class="pdx-txt-small pdx-ink-muted">Value</p>
    <code class="rule">{{ rule || '(empty: does not repeat)' }}</code>
    <h3 class="pdx-txt-small">Upcoming invoices · Europe/Rome</h3>
    <p>First five dates through 2035. Skip or restore a date without changing the rule.</p>
    <ol aria-live="polite">
      @for (dates as date; track date.start) {
        <li><button type="button" @click="skip(date.start)">Skip {{ date.start }}</button></li>
      }
    </ol>
    @for (excluded as date; track date) {
      <button type="button" @click="restore(date)">Restore {{ date }}</button>
    }
  </div>
</div>
```

```js
import { expandSeries } from '@pdxui/ui/recurrence';
let rule = $signal('FREQ=MONTHLY;BYDAY=3TU;COUNT=12');
let excluded = $signal<string[]>([]);
const windowRange = { from: Date.UTC(2026, 2, 16), to: Date.UTC(2035, 11, 31, 23), limit: 5 };
const dates = $derived(expandSeries({
  start: '2026-03-17', end: '2026-03-18', rrule: rule, exdate: excluded,
}, windowRange, 'Europe/Rome'));
function skip(date: string) { excluded = [...excluded, date]; }
function restore(date: string) { excluded = excluded.filter(d => d !== date); }
```

**In a form** — A form submits the rule under the editor's `name`. A rule the fields cannot say — several months, say — is kept as it was and shown as a custom rule.

```html
<form class="demo-stack" @submit.prevent="onSubmit">
  <pdx-recurrence-editor name="repeat" value="FREQ=YEARLY;BYMONTH=6,7"></pdx-recurrence-editor>
  <pdx-button type="submit">Submit</pdx-button>
  <p class="pdx-txt-small">Submitted: <code>{{ submitted || '—' }}</code></p>
</form>
```

```js
let submitted = $signal('');

/** What the form submits under the editor's name. */
function onSubmit(e: SubmitEvent) {
  submitted = String(new FormData(e.target as HTMLFormElement).get('repeat') ?? '');
}
```

