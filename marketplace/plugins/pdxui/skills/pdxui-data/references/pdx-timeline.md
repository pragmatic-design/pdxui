### `<pdx-timeline>`

A vertical sequence of events.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | The data items to render. |
| `reverse` | `reverse` | boolean | `false` | Renders items newest-first. |
| `pending` | `pending` | boolean | `false` | Shows a pending node at the end. |
| `pendingLabel` | `pendinglabel` | string | `''` | The pending row's text. Empty: the timeline.pending component string. |
| `clickable` | `clickable` | boolean | `false` | Whether items are clickable. |
| `mode` | `mode` | 'left' \| 'right' \| 'alternate' \| 'horizontal' | `'left'` | Where the events sit: beside the line, on the right of it, both sides in turn, or in a row. |
| `connectorStyle` | `connectorstyle` | 'solid' \| 'dashed' \| 'dotted' | `'solid'` | How the connector between the dots is drawn. |
| `dotAlign` | `dotalign` | 'start' \| 'center' \| 'end' | `'start'` | Where a dot sits against its event's content. |

**Events:** `pdx-click` → `detail: { item: TimelineItem; index: number }` — A clickable event was clicked, or pressed with Enter or Space.

**Slot:** `content` — Renders the content of one entry: a snippet `content(item, index)`.

**States:** `:state(pending)` — `pending`: a last row says more is to come.; `:state(clickable)` — `clickable`: each event is a tab stop, and a click or Enter emits `pdx-click`.

**Parts:** `[data-part="list"]` — The `<ol>` of events.; `[data-part="item"]` — One event, an `<li>`.; `[data-part="track"]` — The column of an event's line and dot.; `[data-part="line"]` — The connector, drawn as the axis `connector-style` says.; `[data-part="dot"]` — The event's dot, with its icon when it has one.; `[data-part="content"]` — The event's text, or the `content` snippet.; `[data-part="title"]` — The event's title.; `[data-part="description"]` — The event's description.; `[data-part="date"]` — The event's date.; `[data-part="pending"]` — The pending row, while `pending`.

**Shapes:** `TimelineItem { title: string; description?: string; date?: string; icon?: string; color?: string; status?: 'default' | 'success' | 'warning' | 'error' | 'info'; statusLabel?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple order tracking timeline (left mode, default).

```html
<div class="demo-container">
  <pdx-timeline :items="basicEvents"></pdx-timeline>
</div>
```

```js
const basicEvents = [
  { title: 'Order Placed', description: 'Your order #12345 has been placed.', date: 'Apr 1, 2026' },
  { title: 'Payment Confirmed', description: 'Payment received via credit card.', date: 'Apr 1, 2026' },
  { title: 'Shipped', description: 'Package left the warehouse.', date: 'Apr 3, 2026' },
  { title: 'Out for Delivery', description: 'Package is with the courier.', date: 'Apr 5, 2026' },
  { title: 'Delivered', description: 'Package delivered to front door.', date: 'Apr 5, 2026' },
];
```

**With Icons & Status** — Items with status colors and icons.

```html
<div class="demo-container">
  <pdx-timeline :items="statusEvents"></pdx-timeline>
</div>
```

```js
const statusEvents = [
  { title: 'Code Committed', description: 'feat: add timeline component', date: '10:23 AM', status: 'success', icon: 'check-circle' },
  { title: 'Build Passed', description: 'All 1934 tests green.', date: '10:25 AM', status: 'success', icon: 'check-circle' },
  { title: 'Code Review', description: 'Waiting for reviewer approval.', date: '10:30 AM', status: 'warning', icon: 'clock' },
  { title: 'Deploy to Staging', description: 'Deployed to staging environment.', date: '11:00 AM', status: 'info', icon: 'truck' },
  { title: 'Production Deploy Failed', description: 'Rollback initiated.', date: '11:15 AM', status: 'error', icon: 'x-circle' },
];
```

**Alternate Mode** — Odd items left, even items right. Good for project milestones.

```html
<div class="demo-container demo-container-wide">
  <pdx-timeline :items="statusEvents" mode="alternate"></pdx-timeline>
</div>
```

```js
const statusEvents = [
  { title: 'Code Committed', description: 'feat: add timeline component', date: '10:23 AM', status: 'success', icon: 'check-circle' },
  { title: 'Build Passed', description: 'All 1934 tests green.', date: '10:25 AM', status: 'success', icon: 'check-circle' },
  { title: 'Code Review', description: 'Waiting for reviewer approval.', date: '10:30 AM', status: 'warning', icon: 'clock' },
  { title: 'Deploy to Staging', description: 'Deployed to staging environment.', date: '11:00 AM', status: 'info', icon: 'truck' },
  { title: 'Production Deploy Failed', description: 'Rollback initiated.', date: '11:15 AM', status: 'error', icon: 'x-circle' },
];
```

**Horizontal** — Horizontal layout for step-like flows.

```html
<div class="demo-container demo-container-wide">
  <pdx-timeline :items="horizontalEvents" mode="horizontal"></pdx-timeline>
</div>
```

```js
const horizontalEvents = [
  { title: 'Draft', status: 'success', icon: 'pencil' },
  { title: 'Review', status: 'success', icon: 'eye' },
  { title: 'Approved', status: 'success', icon: 'check-circle' },
  { title: 'Published', status: 'info', icon: 'globe' },
];
```

**Clickable** — Click an event to see the detail.

```html
<div class="demo-container">
  <pdx-timeline :items="basicEvents" clickable @pdx-click="onTimelineClick"></pdx-timeline>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="timeline-log">{{ timelineLog }}</div>
```

```js
const basicEvents = [
  { title: 'Order Placed', description: 'Your order #12345 has been placed.', date: 'Apr 1, 2026' },
  { title: 'Payment Confirmed', description: 'Payment received via credit card.', date: 'Apr 1, 2026' },
  { title: 'Shipped', description: 'Package left the warehouse.', date: 'Apr 3, 2026' },
  { title: 'Out for Delivery', description: 'Package is with the courier.', date: 'Apr 5, 2026' },
  { title: 'Delivered', description: 'Package delivered to front door.', date: 'Apr 5, 2026' },
];

let timelineLog = $signal('Click an event...');

function onTimelineClick(evt) {
  timelineLog = 'Clicked: ' + evt.detail.item.title + ' (index: ' + evt.detail.index + ')';
}
```

**Pending** — Shows a pulsing dot at the end to indicate an ongoing process.

```html
<div class="demo-container">
  <pdx-timeline :items="pendingEvents" pending pending-label="Awaiting delivery..."></pdx-timeline>
</div>
```

```js
const pendingEvents = [
  { title: 'Order Placed', date: 'Apr 1, 2026', status: 'success', icon: 'check-circle' },
  { title: 'Payment Confirmed', date: 'Apr 1, 2026', status: 'success', icon: 'check-circle' },
  { title: 'Shipped', date: 'Apr 3, 2026', status: 'info', icon: 'truck' },
];
```

**Dashed Connector** — Connector style can be solid, dashed, or dotted.

```html
<div class="demo-container">
  <pdx-timeline :items="basicEvents" connector-style="dashed"></pdx-timeline>
</div>
```

```js
const basicEvents = [
  { title: 'Order Placed', description: 'Your order #12345 has been placed.', date: 'Apr 1, 2026' },
  { title: 'Payment Confirmed', description: 'Payment received via credit card.', date: 'Apr 1, 2026' },
  { title: 'Shipped', description: 'Package left the warehouse.', date: 'Apr 3, 2026' },
  { title: 'Out for Delivery', description: 'Package is with the courier.', date: 'Apr 5, 2026' },
  { title: 'Delivered', description: 'Package delivered to front door.', date: 'Apr 5, 2026' },
];
```

**Slot Template** — Use the `content` snippet, `content(item, index)`, with PDX components for rich timeline entries.

```html
<div class="demo-container">
  <pdx-timeline :items="slotTimelineItems" :dot-align="'center'">
    @snippet content(item, index) {
      <pdx-card variant="outline" compact>
        <div class="tl-slot-header">
          <strong>{{ item.title }}</strong>
          <pdx-chip size="sm" :class="item.status === 'success' ? 'pdx-success' : item.status === 'warning' ? 'pdx-warning' : 'pdx-info'">{{ item.status }}</pdx-chip>
        </div>
        <p class="tl-slot-desc">{{ item.description }}</p>
        <small class="pdx-ink-muted">{{ item.date }}</small>
      </pdx-card>
    }
  </pdx-timeline>
</div>
```

```js
const slotTimelineItems = [
  { title: 'Started', description: 'Project kicked off with initial planning.', date: 'Jan 2026', status: 'success' },
  { title: 'Design Phase', description: 'UI/UX wireframes and prototypes completed.', date: 'Feb 2026', status: 'success' },
  { title: 'Development', description: 'Core features implemented and reviewed.', date: 'Mar 2026', status: 'info' },
  { title: 'Testing', description: 'QA and integration tests in progress.', date: 'Apr 2026', status: 'warning' },
];
```

