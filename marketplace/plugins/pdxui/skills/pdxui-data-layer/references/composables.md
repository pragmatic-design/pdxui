<!-- Copied from packages/site/content/docs/composables.md by gen-topics.mjs: edit it there. -->

# Composables

A composable is a plain function that returns **signals**. It has no template, no tag and no
lifecycle of its own: you call it in setup, keep what it returns, and read it like any other signal.
That is the whole idea — the reactive parts of a feature, packaged without a component around them.

This page groups the functions by the problem they solve. When to write one of your own, and how, is on
[Component Design](https://pdxui.com/docs/component-design) (CD-L1). The [API reference](../../pdxui/references/api.md) lists every export with its exact signature; this
is the page that says *which one and when*.

## Shared services

Start with the control that owns the interaction. A file picker already knows how to
choose files and show progress. If a drop zone and a paste command must both send files
to the same endpoint, let the application own the transfer. Give each control the same
progress and cancel action. Pick **one** owner for the request. Setting an upload
`action` and also calling `uploadFile` on selection can send the same file twice.

Put shared state at the nearest common owner. A page can own a draft. Two independent
editors should each own their history. Provide a value to descendants when passing it
through intermediate components would add wiring. Keep caches and credentials scoped
to the request or session. When the owner goes away, release subscriptions and cancel
work it started.

| When you need to… | Start here | Try it |
| --- | --- | --- |
| Interrupt an animation when the next result arrives | Use template transitions for entry and exit. Use `animateSequence` from `@pdxui/core/motion` for several coordinated elements. | [Motion and transitions](https://pdxui.com/infra/motion) |
| Give descendants the same settings or resource | Use a prop for a direct child, `context`, `provide` and `inject` for a subtree. Dispose subscriptions with their owner. | [Context and lifecycle](https://pdxui.com/infra/context) |
| Let a button and a shortcut run the same operation | Declare one `@action`. Share its availability, use `createHistory` for undo and keep notification audio optional with `createAudioCue`. | [Commands, undo and audio](https://pdxui.com/infra/commands) |
| Save drafts without losing later edits | Use an explicit submit for final approval. Use `createDraftSaver` for background saves, `validateFormGroup` for related forms and `guardUnsavedWork` before leaving. | [Forms and drafts](https://pdxui.com/infra/forms) |
| Keep edits through a disconnect | Show connectivity with `useOnline`. Queue writes with `createOutbox` and reconcile server revisions with `createRevisionFeed`. | [Offline and live data](https://pdxui.com/infra/network) |
| Show one transfer in different parts of a page | Start with File Upload for a picker. Own `uploadFile` or `downloadFile` when progress and cancellation must outlive a control. | [File transfers](https://pdxui.com/infra/transfers) |
| Coordinate search results, URL and Back | Keep transient input local. Commit the query in the router and give data readers a shared cache. Use `resource` and `mutation` for pending and optimistic states. | [Shared state and search](https://pdxui.com/infra/search) |
| Change identity without retaining another account's data | Scope the auth store and cache together. Use `createPermissions` for visible actions and feature gates. Enforce access on the server. | [Sessions and access](https://pdxui.com/infra/access) |
| Preview a customer's locale in one panel | Use `createFormatter` for the preview and field-specific parsers for input. Keep the surrounding theme and locale independent. | [Themes and local formats](https://pdxui.com/infra/presentation) |
| Wait for a real task to finish before advancing | Use `createSpotlight` for one highlighted target, or `createTour` for steps, completion events and resuming a session. | [Guided tours](https://pdxui.com/infra/tour) |
| Allow a reader to cancel a streamed answer | Use `createAssistant` with an application transport. Keep the provider's credentials on the server. | [Streaming assistance](https://pdxui.com/infra/assistance) |
| React to the browser or a shared preference | Use `useClipboard`, `useStorage` and `useIdle` for browser state. Use `viewport` and responsive breakpoints for the window. | [Browser services](https://pdxui.com/infra/browser) |
| Open a custom surface above another surface | Start with Dialog or Drawer. Use `createPortal` and `overlayStack` when the application owns the surface. | [Overlays](https://pdxui.com/infra/overlay) |
| Keep a floating element next to a moving anchor | Use Popover for ordinary content, or `computeFloatingPosition` with `autoUpdate` for a custom panel. | [Positioning](https://pdxui.com/infra/positioning) |
| Manage keyboard focus in custom controls | Use `focusGroup` among peers, `focusTrap` for a modal surface and `focusRestore` on close. | [Focus management](https://pdxui.com/infra/focus) |
| Keep selection when records move | Use the grid's built-in selection or share `createSelection` between views using stable keys. | [Selection](https://pdxui.com/infra/selection) |
| Limit the DOM of a custom feed | Use a virtual grid for tabular data. For custom rows use `createVirtualizer` and measure variable heights. | [Virtualization](https://pdxui.com/infra/virtualizer) |
| Move objects on a custom surface | Start with Kanban, Diagram or Whiteboard. For a new gesture use `useDrag` and `useDropZone` and offer a keyboard action. | [Drag and drop](https://pdxui.com/infra/drag) |
| Adapt to a pane resizing inside a fixed window | Start with CSS container queries. Use `useContainerSize` when behavior or data depends on the available width. | [Container size](https://pdxui.com/infra/container) |

Open **Source** under a working example for its imports, cleanup and any additional
files. For a first integration, try starting a transfer and cancelling it from another
control. For motion, try changing the selected row while the detail panel is opening.

## The two shapes

Almost all of them take one of two forms, and telling them apart saves reading the signature:

```ts
const isDark = useMediaQuery('(prefers-color-scheme: dark)');   // a signal
const drag = useDrag(() => boxRef(), { axis: 'x' });            // an element + options → an object
```

The ones that watch an **element** take a **getter**, not the element: `() => boxRef()`. That is
deliberate. The getter is read inside an effect, so when your `:ref` signal fills at mount the
composable attaches itself — no `onMount` dance, and it re-attaches if the element is replaced.

> [`useScroll`](../../pdxui-routing/references/head-scroll.md) also accepts the element itself, and the window when you pass
> nothing. The getter is the form to reach for: it is the only one that attaches at mount.

Anything that installs listeners returns a `dispose()`. Inside a `.pdx` component you rarely call it:
the effects created during setup are disposed with the component. Call it when you create one outside
a component, or when you tear a feature down while the page stays.

## Guided tasks

A tour can wait for an actual save. [Try the newsletter tour](https://pdxui.com/infra/tour) and pause
during review. The event names below are your own. Only the events listed for the
current step can advance it.

```ts
import { createTour, useStorage } from '@pdxui/core';

const checkpoint = useStorage<string | null>('newsletter-tour-v1', null, 'session');
const guide = createTour({
  choose: { write: 'draft', review: 'check' },
  draft: { saved: 'check' },
  check: { edit: 'draft', approved: null },
}, 'choose', checkpoint);

guide.start();
guide.advance('write');
```

Read `guide.step()` in the view to select instructions, highlight a target or present
a custom command. Call `guide.advance('saved')` after a successful save. Keep focus
on the action the user needs next. For a virtualized target, scroll to the row and
wait for it to mount before focusing. Offer Escape and a way to leave the guide.

`pause()` retains the checkpoint. `start()` resumes at a known step. `reset()` and
a transition to `null` forget the checkpoint. Omit the storage argument for a local
tour. Create one instance per owner, and scope saved steps to an account and a version
of the tour. Keep the actual draft in the application. Finishing clears the
checkpoint. Calling `start()` again starts at the beginning. For a one-time
tour, save a completion flag separately and check it before calling `start()`.

### Highlight a live control

Use `createSpotlight` to point to a control the reader can actually use. It places
a non-modal outline around the original element. Keep your instructions and
actions in the template. The outline ignores pointer input and is hidden from
assistive technology. Provide a visible instruction, an accessible name and a way
to dismiss it. The service works independently of `createTour`.

```pdx
<template>
  <button type="button" @click="locate()">Find review</button>
  <button type="button" :ref="review" @click="finish()">Review order</button>
  <output aria-live="polite">{{ status }}</output>
</template>
<script>
import { createSpotlight } from '@pdxui/core';

let review = $signal(null);
let status = $signal('Ready');
const light = createSpotlight({
  focus: true,
  onDismiss: reason => { status = reason === 'escape' ? 'Cancelled' : 'Review unavailable'; },
});
function locate() {
  status = 'Review the order or press Escape';
  light.show(review);
}
function finish() {
  status = 'Order reviewed';
  light.hide();
}
</script>
```

By default the highlight leaves focus alone. With `focus: true`, use a focusable
target. The service returns focus to the opener when the guide closes if you
have not moved elsewhere. Escape dismisses the top guide. Calling `hide()` or
disposing the owner releases the overlay silently.

For a [virtual list](https://pdxui.com/infra/tour), call the virtualizer’s `scrollTo` first. Pass
a function that looks up the current element by **stable record ID** and the
container whose DOM changes should trigger another lookup. For example,
`light.show(() => pane.querySelector('[data-invoice="9000"]'), pane)`.
The initial wait lasts up to `waitMs` (1500 by default). A new `show` cancels it.
If the record disappears after mounting, the guide dismisses with `missing`.
`light.active()` includes the pending search. Keep the resolver free of side effects.

The outline follows scroll, resize and changes inside the watched subtree.
The visible area is clipped at scrollport edges. Use `padding` for space around
the control (4 CSS pixels by default). Set `--pdx-spotlight-color`,
`--pdx-spotlight-radius` and `--pdx-spotlight-shade` on the page root to customize
the portalled outline. Use a dialog when you need to block other interactions.

## Streamed answers

A summary and a conversation can use the same cancellation and retry behavior.
[Try the local support desk](https://pdxui.com/infra/assistance). Use a normal query when the result
arrives in one piece. For streamed text, pass an async generator to `createAssistant`.

```ts
import { createAssistant } from '@pdxui/core';

const summary = createAssistant(async function* (order, signal) {
  yield 'Order ' + order;
  if (!signal.aborted) yield ' · ready for collection';
});
await summary.send('104');
```

This provider is a local example. Replace it with your adapter, pass the abort signal
to the transport and keep provider credentials on the server. Render `text()` as text.
A new `send` stops the previous request and clears its reply. `stop()` keeps partial
text. Reads of `pending()` and `error()` let the UI expose Stop and Retry.
`retry()` starts the last prompt over. The app owns any transcript and limits on it.

An adapter can yield a validated `{ proposal: command }`. Whitelist command names and
check argument types and record identity before yielding. The last proposal appears
only after successful completion. Show the details and ask for a decision. Call
`dismiss()` to decline or `confirm(allowed, run)` to consume it once and check current
permissions. The application owns the command result, retry and server authorization.
The service never executes streamed text. Component disposal stops the stream. Outside
a managed scope call `dispose()` when the owner closes.

### Connect an HTTP endpoint

Use `assistantStream` when the server already streams the reply. It owns the
UTF-8 decoder, framing, byte limit and reader cleanup. The same provider can
power a one-line summary and a conversation. Each call to `createAssistant`
owns independent state.

```ts
import { assistantStream, createAssistant } from '@pdxui/core';

const reply = createAssistant(assistantStream('/api/brief'));
await reply.send('Summarize order 104');
```

The URL form sends a JSON POST with `{ prompt }` when you call `send`.
Return UTF-8 `text/plain` for text ending at EOF or `text/event-stream`
for server-sent events. An unexpected response type, HTTP failure, invalid
UTF-8 or an oversized reply sets `error()`. The default limit is 1 MiB per
response including framing. Set `maxBytes` to change it.

For an existing client with credentials and middleware, supply a function.
A bare stream has no response headers, so select `format: 'sse'` explicitly
for events. Forward the signal to the request.

```ts
import { assistantStream, createAssistant, createHttpClient } from '@pdxui/core';

const http = createHttpClient({ retry: false });
const ticket = 42;
const provider = assistantStream((prompt, signal) =>
    http.post<ReadableStream<Uint8Array>>('/api/desk', { ticket, prompt },
        { responseType: 'stream', signal }), {
    format: 'sse',
    parseProposal(value) {
        if (!value || typeof value !== 'object' || !('ticket' in value) || !('team' in value)) return null;
        return value.ticket === ticket && value.team === 'Delivery' ? { ticket, team: 'Delivery' } : null;
    },
});
const desk = createAssistant(provider);
await desk.send('Which team should handle this ticket?');
```

The endpoint can send the following events, with a blank line after every
record including the last one.

```text
data: Ask the Delivery team.

event: proposal
data: {"ticket":42,"team":"Delivery"}

data: [DONE]

```

- A `message` or `text` event appends its data. Use `readText(data)` to extract
  a string from your server's JSON envelope. Return null for metadata.
  Events in one network chunk share a text update.
- A `proposal` event carries JSON. Return a checked command from
  `parseProposal`. Missing validation, a null result or an exception
  fails the reply. Treat all input as untrusted.
- A message containing exactly `[DONE]` ends the stream. An `error` event or
  premature EOF discards pending proposals. Other named events are ignored.
  Retry starts a fresh request. The adapter does not reconnect automatically.
- The permission callback passed to `confirm` must return the boolean `true`
  synchronously. Check authorization again on the server when applying a change.
  Never send a provider secret to the browser. Text and proposals are separate.

[Try the handoff](https://pdxui.com/infra/assistance) with an interrupted event stream, an
unrelated ticket and a complete response. Call `stop()` to end the wait
immediately. A custom provider must honour the signal to stop its own work.

### Add a conversation

Use [Chat](https://pdxui.com/components/pdx-chat) when people need to read earlier messages, keep a draft and follow a reply. A summary panel can keep using `createAssistant` alone. Chat imports the streaming logic only when you create a session.

```pdx
<template>
  <pdx-chat label="Order support" :session="chat" :suggestions="questions"></pdx-chat>
</template>

<script>
import { assistantStream } from '@pdxui/core';
import { createChat } from '@pdxui/ui/chat/session';

const questions = ['Where is order 104?'];
const chat = createChat(assistantStream('/api/brief'));
</script>
```

The example posts a prompt to your own endpoint. A text response or the event stream above works. While a response is arriving, the composer accepts the next draft. Stop preserves the partial reply. Retry replaces it without sending a second copy of the user's message to the history. Use one session per conversation. Multiple views can share it. The last view to detach stops a pending request.

For person-to-person messaging, start with `::messages` and omit the session. Listen to the cancelable `pdx-send` event before a local message is appended. Call `preventDefault()` to keep the draft. A `source` takes precedence over the local array. The component displays its loaded records and sends the user's text to your handler in `event.detail.text`. Write through your application's transport. If you also use a session, keep the live turns out of that history until the session is cleared.

Keep IDs stable across pages. When a reader scrolls back, new messages leave the visible paragraph in place. The **Latest messages** button resumes following. A custom `bubble(entry)` snippet receives the current text. Render it as text. Use `proposal(value)` for a separate, explicit decision. Validate the offer before rendering it and recheck permissions before writing.

## Dictate into a field

Use [Speech Button](https://pdxui.com/components/pdx-speech-button) to give an existing field a voice alternative. The button manages tentative results, cancellation and selection. Users can always type. Explain where audio may go before they start. Browser recognition can use a remote service and may be unavailable.

```pdx
<template>
  <p>Dictating may send audio to your browser’s speech service. You can also type.</p>
  <pdx-textarea id="handover" aria-label="Shift notes" :maxlength="140"></pdx-textarea>
  <pdx-speech-button for="handover" language="en-GB" continuous></pdx-speech-button>
</template>
```

Choose **Dictate** to start. **Finish** waits for confirmed words. **Escape** or **Cancel dictation** discards the recording. With `for`, the result replaces the selected text or goes at the caret. If the selection, field or value changed, or the result exceeds the character limit, the original stays intact. A successful insertion dispatches input and change. For Chat use the id of `pdx-chat` and place the button in its `actions` snippet. The user still chooses when to send.

For a separate review step omit `for` and read `event.detail.text` on `pdx-transcript`. Cancelling that event also prevents automatic insertion when a target is set. Handle `pdx-speech-error` for recognition errors such as `not-allowed` and `unsupported`. Keep the text field available on failure. Use a unique id per field when repeating a template.

For custom controls call [createDictation](https://pdxui.com/docs/api-browser#createdictation) directly from a gesture. A provider receives one request per start. Call `result(confirmed, tentative)` with the full text so far, then `end()` or `fail(code)`. Return a function that finishes listening, and release resources when the request signal aborts. PDX does not start a fallback recording or upload audio on its own.

## Coordinate a detail panel

When a panel opens, the surface can appear first and its content can follow.
[Try switching between deliveries](https://pdxui.com/infra/motion) before the animation finishes.
Use `animateContent` for one effect or `animateSequence` for a group of elements
with a shared playback position. Times are milliseconds.

```ts
import { animateSequence } from '@pdxui/core/motion';

function reveal(panel: HTMLElement, heading: HTMLElement) {
  const frames = [{ opacity: 0 }, { opacity: 1 }];
  return animateSequence([
    { target: panel, frames, duration: 300 },
    { target: heading, frames, duration: 240, delay: -100 },
  ]);
}
```

The title starts at 200 ms. Set `at: 0` for a parallel start, or use the same
`at` value to synchronize several clips. A signed delay offsets that starting
point. A clip must start at or after zero and have a finite nonnegative duration.
The sequence duration is the latest end time.

Keep the selected item in your own state. Reverse the current group with
`reverse()` when the same panel closes. For a fresh exit pass `{ reverse: true }`
as the second argument. On replacement or unmount call `cancel()`. Apply a
completion only if the handle still belongs to the selected item. The promise
`finished` reports `finished`, `cancelled` or `reduced`. All three release the
animations. Use `pause()`, `seek(milliseconds)` and `play()` to inspect the group.

The function returns `null` if reduced motion is already enabled, the browser
lacks animation support or there is no duration to play. Make the final content
and focus correct in that path too. Keep the affected elements mounted through
the exit. The group has no global timer or frame loop.

## Compare two animations

Use the [Motion playground](https://pdxui.com/infra/motion) to compare a linear reference
with a custom route. Set the midpoint to 30%, the end to 80% and the curve
to linear. Pause halfway through a single forward pass. The first label
has covered 30% of its lane and the second label trails by the stagger.
Choose **Use B as reference** to keep those settings while you edit B again.
**Download B as .pdx** includes the markup, imports, frames and cleanup.

A clip's `duration` covers one pass. Its `iterations` must be finite and
nonnegative, with a default of one. A fractional value ends partway through
the final pass. Use `direction` to run a clip forward (`normal`), backward
(`reverse`), or in alternating directions (`alternate` or
`alternate-reverse`). Calling `reverse()` changes the direction of the whole
group from its current position.

For a timeline, read `currentTime` in milliseconds while the group plays.
It returns `null` after release. Pause before calling `seek(ms)` to inspect
a frame. The playground samples time while playing to draw the scrubber.
The exported component uses native playback without that frame loop.

## Reorder a queue

When a request changes priority, people need to track the same card and keep
typing or using its buttons. Keep the order in a signal and track each item by
its stable ID. Try [moving and removing requests](https://pdxui.com/infra/motion).

- Use CSS for a change inside one card, such as expanding its details.
- Use `@move(260)` on a keyed list for reordering. PDX reads positions before
  and after the DOM change and translates the cards that changed position.
- Add `@transition('request') @stagger(60)` before `@move` to delay each
  arrival by another 60 ms. Style `.pdx-request.pdx-enter-from` and
  `.pdx-request.pdx-exit-active` in the same component. Keep the final state
  usable with motion disabled.

Use `createHistory` to record the data change. Undo can restore a request
before its old card has faded out. The exiting card becomes inert on removal,
so only the live copy accepts input. Move focus to an available action such as
Undo when the focused item is removed.

For a [virtual feed](https://pdxui.com/infra/virtualizer), scrolling also recycles rows.
Keep animations inside the row. The compiler reports `PDX_VIRTUAL_TRANSITION`
if a virtual loop asks to animate list arrivals, exits or moves.

## Show save progress

A slow write can outlast the animation. In [Save a draft](https://pdxui.com/infra/motion),
one [action](data.md) drives the button, live text and SVG. Bind
`<pdx-button :action="save">Save</pdx-button>` and read `save.pending()`
to disable editing. Use `save.state()` to choose between pending, error and
success. Compare the saved value with the current draft so a new edit clears
the confirmation.

Let CSS rotate the SVG only while pending and only when
`prefers-reduced-motion: no-preference` matches. The status text and Retry
stay available if animations are disabled. The browser draws each frame
without writing to an application signal.

The example uses a local timer. In an app, forward the action's
`signal` to the request. Call `save.cancel()` to abort it and `save.reset()`
to clear a previous result. Keep the draft and show a distinct cancellation
message. A late success from the cancelled action cannot replace it.
A server may already have applied a write before the abort arrived.

## Release a card and follow an article

[Release a delivery card](https://pdxui.com/infra/motion) gives the user a choice between
a horizontal gesture and an ordinary button. Use `onSwipe` when you need
the offset during the gesture and a decision on release. Keep
`touch-action: pan-y` on the handle so a vertical pull can scroll the page.
On cancellation, clear the temporary transform and keep the last committed
state. Use `fromResize` for the actual track width and `responsive` for the
card size. A small screen and a narrow container are separate constraints.

The demo projects the most recent pointer speed over 100 ms and clamps the
card to the track. Turn off momentum to decide by distance alone. A short
set of damped keyframes settles the card after release. With reduced motion,
the same action reveals the code without an animated return.

[Reading progress](https://pdxui.com/infra/motion) uses two different signals. Divide
`useScroll(() => box).y()` by the scrollable range to show distance through
the article. Create the tracker once and read its signal as the user scrolls.
Observe both article and container with `fromResize` so wrapping text changes
the range. Use `useScrollAnimation(() => note)` for a separate event when the
support note comes into view. Dispose the trackers when the view goes away.

### Add depth to an illustration

Try the cover and walking guide in the [Motion playground](https://pdxui.com/infra/motion).
Keep headings and controls in their ordinary positions. Attach `parallax`
to a decorative child. Vertical scrolling moves that child as its parent
passes through the nearest scroll container. This also works inside a panel.

```pdx
<template>
  <div class="cover">
    <div class="glow" aria-hidden="true" attach:parallax="64"></div>
    <h2>First light</h2>
  </div>
</template>

<script>
import { parallax } from '@pdxui/core/motion';
</script>

<style scoped>
  .cover { display: grid; place-items: center; position: relative; overflow: clip; min-height: 16rem; }
  .glow { position: absolute; inset: -32px 0; background: radial-gradient(circle at 60% 48%, #ffc172 12%, #514478 43%); }
  h2 { position: relative; padding: 1rem; color: var(--pdx-color-text); background: var(--pdx-color-bg); }
</style>
```

A distance of 64 moves the layer from −32 to +32 CSS pixels. Extend the image
by 32 pixels at both ends so the edges stay covered. Use a negative distance
to reverse direction. Zero, `false` or `null` disables the attachment.
For a second layer try
`attach:parallax="{ distance: -80, axis: 'x', start: 0.2, end: 0.8 }"`.
This moves horizontally over the middle 60% of the same vertical passage.
The position holds at either end. Keep the range within 0 to 1 with
`start < end`. Give the frame a size independent of its decorative layers.

The parent supplies one timeline for its children. Browsers without
`ViewTimeline` can use shared scroll and resize observation. The scene
stays static without JavaScript, with reduced motion, or without the required
animation and observation APIs. The effect uses CSS `translate`. Put
independent translation effects on a different child.

For DOM that you own, call `const dispose = applyParallax(image, 64)` from
`@pdxui/core/motion` after insertion. Call `dispose()` on removal. The
template attachment handles changes and removal automatically.

## Browser and environment

```pdx
<script>
import { useMediaQuery, useOnline, useStorage, useClipboard } from '@pdxui/core';

const isWide = useMediaQuery('(min-width: 1200px)');
const online = useOnline();
let theme = useStorage('app.theme', 'light');       // a WRITABLE signal
const clip = useClipboard();
</script>
```

| | |
| --- | --- |
| `useMediaQuery(query)` | a `boolean` signal following `matchMedia`. For breakpoints prefer [`responsive()`](https://pdxui.com/docs/device) — this is for the queries a breakpoint scale does not have: `(prefers-color-scheme: dark)`, `(prefers-reduced-motion)`, `(pointer: coarse)` |
| `useOnline()` | a `boolean` signal on `navigator.onLine`, shared across the page |
| `useStorage(key, default, 'local' \| 'session')` | a writable signal persisted to local or session storage. Local storage also follows writes from other tabs |
| `writeClipboard(text, html?)` | a single write that rejects on failure. Supply trusted HTML for rich paste and plain text for other destinations |
| `useClipboard(options?)` | `copy(text)`, `paste()`, `cut(text, onClear)`, plus `copiedText` and `isPending` signals — the state a "Copied!" affordance needs |
| `useSafeArea()` | `insets` and `hasInsets` for the notch and the home indicator, re-read on rotation |
| `useContainerSize(() => el, breakpoints?)` | `width`, `height` and `isCompact`/`isMedium`/`isWide` for **the element**, not the viewport — the primitive behind container queries |
| `useIdle({ after, warnBefore })` | `isIdle` and `msRemaining` signals, `reset()`, and `onIdle`/`onWarn` — how long since the USER was here, which is not when the token expires |

Call `useStorage` during component setup to release its cross-tab listener when the component
unmounts. For a setting shared across the app, create one signal at app scope. If the browser
denies access to storage or the quota runs out, the signal still works in memory.
Removing the key or clearing local storage in another tab restores the default in
this tab without writing the deleted key back. Keep the user preference in one
signal per key in a tab.

### Let a card follow its panel

Use a CSS container query to stack a row or change its spacing. That costs no
JavaScript. Use `useContainerSize` when the **behavior** changes too. In a narrow
panel the user can request details. In a wide panel the details are always present.
Resize the panel without resizing the browser in [the invoice demo](https://pdxui.com/infra/container).

```pdx
<template>
  <button type="button" @click="visible = !visible">{{ visible ? 'Hide' : 'Show' }} invoice</button>
  @if (visible) {
    <article :ref="panel">
      <strong>Invoice 402</strong>
      @if (size.isCompact()) {
        <button type="button" :aria-expanded="details" @click="details = !details">Breakdown</button>
      }
      @if (details || !size.isCompact()) {
        <p>Design €1,000 · VAT €250</p>
      }
    </article>
  }
</template>

<script>
import { useContainerSize } from '@pdxui/core';

let visible = $signal(false);
let details = $signal(false);
let panel = $signal<HTMLElement | null>(null);
const size = useContainerSize(() => visible ? panel : null, { compact: 400 });
</script>
```

Pass a reactive getter during setup. It can start at `null`, follow a replacement
element and return to `null` to stop measuring. Keep the getter reactive instead of
capturing a single DOM element at mount. The component releases the observer when
it leaves. Outside a component, call `size.dispose()` when finished.

Read `size.width()` and `size.height()` in rounded CSS pixels. Before attachment
both are zero. Observe an unpadded wrapper and put decoration on its children
so the initial bounding box and the observed content box agree. By default
`isCompact()` means below 480 px and `isWide()` means above 768 px. For just
two modes, `useAdaptive({ container: () => panel, breakpoint: 400 })` exposes
`isMobile()` and `isDesktop()` based on the panel width.

### Save a document without losing another tab's edits

Use `createLocalRecord` from `@pdxui/core` for small, non-sensitive JSON documents with an
explicit Save button. For a live preference that follows every change, use `useStorage`.
Give each document its own versioned key. Every writer must cooperate through the same
API and browser origin. A remote application still needs its own server version check.

```ts
import { createLocalRecord } from '@pdxui/core';

type Note = { title: string };
const note = createLocalRecord('notes:example:v1', (value): value is Note =>
    typeof value === 'object' && value !== null &&
    'title' in value && typeof value.title === 'string');

const loaded = note.load();
if (loaded.ok) {
    const draft = loaded.value ?? { title: '' };
    // Later, on Save, after editing the draft
    const result = await note.save(draft);
    if (!result.ok && result.reason === 'conflict') {
        // Keep the draft and offer to load the latest version for comparison.
    }
}
```

Load once when the editor opens in the browser. A missing key yields a successful
read with a null value. Only a successful load or write establishes the version for
the next operation. Both `save(document)` and `remove()` compare it under a Web Lock.
After a conflict, keep the draft. Calling `load()` again accepts the latest version
as the new baseline, so let the user review it before saving again.

The browser needs local storage and a secure context with Web Locks and
`crypto.randomUUID()` to save. Handle `unavailable` for server rendering, blocked
storage or quota failures and `invalid` for a missing baseline, unreadable record
or invalid JSON shape. The handle owns no background listener.

Use `useOnline()` as a browser hint. A server may be unavailable on a connected
network. Keep the last request error visible and let the user retry. For clipboard
commands, run from a user gesture and handle `onError`. Cut clears its source only
after the write succeeds. Reading requires its own permission.

Use `useAdaptive()` for a mobile or desktop mode based on the viewport. It shares the resize
listener with `viewport.width` and `viewport.height`. For a panel inside a larger window, pass
`{ container: () => panel }` during setup. The component releases the observer when it unmounts.

The [support handoff](https://pdxui.com/infra/browser) shares one preference via local storage.
It keeps the ticket in memory and pauses each preview independently with
`crossTab: false`. Copying stays available offline. If the clipboard denies a
write, leave the original text selectable and let the user retry.

### Inactivity: `useIdle`

By default tabs share activity. A delayed storage event uses the time of the
original gesture. Removing the key or receiving an older timestamp leaves
the countdown unchanged. Dispose the timer when its owner unmounts.

`createAuthStore` knows when the **token** expires. `useIdle` knows when the **user** stopped being
there, and they are different questions — a token that lives eight hours does not protect a screen
left open on a shared desk. Any application handling personal, financial or clinical data is asked
for an inactivity timeout in its first review.

```pdx
<script>
import { useIdle, createAuthStore, onDestroy } from '@pdxui/core';

const auth = createAuthStore();
let showStayLoggedIn = $signal(false);
const idle = useIdle({
  after: 15 * 60_000,
  warnBefore: 60_000,
  onWarn: () => (showStayLoggedIn = true),
  onIdle: () => auth.clear(),
});
onDestroy(idle.dispose);
</script>

<template>
  <pdx-dialog ::open="showStayLoggedIn">
    Still there? Logging out in {{ Math.ceil(idle.msRemaining() / 1000) }}s.
    <pdx-button @click="idle.reset(); showStayLoggedIn = false">Stay</pdx-button>
  </pdx-dialog>
</template>
```

Four things it does that a `setTimeout` does not:

- **pointer, key, scroll, touch and wheel** count as activity, listened passively on the document
  and **throttled** — a reset per `pointermove` is a signal write, and a signal write is a render;
- **the wall clock, not the timer.** A background tab's timers are throttled to once a minute or
  stopped altogether, so a `setTimeout` comes back from an hour asleep still logged in. Every read
  compares `Date.now()` with the last activity, and `visibilitychange` forces that comparison the
  moment the tab returns;
- **`warnBefore`**, because a session that dies without warning takes the form the user was filling
  in with it. `msRemaining` is a signal so the dialog can count down;
- **other tabs**: work in a second tab of the same app is work. Each tab writes its activity to
  `localStorage` and the others hear it — the cheap answer, and the only one needing no service
  worker. `crossTab: false` turns it off.

It does not know what logging out means: `onIdle` is where the application decides. `dispose()`
removes every listener.

## Data

`useQuery` is a wrapper over [`resource()`](data.md) — the same cache, the same `key`, the same
`tags` — that adds what a screen left open needs: refetch on focus, on reconnect, on an interval, and
`mutate()` for an optimistic write.

```pdx
<script>
import { useQuery } from '@pdxui/core';

let page = $signal(1);

const users = useQuery(
  ({ signal }) => fetch(`/api/users?page=${page}`, { signal }).then(r => r.json()),
  { key: () => `users:${page}`, staleTime: 60_000, tags: ['users'] },
);
</script>
```

The query function is the **first argument**; the options object does not carry it. Then
`users.data()`, `users.state()`, `users.pending()`, `users.stale()`, `users.error()` — the async
vocabulary every source shares ([data](data.md)) — and `users.refetch()`.

It receives the request's **`signal`**: hand it to the transport, and a request that a newer one
supersedes (`page` changed again), or one in flight when the component goes, stops on the network
instead of running to the end for an answer nobody reads. A query function that takes no parameter
still works; its superseded requests are ignored, not stopped.

**`useQuery` or `@fetch`?** They are not rivals, and neither is going away:

- **`@fetch users: 'GET /api/users';`** — the declarative form, over the framework's HTTP client, with
  the middleware, the retry policy and the typing that come with it. This is the default for a request
  to your own API. See [Data](data.md).
- **`useQuery(fn, opts)`** — when the fetcher is *your* promise: a third-party SDK, a GraphQL client,
  an IndexedDB read, anything that is not an HTTP call through `configureClient`. Or when you want the
  refetch triggers, which the rune does not expose.

Both end up in `resource()`, so a `key` set by one is a cache entry the other can invalidate by tag.

## The document head

`@title` and `@meta` ([Head & Scroll](../../pdxui-routing/references/head-scroll.md)) are the declarative form, and they are what
you want in a page component. The composables are for the cases a declaration cannot reach — a title
computed by a helper, or head tags set from a library:

```ts
import { useHead, useTitle } from '@pdxui/core';

useTitle(() => `${unread()} unread — Inbox`);     // reactive, re-runs with the signal
const remove = useHead({                          // returns a dispose that removes the tags
  meta: [{ name: 'robots', content: 'noindex' }],
  link: [{ rel: 'canonical', href: '/inbox' }],
});
```

`useTitle` takes a **function** and keeps the title in sync; `useHead` takes a static config once and
hands back the way to undo it.

## Pointer, drag and drop

### Which one, first

There is more than one way to drag something in PDX, and picking wrong costs you a rewrite rather
than a tweak. Start here.

| You want | Use | |
| --- | --- | --- |
| a list the user reorders | **`<pdx-sortable-list>`** | a component: handle, keyboard, announcements, all of it. Emits `pdx-reorder` with `{ from, to, id }` |
| a gesture no component covers — a board, a canvas, dragging between two regions | **`useDrag` + `useDropZone`** | the primitives below. You draw everything |
| things placed freely on a surface — tiles, fields on a page, shapes — moved, resized, rotated | **`createTransformable`** | selection, handles, keyboard, snapping and undo; you render each rect. [Below](#moving-and-resizing-on-a-surface) |
| SVG nodes connected by arrows | **`drawSvg` + `attachDrawingDrag`** | [Keep links attached while dragging](#live-connections-in-an-svg-drawing) |
| a grid's rows reordered | `<pdx-data-grid row-reorder>` | the grid's own, built on the browser's HTML5 drag API. Emits `pdx-row-reorder` |

The drawing tools use pointer events. Grid row reordering uses the browser's HTML5 drag-and-drop API.

**They do not meet.** A row dragged out of a data grid never reaches a `useDropZone`, because a drop
zone is hit-tested from `useDrag`'s own `pointermove` and listens for no `drag` event at all. If you
need a grid row to land on a sidebar, that is a feature to build, not a wiring problem to solve.

And the part that surprises people: **`draggable="true"` takes the pointer stream away from you.**
Press and move on such an element and the browser promotes the gesture to a native drag — `dragstart`
fires, `pointermove` stops being yours. So the choice is not about how the user moves their hand; it
is made by the element, and the two cannot share one.

What each gives you, when it is a real choice:

- **the HTML5 API** survives a drag that leaves the window, and it is the only one that talks to
  other applications and to file drops;
- **pointer events** work on touch without the HTML5 API's mobile problems, and hand you the
  *intermediate* state — `overIndex` and `edge` while the drag is moving, not only at the drop.

### The composables

Four composables that compose into a drag-and-drop feature, each usable alone:

```pdx
<template>
  <ul :ref="list">
    @for (items as item; track item.id) { <li>{{ item.label }}</li> }
  </ul>
</template>

<script>
import { useSortable } from '@pdxui/core';

let items = $signal([{ id: 1, label: 'One' }, { id: 2, label: 'Two' }]);
let list = $signal(null);

useSortable(() => list, {
  items: () => items,
  onReorder: (from, to) => {
    const next = items.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    items = next;
  },
});
</script>
```

| | |
| --- | --- |
| `useDrag(() => el, options?)` | makes one element draggable: `isDragging`, `position`, `delta`, `velocity`, with `axis`, a long-press delay and an optional ghost |
| `useDropZone(() => el, options?)` | the receiving half: `isOver` and `edge` (which side the pointer is on, for insert-before/after) |
| `useSortable(() => el, { items, onReorder })` | a reorderable list built from the two. It **does not mutate your array** — `onReorder(from, to)` hands you the indices and you write the new value, so the list stays the single source of truth. `group` makes two lists one destination: see below |
| `usePullToRefresh(() => el, { onRefresh })` | the mobile gesture, with threshold, resistance and max pull. `onRefresh` must return a promise — the indicator follows it |
| `useBottomSheet(() => el, options?)` | the iOS-style sheet: snap detents, backdrop, drag to dismiss |

#### What the destination shows

A drag that shows you the thing under your pointer and nothing at the far end is a leap of faith.
`useDropZone` marks the zone itself, and the design system paints it — so the feedback follows the
theme instead of being re-invented per application:

| the zone writes | when |
| --- | --- |
| `data-pdx-drop="over"` | a droppable item is over it and it will land here |
| `data-pdx-drop="rejected"` | it is over it and `accept()` said no |
| `data-pdx-drop-edge="top\|bottom\|left\|right"` | where it would insert — only if the zone asked |

```ts
useDropZone(() => columnRef(), {
  accept: (data) => data?.kind === 'card',
  feedback: {
    highlight: true,   // default — the area marks itself
    line: false,       // default — see below
    reject: true,      // default — a zone that refuses says so
  },
  onDrop: …,
});

useDropZone(() => el, { feedback: false });   // paint nothing; I will do it myself
```

**The line is off by default and that is not timidity.** It is the one normative rule anybody in
this space has written down, and it is Atlassian's: a line communicates *relative placement* —
before or after something — and must not be shown where no relative placement exists. An ordered
list wants the line; a kanban column where the order does not matter wants the highlight. They
answer different questions, so the caller says which question it is.

**The refusal is on by default, and that is a departure.** The usual treatment is to say nothing:
Atlassian's guidance is "only colour when a drop is possible", and react-beautiful-dnd never even
*tells* a disabled droppable that something is over it (its issue #1712). Leaving the user to infer
a rule from the absence of a colour is worse than saying no, so `isRejected()` is a state of its
own — `isOver()` stays false, because it is not a target — and the zone marks itself.

⚠️ The mark is an **outline and an inset shadow, never a background**, and that was measured: the
showcase's own kanban column sets `background` in its `<style scoped>`, which is *unlayered* and
therefore beats every layer the design system paints in. A highlight painted with `background` is
one any application silently cancels.

**The gap belongs to the list, not the zone.** A drop zone hit-tests one rectangle — its own — so
it knows it is being dragged over and not *between which two children*. Opening the space is
[`useSortable`](#reordering-and-the-space-that-opens)'s job, below.

#### Reordering, and the space that opens

`useSortable` opens the space where the item will land: the rows after the insertion point shift
by the dragged row's own size, so a gap of exactly that size appears. On by default.

```ts
useSortable(() => listRef(), {
  items: () => rows,
  onReorder,
  feedback: {
    gap: true,        // the default — the space opens, the row stays put at 0.3
    highlight: false, // the default WITHOUT a group; with one it is on
  },
});

useSortable(() => listRef(), { …, feedback: { gap: 'preview' } });  // the row moves INTO the space
useSortable(() => listRef(), { …, feedback: false });                  // no gap or highlight
```

For rows with many controls, pass `ghost(row)` to `useSortable` to create a compact
pointer preview. Return `{ element, move }` with a detached, non-interactive element.
Use `position: fixed` and update its transform in `move(dx, dy)` using the pixel offsets
from the start of the drag. The preview mounts once under `document.body` and disappears on drop or cancellation. Kanban
uses this for a short summary of a column. Omit `ghost` to copy the row and its styles.

`gap: 'preview'` is the strongest of the destination feedbacks: the list reads as the arrangement
the drop will produce, before the release. It makes an insertion line unnecessary — the item is
already where the line would have pointed — so do not ask for both.

`highlight` writes the **same attribute and reads the same stylesheet** as `useDropZone`, on
purpose: a list that receives a drop should not look different from every other drop target
because it happens to sort. It is here because `useSortable` runs its own pointer gesture rather
than going through `useDrag`, so no zone ever sees the drag — swapping `useDrag` + `useDropZone`
for this composable would otherwise lose the highlight silently.

It follows the same rule as the insertion line: **on with a `group`, off without one.** A
highlight answers "which list will take this", and a lone list is not being asked.

**Two lists, one destination.** Give two sortables the same `group` and an item dragged out of one
and into the other opens the space **there**, not where it came from:

```ts
const column = (key) => useSortable(() => refs[key], {
  items: () => model[key],
  group: 'cards',
  onReorder: (from, to) => …,              // moved within this list
  onRemove:  (item, from) => …,            // it left this list
  onReceive: (item, from, to) => …,        // it arrived in this one, at `to`
});
```

`onReceive` fires on the destination **before** `onRemove` on the source, and that order is not
incidental: the other way round asks the receiver to insert an item the caller has already
deleted. Releasing over neither list calls neither.

A group also changes **when the drag begins**. Without one the threshold is measured on the drag
axis, so a vertical list ignores horizontal movement and leaves a horizontal scroll alone. With
one it is measured on the distance, because two columns of a board sit side by side: dragging the
first card of one onto the first card of the next is ~400px of x and almost no y, and on the axis
alone that gesture never starts.

If the container holds anything besides its rows — a heading, a counter — give it `itemSelector`.
The receiving list reads it too, so the space opens between its rows instead of pushing its title
down.

⚠️ What a group does **not** change is what happens inside one list: a pointer released past the
last row still reorders to the end, because the insertion index clamps on one axis. That predates
groups and is asserted rather than intended, so changing it would be a decision.

For a timeline with unequal clip widths, set `axis: 'horizontal'` and
`dropTarget: 'item'`. Entering the neighbouring clip moves the preview
to its position. The default `'gap'` waits for the pointer to cross its midpoint.
This option affects pointer reordering within one list. Between lists the
pointer still chooses an insertion gap.

#### Reordering with the keyboard

A list a mouse can reorder that a keyboard cannot is half a list, so `useSortable` has its own
keyboard path: **Space or Enter** lifts the row the focus is in, the **arrow keys** carry it,
**Space or Enter** drops it and **Escape** puts it back. What is announced is the **position** —
"Position 3 of 5" — because an index is not something a person can act on.

```ts
useSortable(() => listRef(), {
  items: () => rows,
  onReorder,
  a11y: {
    label: (index) => rows[index].title,   // default: the row's own text
    messages: { lifted: '{label} sollevata. Posizione {position} di {total}.' },
    preview: 'reorder',                    // default 'transform'
    liftedClass: 'is-lifted',
  },
  disabled: () => readOnly(),
});
```

Two of those decide what the lift LOOKS like, and the choice is real:

- **`preview: 'transform'`** (the default) shifts the rows the lifted one passes with CSS and
  leaves the DOM alone — the same thing the pointer drag does, and the one that animates;
- **`preview: 'reorder'`** moves the node, so the list reads in its new order at every step. For a
  row that carries focus or state, and for anything that reads the list rather than looking at it:
  a row displaced by a transform is still, structurally, where it was, and that is the order a
  screen reader walks. `<pdx-sortable-list>` uses this one. **A drop puts the row back** where it
  was lifted from, keeping its focus, and then calls `onReorder`: the list matches `items` until
  you write the move, so a move you refuse leaves nothing out of place, and a keyed `@for` over the
  rows moves the row when you do write it.

`liftedClass` is carried by the lifted row for as long as it is lifted, and follows it.

`disabled` is a **getter**, because it is usually a prop: it is asked on every gesture, pointer and
keyboard alike, so a list that becomes read-only stops reordering rather than reordering into a
refusal at the end.

⚠️ While a row is lifted, the arrows are taken with `stopImmediatePropagation` — they belong to the
row, not to the cursor. A roving tabindex on the same container keeps working the rest of the
time, as long as it is registered **after** the sortable: same element, and immediate propagation
only reaches the listeners added after it.

#### A drag done with the keyboard

`useDrag` is operable without a pointer, and says so: **Space** lifts, the **arrow keys** move by
10px, **Space or Enter** drops and **Escape** cancels. What matters is that somebody who cannot see
the element knows that, and hears what is happening, so `useDrag` also:

- sets `aria-roledescription="draggable"`, which is what a screen reader reads in place of a
  nameless `<div>`;
- points `aria-describedby` at one off-screen element holding those instructions — appended to any
  description you already set, not in place of it;
- **announces** each step through the live region: the lift, the drop target as it **changes**, the
  drop and the cancel. Not every arrow press: a step is 10px, and "moved right" forty times is
  noise.

There is deliberately **no `aria-grabbed`**. WAI-ARIA 1.1 deprecated it; the native
accessibility-API drag and drop that was supposed to replace it never arrived, and the guidance
settled on exposing the operation through what assistive technology still reads. An attribute
nothing is expected to act on is not an accessible drag, it is the appearance of one.

The words are yours to change, because `@pdxui/core` has no dictionary to look them up in:

```ts
useDrag(() => cardRef(), {
  a11y: {
    label: () => card.reference,                  // default: its aria-label, then its text
    roleDescription: 'trascinabile',
    instructions: 'Premi Spazio per sollevare…',
    messages: { lifted: '{label} sollevata.', droppedOn: '{label} spostata su {zone}.' },
  },
});

useDrag(() => handleRef(), { a11y: false });      // a component that speaks for itself
```

`a11y: false` is for exactly that case — a component that speaks for itself, like the showcase's
board, which announces a card's column and cannot get that from a free-positioning drag.

⚠️ The drop target named in those announcements is found by **hit-testing the draggable's bounding
rect**, and `useDrag` does not move anything — it reports the gesture. If you do not paint
`position()` onto the element, its rect never moves, so a keyboard drag never reaches a zone and
there is nothing to announce. Four lines, and the same four that make the drag visible at all:

```ts
effect(() => {
  const p = drag.position();
  el.style.transform = drag.isDragging() ? `translate(${p.x}px, ${p.y}px)` : '';
});
```

### Moving and resizing on a surface

`createTransformable(surface, options)` is for things placed freely on a surface — dashboard tiles,
a crop box, the fields of a form laid on a PDF page, a floating window. It owns the gesture and the
selection; **you render**. It keeps each item's rect in surface coordinates (`{ x, y, width, height,
rotation? }`, px from the surface's corner), calls `onChange` every frame of a drag and `onCommit` at
its end, and never writes a style on your element:

```ts
import { createTransformable, createHistory } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';   // the frame, handles, guides and lasso

const history = createHistory();
const t = createTransformable(surfaceEl, {
  snap: { grid: 8, edges: true },     // to an 8 px grid, and to the other items' edges and centres
  rotatable: true,
  history,                            // each move or resize is one Ctrl+Z
  onChange: render,                   // (changes) => each { item, rect, from }
  onCommit: (changes) => { render(changes); save(changes); },
  onRemove: (items) => deleteThem(items),   // Delete on the selection: you remove them
});
t.add(tileEl, { x: 24, y: 24, width: 160, height: 96 });
```

- **Selecting**: a click selects, Shift-click adds or takes away, a drag on the empty surface draws a
  lasso. `t.selection()` is a signal. One selected item gets eight resize handles (and a rotation
  one with `rotatable`); several move together.
- **The keyboard**, on a focused item (`add` makes it focusable): the arrows move it 1 px, Shift+arrows
  10 px or one grid step, Alt+arrows resize it, Delete asks to remove, Escape clears the selection.
  With `rotatable`, `]` and `[` turn it 1° each way, and with Shift to the next multiple of 15°: the
  keyboard's way to do what the rotation handle does. They are read by the physical key, so a layout
  that puts other characters there turns it the same. Each step is said: the item carries `aria-roledescription="movable item"` and a description of where
  it is, kept current, and a keyboard step is announced. The words are `a11y: { roleDescription,
  describe, instructions }`, since core has no dictionary.
- **Bounds**: `bounds: 'surface'` (the default) keeps every item inside the surface; `'none'` lets it
  leave. A box, `{ x, y, width, height }`, keeps them inside a part of it, as a crop box stays on a
  letterboxed image; a function returning one is read at every key and every frame of a drag, so a
  box that follows zoom and pan is always current. Edges snap to the box's own edges and centre.
  `minSize`, `maxSize` and `keepAspect` hold a resize.
- **A second finger** during a drag puts the items back where the drag began and records nothing. The
  primitive does not take that pointer, so a pinch on the surface or above it (`onPinch`) gets both.
- **Undo**: with `history`, a gesture is one entry, a move of five items too. An undo reaches you as
  an `onCommit`, like any other step, so the one place that renders a rect is the one that renders
  it back.
- `moveHandle: '.title-bar'` moves an item only by that part; a press on a field, a button or a link
  inside an item is always the control's own. `movable: false` leaves an item where it is, for one
  that is only resized.
- **One item, always selected** — a window, a crop box: `persistentSelection: true` changes the
  selection only through `select()` and `clearSelection()`, so a press on the empty surface is the
  page's (no lasso) and Escape leaves it. An item with a role of its own takes `a11y: {
  roleDescription: false, describe: false, instructions: false }`, and says only what it is.
  `<pdx-dialog draggable resizable>` is built this way.

The surface must be the positioning context of what it draws (the sheet makes it `position:
relative` unless you positioned it yourself). The scheduler keeps its own drag: its moves are in
time, not in pixels.

### Live connections in an SVG drawing

Use `@pdxui/ui/drawing` for a workflow or architecture sketch where moving a box also moves
its arrows. The drawing keeps an index of the links at each node. A drag updates both ends of
each affected path once, including when a group moves together. Save on commit so that undo
restores the entire gesture in one step.

Put the shapes and labels in local coordinates inside an SVG group per node. Give each group
a unique `data-node`, a keyboard focus target and an accessible name. Use a `path` with
`data-link` per connection. Set `marker-end` to your SVG arrow marker, with its reference point
at the tip and `orient="auto"`. Set `touch-action: none` on the actual SVG shapes and labels
(`g[data-node] *`) so dragging text also works while the surrounding page can scroll. For an SVG with two groups named `draft` and `review` and a path named
`submit`, mount after the SVG exists.

```ts
import { createHistory } from '@pdxui/core';
import { drawSvg, attachDrawingDrag } from '@pdxui/ui/drawing';

const root = document.querySelector<SVGSVGElement>('svg#orders')!;
const scene = drawSvg(root, [
  { id: 'draft', x: 20, y: 30, width: 90, height: 40 },
  { id: 'review', x: 180, y: 30, width: 90, height: 40 },
], [{ id: 'submit', from: 'draft', to: 'review' }]);
const history = createHistory();
const dispose = attachDrawingDrag(root, scene, { step: 10, commit: entry => history.push(entry) });
```

For a read-only drawing, use just `drawSvg`. The editor reads the screen transform of the
root, including nested groups and zoom. Arrow keys move a focused group by the step, Shift
multiplies it by ten. Escape, lost capture, window blur and pointer cancellation roll back a
preview. Return `dispose` from your attachment. Rebind and clear the associated history when
replacing the document or changing its topology.

By default links run from the middle of the right side to the middle of the left side.
`start` and `end` are fractions of the respective boxes. For top-down flow, use
`start: { x: 0.5, y: 1 }` and `end: { x: 0.5, y: 0 }`. SVG coordinates stay physical in RTL.
To move a selection together, supply `group(id, event)` returning its IDs. An empty array locks
that node. Set `bounds` to a document rectangle containing the nodes to keep a whole group
inside the drawing as it moves. The SVG adapter owns the node group's translation and the path's straight line.
Put rotations and other artwork inside the group.

For custom rendering, `createDrawing(nodes, links, paint)` works without a DOM. Use
`scene.hit(point)` for the topmost box or `scene.select(rect)` for intersecting boxes, in
document units. The paint callback gets old and new boxes and line endpoints. Include stroke
widths, arrowheads and shadows when clearing a canvas. A renderer with pan and zoom can map
a client position through `viewPoint(event, bounds)` then `documentPoint(view, point)`.
`zoomAt(view, point, scale)` keeps the same document point under the pointer. The scale must
be positive and finite. `invertTransform` throws a RangeError for a singular matrix or an
unrepresentable inverse.

### Redraw a canvas while moving connected nodes

Use `drawCanvas` for a dense diagram with custom painting. It updates the old and new ink
of a move, including overlapping objects and connected lines. Use `drawSvg` when each node
needs its own DOM focus target. A canvas needs a keyboard alternative and a text description.

This example moves two stations with a pointer or the arrow keys. The select chooses the
keyboard target. Make the canvas focusable, set `touch-action: none` on it and put borders
and padding on its wrapper. Give the canvas its own transparent 2D context.

```html
<label>Station <select id="station"><option>Pack</option><option>Ship</option></select></label>
<canvas id="route" width="360" height="160" tabindex="0" style="touch-action:none;max-width:100%"
        aria-label="Packing route. Use arrow keys to move the chosen station."></canvas>
<output id="position" aria-live="polite"></output>
```

```ts
import { drawCanvas, attachCanvasDrag } from '@pdxui/ui/drawing';

const canvas = document.querySelector<HTMLCanvasElement>('#route')!;
const choice = document.querySelector<HTMLSelectElement>('#station')!;
const status = document.querySelector<HTMLOutputElement>('#position')!;
const ctx = canvas.getContext('2d')!;
const ink = getComputedStyle(canvas).color;
const scene = drawCanvas(ctx, [
  { id: 'Pack', x: 24, y: 48, width: 84, height: 40 },
  { id: 'Ship', x: 228, y: 72, width: 84, height: 40 },
], [{ id: 'delivery', from: 'Pack', to: 'Ship' }], {
  padding: 2,
  node(c, n) {
    c.strokeStyle = c.fillStyle = ink;
    c.strokeRect(n.x, n.y, n.width, n.height);
    c.font = '16px system-ui';
    c.fillText(n.id, n.x + 12, n.y + 26);
  },
  link(c, line) {
    c.strokeStyle = ink;
    c.moveTo(line.start.x, line.start.y);
    c.lineTo(line.end.x, line.end.y);
    c.stroke();
  },
});

function describe() {
  const { id, x, y } = scene.node(choice.value);
  status.value = id + ' at ' + x + ', ' + y;
}
choice.addEventListener('change', describe);
describe();
const detach = attachCanvasDrag(ctx, scene, {
  focused: () => choice.value,
  select(id) { choice.value = id; describe(); },
  step: 4,
  bounds: { x: 2, y: 2, width: 356, height: 156 },
  commit: describe,
});
function dispose() {
  detach();
  choice.removeEventListener('change', describe);
}
```

Call `dispose()` on unmount. To support undo, pass the entry received by `commit` to
`createHistory().push` on your existing history instance. Use the same `group` option as SVG.
For programmatic moves, `scene.begin(['Pack'])` returns a gesture. Call `preview(dx, dy)` with
the total displacement from the start, then `cancel()` or `commit()`.

Only the canvas transform should be changed outside the painters. Set colours and other
styles inside each painter. The renderer saves and restores them and can use a temporary
context for objects crossing the redraw boundary. Set `padding` to the furthest extent of
strokes, shadows, text and arrowheads in document units at any supported zoom. Larger
values repaint more neighbours. Keep the text inside its bounds or measure it first.
After changing the backing dimensions, set the context transform for pan, zoom and device
scale, then call `scene.redraw()`. Call it again after updating the palette on a theme change.
Canvas artwork alone supplies no accessible names. Keep the equivalent controls and live
description in ordinary HTML.

### Put a diagram or whiteboard on a page

Use [Diagram](https://pdxui.com/components/pdx-diagram) for a process with named steps and
connections. For reporting lines and automatic layout from a manager ID,
use the [organization chart](https://pdxui.com/components/pdx-org-chart). For a free canvas
where people can write notes, draw and organise a workshop, use
[Whiteboard](https://pdxui.com/components/pdx-whiteboard).

Pass a versioned document or its JSON to `graph` to show a read-only
diagram. The editor tools load only when you supply an `editor`. Giving
both props makes the editor take precedence. Switching to preview keeps
the editor's undo history in the parent.

```pdx
<template>
  <pdx-switch label="Preview" ::checked="preview" />
  <pdx-diagram label="Review process" :height="280"
    :editor="preview ? null : editor"
    :graph="preview ? editor.document() : null" />
</template>

<script>
import { createDiagramEditor } from '@pdxui/ui/diagram/editor';

let preview = $signal(false);
const editor = createDiagramEditor({
  version: 1,
  nodes: [
    { id: 'one', label: 'Draft', x: 0, y: 0, width: 96, height: 48 },
    { id: 'two', label: 'Publish', x: 164, y: 0, width: 104, height: 48 },
  ],
  links: [{ id: 'send', from: 'one', to: 'two', arrow: 'end' }],
});
</script>
```

Connect two steps with their ports, drag a selected step or use the arrow
keys. Escape cancels a gesture. Use `multiple` for touch selection and
`step` for grid spacing. Passing `tools` replaces the defaults. Supply
`diagramTouch()`, `diagramConnect()` and `diagramResize()` from
`@pdxui/ui/diagram/editor` as needed.

A whiteboard without a `board` starts with its own blank document. Add a note,
then double-click it or focus it and press F2 to edit again. The text editor
keeps its size while you zoom. Drawing the first stroke or undoing it keeps
your current view. New note looks for room along the horizontal and vertical
axes. When the centre is occupied, the board moves only if necessary to
show the new note. Use Fit to frame the contents.

To keep a checkpoint outside the component, give it a board and call
`save()` on that model. Save the JSON in your application's storage to
restore it on a later visit.

```pdx
<template>
  <pdx-whiteboard label="Design notes" :board="board" />
  <pdx-button @click="saved = board.save()">Save version</pdx-button>
  <pdx-button :disabled="!saved" @click="restore()">Restore version</pdx-button>
</template>

<script>
import { createWhiteboard } from '@pdxui/ui/diagram/board';

let board = $signal(createWhiteboard());
let saved = $signal('');
function restore() {
  if (saved) board = createWhiteboard(saved);
}
</script>
```

Double-click a note or press F2 to edit it. Enter saves, Shift+Enter
adds a line and Escape cancels. Home on the minimap fits the board. On
narrow screens the first section opens at a readable scale. Widening the
container restores the previous view unless you moved the camera yourself.
Set `:minimap="false"` to hide the map or `:controls="false"` to supply
your own commands. Both components emit `pdx-ready` with the current
`detail.view` after mounting, and `pdx-error` with `detail.error` on a
load failure. The element disposes its own view. Keep the model if you
want to reuse its document or history.

### Save and reopen a diagram

Use `@pdxui/ui/diagram/document` to validate and store a diagram independently of a
renderer. Version 1 stores absolute document positions. A connection names its two nodes
and optionally a port on each one. The port's coordinates are fractions of the node's
width and height, so the endpoint can follow it on resize. Labels are plain text. Keep
application-specific strings, numbers, booleans and null in a node's `data` record.

```ts
import { diagramGraph, writeDiagram } from '@pdxui/ui/diagram/document';
import { createDrawing } from '@pdxui/ui/drawing';

const saved = writeDiagram({
  version: 1,
  groups: [{ id: 'dispatch' }],
  nodes: [
    { id: 'pack', parent: 'dispatch', label: 'Pack', x: 16, y: 30, width: 96, height: 40,
      ports: [{ id: 'out', x: 1, y: 0.5 }] },
    { id: 'ship', parent: 'dispatch', label: 'Ship', x: 180, y: 30, width: 96, height: 40 },
  ],
  links: [{ id: 'route', from: 'pack', fromPort: 'out', to: 'ship', arrow: 'end' }],
});

const graph = diagramGraph(saved);
const scene = createDrawing(graph.nodes, graph.links);
const drag = scene.begin(graph.movable(['dispatch']));
drag.preview(20, 12);
const move = drag.commit();
const updated = writeDiagram(graph.snapshot(scene));
```

`readDiagram` checks JSON text or a plain object. `diagramGraph` accepts the saved text
directly when you also need a view. `graph.document` keeps the complete input. The visible
arrays exclude hidden nodes, their descendants and any links to them. Layer order applies
within the node and link lists. Frames precede ordinary nodes on their layer. A group or
frame can contain other groups and nodes. Locks on ancestors and layers apply when you
resolve a selection with `graph.movable(ids)`.

Call `graph.snapshot(scene)` after a successful commit to capture the current positions
and preserve hidden objects, IDs and metadata. The snapshot shares unchanged records
with the source. Keep them immutable. Invalid JSON throws a SyntaxError. A missing port, containment cycle,
unsupported version or invalid dimension throws a TypeError with a field path. Keep the
previous document open if loading a replacement fails.

### Show a diagram and move connected steps

Use `drawDiagram` when you have a document and want the library to create the SVG.
Give the host a height. The viewer replaces its contents after a successful load.
It includes no gesture listeners. Use `fit()` after moving nodes to frame them again.
`pan(dx, dy)` moves the camera in document units and `zoom(1.25, point)` keeps the
specified document point fixed. Without a point it zooms about the centre.

```ts
import { drawDiagram } from '@pdxui/ui/diagram/view';
import type { DiagramDocument } from '@pdxui/ui/diagram/document';

function show(host: Element, document: DiagramDocument) {
  const view = drawDiagram(host, document, { label: 'Release pipeline' });
  view.zoom(1.25);
  return view;
}
```

For editing, pass `view.svg` and `view.scene` to `attachDrawingDrag` from
`@pdxui/ui/drawing`. Set `group: id => view.graph.movable([id])` to respect locks.
Return the IDs of a larger selection from that callback to move several steps together.
Give movable SVG groups a tab stop. Apply `touch-action: none` to their shapes and
text with `[data-node] *` so touches outside a node can still scroll the page.
Dispose the attachment before replacing the view or unmounting. Store the committed
entry in history once. Arrows and their text follow the moving ports during preview.
The **Release pipeline** example under **Infrastructure → Drag and Drop** shows this
with snapping, grouping and Undo.

For a diagram inside a scrolling article, import `attachDiagramTouch` from
`@pdxui/ui/diagram/view`. Call `const stop = attachDiagramTouch(view)` to let
readers explore the drawing with two fingers. Call `stop()` before replacing
or removing the view. A static illustration can omit this import entirely.

The **How the storefront loads** example in **Infrastructure → Drag and Drop**
embeds a read-only architecture diagram. Select **Cache hit** to see which
servers the request skips. Select **Cache miss** to follow the request to
the catalog. The caption explains the route in words, and dashed lines mark
the parts of the diagram the request skips.

To embed a similar figure in an article, give the diagram its own host with
a height. Read the column width with `useContainerSize` and pass a breakpoint
such as `size.isCompact()` to an attachment. Draw the narrow layout with
bottom and top ports and the wide layout with side ports. Use `renderNode`
to draw a card in each node's local SVG coordinates. Switching paths only
changes a data attribute on the host. This keeps the existing SVG and
avoids importing the editor. Open **Source** for the complete example.

### Edit a flowchart

Use `createDiagramEditor` for commands, selection and undo history. Use
`attachDiagramEditor` to let people manipulate that same model on an SVG surface.
A server process or a test can run the commands without a browser. Attach the
surface inside a component's `attach:` function and dispose it on teardown.

```ts
import { createDiagramEditor, attachDiagramEditor, diagramResize, diagramTouch } from '@pdxui/ui/diagram/editor';
import { writeDiagram } from '@pdxui/ui/diagram/document';

const editor = createDiagramEditor();
const size = { width: 96, height: 48 };
const first = editor.addNode({ ...size, label: 'Order', x: 0, y: 0 });
const last = editor.addNode({ ...size, label: 'Ship', x: 208, y: 0 });
editor.connect({ from: first, to: last, arrow: 'end', label: 'Paid' });
editor.history.clear();
editor.select([first]);

function attachFlow(host: HTMLElement) {
  const view = attachDiagramEditor(host, editor, {
    label: 'Order flow', step: 8,
    tools: [diagramTouch(), diagramResize({ minWidth: 72, minHeight: 40 })],
  });
  return () => view.dispose();
}

function save() {
  return writeDiagram(editor.document());
}
```

Give the host a height. The editor keeps its document after disposal. To reopen a saved
diagram, pass the saved JSON string as the first argument of `createDiagramEditor`.
The optional second argument accepts a history limit. Treat the records returned by
`document()` and `selection()` as immutable. Both reads track changes in PDX templates.

- Select nodes in order with Shift-click, or toggle a focused node with Space. Pass
  `multiple: () => true` while a touch selection switch is on. Tap a selected step
  to remove it from the selection, or drag it to move the entire group without switching
  modes. The first and second IDs in `selection()` can serve as the source and destination
  of `connect`.
- Drag a step to preview its new position. Arrowheads and link labels follow it before
  release, even when you drag several steps together. Escape cancels the gesture.
  Releasing commits one undo entry. Use arrow keys for precise moves. Shift and an
  arrow move ten steps.
  `align('middle')` aligns the vertical centres. Other choices are `top`, `bottom`, `left`,
  `center` and `right`. Use `resize(id, width, height)` or `rename(id, label)` to edit one node.
- With `diagramResize()`, select one unlocked step. Drag a corner or focus it and press
  an arrow key. The opposite corner stays fixed. The handles use the editor's step
  and stay the same size on screen as you zoom. Escape or a cancelled touch restores
  the shape, connections and labels together. One drag makes one undo entry.
  The default minimum is 32 by 24 document units. Set a larger minimum for long labels.
  A smaller imported shape keeps its size until enlarged. For translated handle names,
  supply `label(node, corner)` with corner codes `nw`, `ne`, `se` and `sw`.
  Programmatic edits can set the new top-left corner in the same command with
  `editor.resize(first, 112, 56, { x: -16, y: -8 })`.
- Drag empty space to pan with a mouse. In Diagram, Whiteboard and Workflow,
  hold Ctrl or Command and scroll to zoom around the cursor, including in the
  read-only elements. A plain wheel scrolls normally. The low-level
  `drawDiagram()` function still creates a static SVG without listeners.
  Use `view.fit()` to reframe all steps and `view.center()` to place a new one.
- With `diagramTouch()`, one finger scrolls the page over empty space or moves a step.
  Place both fingers on the diagram before the page starts scrolling. Slide them
  together to pan or spread them to zoom about their midpoint. A second touch
  cancels a pending move or resize. Camera changes leave undo history intact.
  Escape or a cancelled gesture restores the starting view. Keep zoom and fit
  buttons available for people who use a keyboard or a single pointer.
- The SVG stays mounted across edits. A custom `renderNode` draws a shape in local
  coordinates. Moving it updates its transform. Adding a sibling leaves its SVG
  children intact. Rename or resize a node to redraw its shape.
- `duplicate()` copies internal connections and remaps IDs. `remove()` removes incident
  links with the selected steps. Protected descendants prevent a frame deletion. Use
  `disconnect(id)` for a single link. Ctrl or Command with D duplicates, Z undoes and
  Shift+Z redoes. Delete removes the selection.
- Pass a context menu's invocation element to `view.target(element)` to select the
  indicated node or keep its current selection. The result is the node ID, or
  `undefined` on the background. The **Edit an order flow** example in **Drag and Drop**
  combines this with `pdx-context-menu` and a toolbar.

Omit `diagramResize` and its import to ship the editor without resize handles.
A custom `DiagramTool` receives the editor, current view, step, SVG maps and a
node renderer. Return a cleanup function for any listeners or temporary elements.
The cleanup receives `true` just before the editor binds the same tool
to a rebuilt scene. You can keep an overlay mounted across that change
to preserve keyboard focus, as `diagramConnect` does. Release the overlay
when the surface is disposed. Moving a step keeps the existing scene.

### Connect steps directly

When people draw their own routes, add `diagramConnect()` to the editor's
`tools` array. The tool draws the temporary arrow and keeps its ends on the
ports during a move or resize. The viewer needs no connection tools.

```ts
import { attachDiagramEditor, diagramConnect, type DiagramEditor } from '@pdxui/ui/diagram/editor';

function attachReturns(host: HTMLElement, editor: DiagramEditor) {
  const surface = attachDiagramEditor(host, editor, {
    label: 'Returns',
    tools: [diagramConnect({
      canConnect: link => link.from !== 'closed' && link.to !== 'start',
    })],
  });
  return () => surface.dispose();
}
```

In **Edit an order flow**, add a step and drag a filled output to its
hollow input. Alternatively, tap the two ports or focus each in turn and
press Enter or Space. A solid ring marks a valid destination. Escape
cancels the draft. A successful connection takes one undo step.

Nodes without named ports get a left input and a right output. If a node
declares `ports`, the tool uses only those ports. IDs `in` and `out` give
them a direction. Other IDs work both ways. Use `role(node, port)` to return
`'input'`, `'output'`, `'both'` or `false` to hide a port. Use
`label(node, port, role)` to localise its accessible name.

The tool skips locked and hidden steps and rejects self-connections and
duplicate visible arrows between the same ports. A rejected target is
marked unavailable while focused. Keep `canConnect` synchronous and free of
side effects. The tool checks the rule again on release. This rule applies
to gestures. Apply your domain checks to programmatic `editor.connect`
commands too.

### Review a video in the player

Prefer `<pdx-video-player timeline ::selection="clip" :ranges="saved" />`
for reviewing a recording. Bind a direct `src` or `file`. The usual player
loads no trimming tools until you enable `timeline` and it knows the duration.
One playback element drives both views. The optional thumbnails use a temporary
decoder. Click or drag to seek. Choose **Select range** to mark one interval
by dragging, or use Mark in and Mark out. Escape cancels the tool or clears
the selection. Keep a list of `{ start, end }` in seconds in your app.
Append a copy of the selection and set it to null to return to seeking.
Choose Select range again for another interval. The saved marks remain.
Call `playClip(start, end)` after `pdx-video-ready` to preview one. These marks
do not modify the source. Keep a separate list per source.

For YouTube, use the transport controls without a thumbnail timeline. The
first play request delegates playback permission to the consented frame.
If playback is still blocked, use Play in the embedded player.

### Trim a recording or assemble several cuts

Start with `value = null`. A click seeks without selecting anything. With
`filmstrip`, drag across the frames in either direction to create a selection.
Press I for the in point and O for the out point. Escape clears a committed
range and leaves the playhead in place. Undo restores the previous range.
Set `detached` to separate the editing tools from the player and bring back
the player's seek bar. Switching layouts keeps the same playback decoder.

Use `filmstrip` on Video Editor when a visual trim justifies a second
decoder. The timeline samples 16 frames once, then draws a subset to fit
the panel without stretching the image. Zoom follows the playhead. Drag the
selection to move it, Shift-drag to scrub and use the two handles or number
fields to adjust the ends. Arrow keys move the selected interval by 10 ms,
Shift+arrow by a second. Zoom ranges from 1× to 8×. Escape cancels a drag.
The sample strip is approximate. Seeking and the final cut depend on the
media format and the supplied encoder.

For several cuts from one recording, `createVideoSequence(duration, clips)`
from `@pdxui/ui/video-editor/sequence` records split, copy, cut, paste,
move, append and replace operations. Use `append(segment)` to add the
source selection and `replace(segment)` to update the selected cut.
Loading a different interval through `value` clears the editor's trim
history. The sequence has its own undo stack.

Call `load()` to prepare a source. After `pdx-video-ready`, use `seek(time)`
to position the playhead and `preview({ start, end })` to play a cut
without committing it. Follow `pdx-video-time` for the cursor. Advance to
the next cut on `pdx-clip-end`, as the preview promise resolves when
playback starts. Stop the sequence on error or when calling `pause()`.

A segment has start and end seconds and an
effect (original, mono or warm). Apply `videoFilters[effect]` through
`--pdx-video-filter` for preview. Before encoding call `exportPlan()`.
By default it rejects effects. Only pass additional effect names when
your encoder implements them. It returns edit instructions, not a video.
Save those instructions with the source identity to reopen the project.

To control a YouTube reference, import `youtubePlayer` from
`@pdxui/ui/video-player/providers`. After consent, create one adapter with
`youtubePlayer(id, startSeconds)` and bind it to `:provider` on
`<pdx-video-player>`. Use an eleven-character video ID. A local `file`
takes precedence over the provider, which takes precedence over `src`.

The first play, seek or `load()` mounts a privacy-enhanced iframe with its
own controls. PDX uses the IFrame API if your page already provides it.
To let PDX download the SDK after consent, opt in with
`youtubePlayer(id, startSeconds, { loadSdk: true })`. This loads
the [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)
asynchronously. The iframe uses `www.youtube-nocookie.com`, but the SDK runs
in your page with access to its DOM. Requests to `www.youtube.com` can
include cookies. Ask for consent before mounting. For controlled playback,
include `https://www.youtube-nocookie.com` in `frame-src` and both
`https://www.youtube.com/iframe_api` and `https://www.youtube.com/s/player/`
in `script-src`. For an iframe without third-party scripts in your page,
use `youtubeSource(id).url` directly.

Keep the iframe visible. The player forwards play, pause,
seek, volume, mute and supported speeds. If the API is blocked, the iframe
retains its own controls. Unmount the player or clear the provider to
release it. To supply your own iframe without the API, use
`youtubeSource(id, startSeconds).url` from the same module after consent.
Sampling, trim preview, custom captions and export require a local file or
direct media URL. Availability depends on browser settings and the owner.

### Edit image layers and save the project

Select Annotate, then open Layers to pick a caption, lock an item
against canvas manipulation or hide it from preview and export. The final
item is on top. Use the order buttons to move it. Arrow keys move the
selected layer, Alt+arrows resize and brackets rotate. Enter edits text.
Use `palette` for colour presets, `fonts` for available font families
and `tools` to choose which commands to expose. Each layer supports
opacity from 0 to 1. Locking a layer leaves its pixels visible.

Keep the `edits` model as JSON next to the original source. Check a restored
record with `isImageEdits` before assigning it. Include durable sticker
sources and make the same fonts available on the rendering device.
Use `toBlob()` for a flattened image. Hiding an annotation preserves the
original data in the editable project. Use Redact and distribute only
the flattened output for sensitive material.

### Connect shapes and keep route styles

Name the ports on a node with fractional coordinates, for example
`{ id: 'south', x: 0.5, y: 1 }`. Put a port on each tip of a diamond or
on the boundary of an ellipse. Set `fromPort` and `toPort` on links.
`diagramConnect({ appearance: { route: 'vertical', stroke: 'dashed', arrow: 'end', label: 'Retry' } })`
sets defaults for new links. The default route is straight. Orthogonal
routes start horizontally, vertical routes start vertically. They bend
at the midpoint and follow live edits. They do not avoid intervening nodes.
Use solid, dotted or dashed strokes. The same document works with Diagram,
Whiteboard and Workflow. A workflow expects forward arrows. Round-trip
styles through `writeDiagram` and `readDiagram`. The Mermaid subset rejects
unsupported styles instead of dropping them. Gantt keeps its own date-based
dependency connectors and does not import the diagram editor.

### Map providers and independent overlays

Pass `mapLayers('openstreetmap', objects)` from `@pdxui/ui/map/providers`
as the adapter. Read the enabled layers inside `objects` and return paths
with an id, accessible label and latitude/longitude points. Use `closed: true`
for a polygon. Updating the overlays keeps the camera and tile cache.
The directory provides interactive pins and works without loading tiles.
Only visible tiles are requested. Supply filtered items for a remote directory.

For one Google view per selected stop use `googleMapsEmbed(browserKey)` as the
adapter. Without a key this returns null. Opening the panel contacts Google
with the selected coordinates. Changing the adapter closes that session.
Keep the panel at least 200 by 200 pixels. Follow the
[Maps Embed setup](https://developers.google.com/maps/documentation/embed/embedding-map)
for the browser key and its restrictions. The frame manages its own controls.
Use the tile adapter when you need custom vector layers.

### Plan a workshop on a local whiteboard

Use [the planning whiteboard](https://pdxui.com/infra/drag) when a diagram needs room for notes,
pictures and sketches. A frame moves its contents and their arrows together.
Use the diagram editor alone for a structured flow without these tools.

```ts
import { createWhiteboard, attachWhiteboard, whiteboardMap, whiteboardPen } from '@pdxui/ui/diagram/board';
import { diagramConnect, diagramResize, diagramTouch } from '@pdxui/ui/diagram/editor';
import { signal } from '@pdxui/core';

export function workshop(host: HTMLElement, overview: HTMLElement, saved?: string) {
  const board = createWhiteboard(saved);
  if (!saved) {
    const parent = board.addItem({ kind: 'section', label: 'Ideas', x: 0, y: 0 });
    board.addItem({ kind: 'note', label: 'Shorten checkout', x: 40, y: 50, parent, tone: 'info' });
    board.addItem({ kind: 'text', label: 'What next?', x: 300, y: 50, parent });
  }
  const pen = signal(false);
  const surface = attachWhiteboard(host, board, {
    label: 'Workshop', editLabel: 'Item text', compactBelow: 540,
    tools: [
      diagramTouch(), diagramResize(), diagramConnect(),
      whiteboardPen(board, pen, 'Sketch'), whiteboardMap(overview, 'Overview'),
    ],
  });
  return { board, pen, surface, save: board.save, dispose: surface.dispose };
}
```

Give the canvas and overview separate hosts with a definite height. Use
`pen.set(true)` to draw, then turn it off to move items. Each stroke is one
history entry. Double-click or press F2 to edit a label. Enter commits,
Shift+Enter inserts a line and Escape cancels. Use `surface.edit()` from a
touch toolbar and `surface.target(element)` from a context menu. Use
`surface.nextSection()` to visit frames in order and `surface.fit()` to see
everything. The overview supports click, arrow keys and Home.

Pass a PNG, JPEG or WebP data URL as `src` for an item of kind `image`.
Its label is the accessible name. The JSON returned by `board.save()`
contains the image bytes and document, excluding the camera, selection and
undo history. Keep it local or store it explicitly. Reopen with
`createWhiteboard(saved)`. The whiteboard does not sync or upload the document.

Drag the dots to pan or hold Shift while selecting several items. On a note
F2 opens the editor at the current zoom. Shift+Enter inserts a line. Enter
saves its text and height together, Escape cancels both. With a custom editor
use `board.rename(id, text, height)` for the same single undo entry.

For local reference material import `insertBoardFile` and `boardFile` from
`@pdxui/ui/diagram/media`. Pass a File from the picker or clipboard to
`await insertBoardFile(board, file, { x, y }, policy, signal)`. The optional
policy accepts `maxBytes` (2 MiB per file by default) and a narrower `accept`
list of MIME types. Images are PNG, JPEG or WebP. PDF, MP4, WebM, WAV, Ogg
audio and MP3 become cards. A signature check catches mismatches. Parsing
and playback belong to the viewer. Keep an application limit on the total
project size, since embedded base64 adds about a third and undo retains data.
Use `boardFile(selectedNode, policy)` to decode only the selection. Pass the
result to File Preview, which owns its temporary URLs. See **Pin a reference**
in the Whiteboard examples for paste, cancel, internal PDF preview and restore.
Call `dispose()` before replacing a mounted surface.

### Reuse steps in another diagram

Use `duplicate()` for another copy in the current flow. To reuse a branch in a
different document, keep a local snapshot with `copyDiagram`. Buttons can then
work on a phone or offline without requesting clipboard access.

```ts
import { copyDiagram, pasteDiagram, type DiagramEditor } from '@pdxui/ui/diagram/editor';

function copySteps(template: DiagramEditor, draft: DiagramEditor) {
    const text = copyDiagram(template);
    return !!text && pasteDiagram(draft, text, { x: 32, y: 80 });
}
```

The snapshot is versioned diagram JSON. It includes **node data**, descendants,
ports, the layers in use and editable connections within the selection. Only
share it if those values can leave the app. A connection to an unselected node
stays behind. An empty selection or a frame with a protected descendant returns
`undefined`.

The destination assigns fresh IDs and selects the inserted nodes. Coordinates
place the top left of the selection. Omit them to offset the original by 24
units on both axes. One undo removes the whole paste. Invalid JSON, broken
references and protected content throw before an edit is recorded.

For native **Ctrl/Command+C** and **Ctrl/Command+V**, add `diagramClipboard()`
to the surface's `tools`. It handles clipboard events in the focused diagram,
leaving nested text fields alone. Use `position` to choose a destination,
`onCopy` to keep the text locally, `onPaste` to show confirmation and
`onError` to explain a rejected paste. See **Reuse a flow in another diagram**
in **Drag and Drop** for both approaches.

### Import a Mermaid flowchart

Use the optional `@pdxui/ui/diagram/mermaid` module when a team keeps an order
flow in text and wants to edit the steps visually. Load it on import to keep
the parser out of the viewer. The module reads plain text without a DOM.

```ts
import { createDiagramEditor } from '@pdxui/ui/diagram/editor';
import { readMermaidFlowchart, writeMermaidFlowchart } from '@pdxui/ui/diagram/mermaid';

const flow = readMermaidFlowchart(`flowchart TD
  Order([Order]) --> Paid{Paid?}
  Paid -->|Yes| Ship[Ship]
  Paid -->|No| Hold[Hold]`);
const editor = createDiagramEditor(flow.document);
editor.rename('Hold', 'Review payment');
const updated = writeMermaidFlowchart(editor.document(), flow.direction);
```

This supports a subset of [Mermaid flowcharts](https://mermaid.js.org/syntax/flowchart.html).
Start with `flowchart` or `graph` and one of `LR`, `RL`, `TD`, `TB` or `BT`.
Separate statements with newlines or semicolons. Use rectangles, pills and
diamonds as above, chains, plain links (`---`), arrows (`-->` or `<-->`) and
short captions between pipes. Use simple identifiers such as `step_1`.
Leave a space after the line in `A --- open` or `A --- xB`. Without it,
Mermaid treats the leading `o` or `x` as a circle or cross marker. PDX
reports the unsupported marker so you can check the intended destination.
Whole lines starting with `%%` are comments. HTML, directives, styles,
callbacks, subgraphs and cycles are outside this subset.

Catch `FlowchartError` on import and show its one-based `line` and `column`.
To translate a reason, pass a `FlowchartTranslate` callback as the second
argument to `readMermaidFlowchart` or the third to `writeMermaidFlowchart`.
For example, `(key) => key === 'unterminated' ? 'Etichetta non chiusa' : undefined`
translates a single error and falls back to English for the others.
The optional second callback argument is the affected ID or closing delimiter.
Display it as text. The adapter runs without the component locale registry.

For the resize handles in an interactive diagram, translate the `nw`, `ne`,
`se` and `sw` keys in the `diagram-resize` component strings. Include
`{name}` in each label so keyboard users know which step they are resizing.

Replace the active editor only after parsing succeeds so a typo leaves the
previous edits and undo history intact. Export can throw a `TypeError` for
unsupported content such as custom ports, layers or protected steps.
The text preserves topology and labels. Import assigns new link IDs and
lays out the nodes again. Save the diagram JSON with `writeDiagram` to
preserve positions, sizes and metadata. Try **Import a Mermaid flowchart**
on the **Drag and Drop** page.

### Following a request

Use [Workflow](https://pdxui.com/components/pdx-workflow) when a diagram needs to explain
one run. Use [Diagram](https://pdxui.com/components/pdx-diagram) to edit the process itself.
Keep a copy of the diagram used for each run. Its link IDs are what the
events refer to.

```pdx
<template>
  <pdx-workflow label="Publication" :graph="article" :events="log"
    ::position="position" ::selected="selected" />
</template>

<script>
import type { DiagramDocument } from '@pdxui/ui/diagram/document';
import type { WorkflowEvent } from '@pdxui/ui/diagram/workflow';

const article: DiagramDocument = {
  version: 1,
  nodes: [
    { id: 'one', label: 'Draft', x: 0, y: 0, width: 96, height: 48 },
    { id: 'two', label: 'Publish', x: 164, y: 0, width: 104, height: 48 },
  ],
  links: [{ id: 'send', from: 'one', to: 'two' }],
};
const log: WorkflowEvent[] = [{ id: '1', via: 'send', note: 'Article online' }];
let position = $signal(-1);
let selected = $signal('');
</script>
```

The current step has a thick border. Solid arrows show the path taken.
Use the history slider or an event to pause. Position zero shows the
start. **Live** sets the position to `-1` and follows new events. Select
a step to inspect its visit count and outgoing choices without changing
the run. Tab into the diagram and use the arrow keys, Home and End to
explore. **Current step** returns to the active step. Drag empty space
to pan or use two fingers on a touch screen.

Replace the array when an event changes. If you already have a
`DataSource<WorkflowEvent>`, pass `:source` instead. It takes precedence.
Supply a single complete run in execution order. Use `pageSize: 0` for a
single read or append all pages with a known total in the application.
The viewer warns about incomplete runs and never fetches other pages on
its own. The owner disposes the source. Listen for `pdx-error` to report
read failures, invalid definitions or events. The component never executes
a decision on behalf of the user.

### Replaying a workflow

Use a saved diagram and an ordered event log to answer “Where was this
request when it failed?” Compile the diagram once. Each replay can stop
after a given number of events, including zero for the initial step.
The workflow module works in Node and the browser without mounting an editor.

```ts
import { compileWorkflow, replayWorkflow } from '@pdxui/ui/diagram/workflow';

const plan = compileWorkflow({
    version: 1,
    nodes: ['Draft', 'Review', 'Published'].map((id, i) => ({
        id, label: id, x: i * 160, y: 0, width: 130, height: 48,
    })),
    links: [
        { id: 'submit', from: 'Draft', to: 'Review' },
        { id: 'publish', from: 'Review', to: 'Published' },
    ],
});
const events = [
    { id: 'a', via: 'submit' },
    { id: 'b', type: 'fail', note: 'Missing signature' },
    { id: 'c', type: 'retry' },
    { id: 'd', via: 'publish' },
] as const;
const then = replayWorkflow(plan, events, 2); // Review, failed
const now = replayWorkflow(plan, events);     // Published, completed
```

Persist the diagram version alongside the events. Each event needs a unique
`id`. Its `via` refers to a link ID, so importing Mermaid again can break an
existing log. Use the original JSON for replay. The order of the array
determines the path. Optional `at` and `note` are metadata.

Malformed diagrams throw during compilation. Check `plan.issues` before
replay for flow errors. Each issue has a `code` and, where applicable, the
affected item's `id`. Start with one entry, keep every step reachable and
give each branch a distinct label. A review cycle in a native diagram needs
a path out. Frames are annotations. All steps and transitions must be visible.
Use `plan.document` to show arrows even if the input omitted their direction.

A failed step accepts a retry or cancellation. A terminal step completes
the run. Inspect `visits` by step ID and `taken` by link ID to count repeated
passes. Catch `WorkflowTraceError` to locate an invalid event by its zero-based
`index` (`-1` for an invalid plan). Use its `code` field to pick a localized
message. Replay never runs actions. Keep permissions
and side effects in the application that produces the log.

For frequent scrubbing, create a cursor once with
`createWorkflowTimeline(plan)` from the same module. Call
`cursor.seek(events, count)` to move it. `cursor.stepAt(index)` looks up
the step after that many events in the consumed prefix. Treat event arrays
as immutable. Replacing the list checks the common prefix, then reverses
and reapplies only changed events. The count maps follow the cursor.
Use `replayWorkflow` when you need an independent snapshot.

### Trying a decision before publishing

Start with [Workflow Editor](https://pdxui.com/components/pdx-workflow-editor) to create and check
a process. Open a diagram or saved JSON with `:graph`. Select a step to append
another with a connecting arrow. To join existing steps, drag between ports
or activate the output and input with Enter. Give each branch a distinct name.
Follow a validation message to the affected step or outcome.

**Save draft** emits `pdx-save` even with unresolved issues. **Publish** emits
`pdx-publish` only for a valid workflow. In both cases read `event.detail.json`
and let the application handle storage and permissions. **Try path** loads
the viewer on demand. A run uses a snapshot, so failing, retrying or backing
up leaves the draft and its undo history intact. No application actions run.

For a custom toolbar or shared session, use `createWorkflowEditor` and bind
`:editor="draft"` on Workflow Editor. It takes precedence over `:graph`.
Bind `:editor="draft.diagram"` on [Diagram](https://pdxui.com/components/pdx-diagram) if
you want your own inspector and simulation controls instead.
An appended step and its incoming arrow share one undo entry. Pass
`at: { x, y }` for exact coordinates or omit it to find a free position.

```ts
import { createWorkflowEditor, renameDiagramLink } from '@pdxui/ui/diagram/authoring';

const draft = createWorkflowEditor();
const review = draft.append('Review', { shape: 'diamond' });
draft.append('Publish', { from: review, choice: 'Approved' });
draft.append('Archive', { from: review, choice: 'Declined' });

const [approve, decline] = draft.diagram.document().links;
renameDiagramLink(draft.diagram, decline.id, 'Rejected');
const run = draft.simulate();
run.send({ type: 'fail' });
run.send({ type: 'retry' });
run.send({ via: approve.id });
run.back();
run.send({ via: decline.id });

const saved = draft.save();
const restored = createWorkflowEditor(saved);
const validated = restored.publish();
```

`draft.plan().issues` gives the current problems. A blank choice on a branch,
two identical outcomes or a path without an exit prevents publication.
`save()` returns JSON even for incomplete drafts. `publish()` returns validated
JSON or `null`. The application decides where to store it and who may publish.
Reopening a saved draft starts a fresh undo history.

Start a simulation only when the issues list is empty. Follow
`run.trace().current` and `run.trace().status`, or show the practice run with
[Workflow](https://pdxui.com/components/pdx-workflow) using `:graph="run.plan.document"`
and `:events="run.events()"`. A simulation stays on the revision it started
with. `run.reset()` goes back to its first step. Start a new simulation to
try later edits. Outcome labels are plain text. Simulations run no application
actions. Keep the published definition with its log even after renaming a choice.

## Scroll

[`useScroll`](../../pdxui-routing/references/head-scroll.md) is the position and direction of a scroller. Its neighbour animates
on visibility:

```ts
import { useScrollAnimation } from '@pdxui/core';

const reveal = useScrollAnimation(() => cardRef(), { once: true, threshold: 0.25 });
// reveal.isInView() · reveal.ratio() · reveal.hasTriggered()
```

It adds `pdx-in-view` / `pdx-out-view` classes so the animation itself stays in CSS, and with
`once: true` it stops observing after the first entry.

## Accessibility

`useRovingTabindex` is the keyboard pattern every group of controls needs: exactly one child is
tabbable, the arrows move between them, Tab leaves the group. The built-in tree and sortable list use
it (the tabs, toolbar, menubar and radio group get the same pattern from `focusGroup`) — reach for it
when you build a group of your own:

```ts
import { useRovingTabindex } from '@pdxui/core';

const roving = useRovingTabindex(() => toolbarRef(), {
  orientation: 'horizontal',
  itemSelector: 'button',
  skipDisabled: true,          // default: an aria-disabled item is skipped, not focused
});
// roving.activeIndex() · roving.focusNext() · roving.focusItem(0)
```

It is one of a family: trapping focus, giving it back, and announcing to a screen reader are on
[Accessibility](https://pdxui.com/docs/accessibility), which also says when to reach for `focusGroup` — the imperative
form of this one — instead.

## What is not here, and why

Six composables are exported and **not** on this page, because they exist for the built-in components
rather than for an application:

`useDataGrid` · `usePopover` · `useActiveDescendant` · `useResizeHandle` · `useScrollbar` ·
`useFormAssociated`

They are public because the package barrel is flat, not because they are an API to build on: the
component *is* the API. `useFormAssociated` is the older, hand-written form association; a component
declares its model `{ form }` instead ([Components](https://pdxui.com/docs/components)), as the library's value
components do. If you find yourself needing one, the component you are rebuilding probably
already does it.

The form family — `useForm`, `tryUseForm`, `useFieldGroupPath`, `useFormCoordinator` — lives with
[Forms](../../pdxui-validation/references/forms.md) and [Component Communication](provide-inject.md), beside the rest of the form
context rather than in a list of composables.

## Exploring connected notes and sources

Use `createKnowledgeGraph` when an answer needs a trace back to its sources,
or a note needs backlinks. An explicit link, a similarity score and a source
citation can connect the same records. Keep each relationship's ID and kind
so the interface can explain why two records are related. This import works
without a DOM, a renderer or a network connection.

```ts
import { createKnowledgeGraph } from '@pdxui/ui/knowledge-graph/model';

const graph = createKnowledgeGraph({
    nodes: [
        { id: 'answer', label: 'Ship on Friday', type: 'answer' },
        { id: 'note', label: 'Release window', type: 'memory', group: 'Team' },
        { id: 'doc', label: 'Decision log', type: 'document', origin: 'Meeting notes' },
    ],
    links: [
        { id: 'used', from: 'answer', to: 'note', kind: 'provenance', label: 'Recalls' },
        { id: 'cites', from: 'note', to: 'doc', kind: 'provenance', label: 'Cites' },
    ],
});
graph.select('answer');
const route = graph.path('answer', 'doc', { direction: 'out', kinds: ['provenance'] });
const reasons = route?.links.map(link => link.label);
const backlinks = graph.connections('doc', { direction: 'in' });
const preview = graph.view({ focus: 'answer', depth: 2, maxNodes: 80, maxLinks: 160 });
```

- `selected()` and the query methods are reactive. Share one graph between
  views. `select(null)` clears the selection. Removing the selected node
  clears it automatically.
- `search(text, filter, limit)` matches the label, ID, type, group and origin,
  ignoring case and accents. Filter on `types`, `groups`, `since` and `until`.
  Time bounds are inclusive Unix milliseconds and exclude undated nodes.
- `path` returns the fewest hops and the exact links taken, or `null`.
  Weights do not affect that calculation. The default traversal goes both
  ways. Use `direction: 'out'` to follow citations or `'in'` for backlinks.
  Set `directed: false` for symmetric similarity. The default kind is `link`.
- `view` returns matching nodes and connections between them. With a focus
  it explores one hop by default. Check `truncated` before presenting a
  total. When space is tight it reserves link slots for discovering nodes
  before adding parallel links. A complete view without limits can be large.

### Explore the graph in an application

Use [Knowledge Graph](https://pdxui.com/components/pdx-knowledge-graph) when readers need to
inspect a note, see incoming links or check how an answer was produced.
Pass arrays for a small collection. To start in the text view, set
`view="list"`. The drawing code loads when the reader first opens the map.

```pdx
<template>
  <pdx-knowledge-graph :nodes="notes" :links="links" selected="answer" :filter="sources" />
</template>
<script>
import type { KnowledgeLink } from '@pdxui/ui/knowledge-graph/model';

const notes = [
    { id: 'answer', label: 'Ship on Friday' },
    { id: 'doc', label: 'Decision log', origin: 'Board minutes' },
];
const links: KnowledgeLink[] = [
    { id: 'cites', from: 'answer', to: 'doc', kind: 'provenance', label: 'Approved in' },
];
const sources = { kinds: ['provenance'] as const, direction: 'out' as const };
</script>
```

Choose **Trace from here** and select **Decision log**. The path shows
the relationship and the detail panel names the document. Use
`@snippet detail(note)` to render custom metadata. Set a direction and limit
the relationship kinds when tracing evidence. A link marked as similar
does not establish the source of a claim.

- Bind `::selected` to a note ID, or pass `:graph` and use the shared
  model's `select(id)` and `selected()`. A shared graph owns the data and
  selection and takes precedence over local inputs. The application owns
  its lifetime. Listen to `@pdx-select` for `$event.detail.node`.
- Use `:source` and `:link-source` to follow the current pages of two data
  sources. Each replaces its corresponding array. Search covers all loaded
  records, including those outside the drawing limit. Use `:load` to fetch
  neighbours on demand. Listen to `@pdx-error` for loading errors.
- Use `focus-id` and `:depth` for a neighbourhood. The default limits are
  160 notes and 420 links. When a filter excludes the centre the view
  shows matching records until that note is available again.
- Drag empty space to pan. Use Ctrl or Command with the wheel to zoom,
  or move two fingers together or apart on a touch screen. Drag a note
  to reposition it. Escape cancels a drag. Use the arrow keys to select
  another note and Shift with an arrow to move it. **Fit** restores the
  overview. **Locate selection** brings the active note back into view.

### Explore spatial connections

Use [Knowledge Graph 3D](https://pdxui.com/components/pdx-knowledge-graph-3d) for spatial
exploration when many clusters share links. The map opens first. Choose **3D**
to load the renderer. The list, the map and the 3D view share the same search,
selection, filters and active trace. For a page that starts with a text
alternative, set `view="list"`. To ask for WebGL immediately, set
`view="scene"`. Use the regular Knowledge Graph tag when the application
needs only the map and list.

```pdx
<template>
  <pdx-knowledge-graph-3d :graph="memories" :height="480">
    @snippet detail(note) {
      <p>{{ note.metadata?.summary }}</p>
    }
  </pdx-knowledge-graph-3d>
</template>
<script>
import { createKnowledgeGraph } from '@pdxui/ui/knowledge-graph/model';

const memories = createKnowledgeGraph({
    nodes: [
        { id: 'rail', label: 'Take the train', metadata: { summary: 'Arrive before 10 am.' },
          appearance3d: { shape: 'diamond', color: '#ffc34d', radius: 13 } },
        { id: 'route', label: 'Morning train', type: 'Memory' },
        { id: 'table', label: 'Timetable', type: 'Document', origin: 'Rail bulletin' },
    ],
    links: [
        { id: 'uses', from: 'rail', to: 'route', kind: 'provenance', label: 'Relies on' },
        { id: 'cites', from: 'route', to: 'table', kind: 'provenance', label: 'Recorded in' },
    ],
});
memories.select('rail');
</script>
```

Select **Trace from here** and then **Timetable**. Inspect the ordered steps
in the panel. Selecting **List** gives each displayed note a text button.
The inspector keeps its source and related notes if WebGL 2 is unavailable
or the context is lost. Handle `@pdx-error` to report the failure. The reader
can retry with **3D** or stay in the list. Leaving 3D releases its graphics
resources. Switching back creates a fresh camera.

- Drag anywhere in the scene to orbit, including on a caption. A click
  or tap on a caption selects the note. Dragging leaves the selection alone.
  Choose **Pan** or hold Shift to move. With **Pan** on,
  hold Alt while dragging to orbit temporarily. Use two fingers to pan and
  pinch. Hold Ctrl or Command and scroll to zoom at the cursor, even over
  a caption. Escape cancels a drag. A plain wheel scrolls normally.
- Add `appearance3d` to individual nodes to distinguish evidence from conclusions.
  Choose `sphere`, `diamond`, `square`, `star`, `glow` or `point` for `shape`. A point
  stays easy to select even though it paints a smaller disk. Supply a six-digit hex
  `color` and a `radius` in CSS pixels (clamped to 3–16). Unspecified values
  retain the automatic styling. Keep a meaningful label and type for the map,
  list and text alternatives. The markers share the existing GPU buffer.
- Focus the canvas for arrows to rotate, Shift and arrows to pan,
  plus and minus to zoom, and Home to fit. **Locate selection** centres
  the chosen note. No animation runs while the scene is idle.
- Positions reflect graph neighbourhoods, not similarity scores. Dashed
  lines indicate similarity. Use the relationship selector to follow only
  provenance. Dense scenes prioritise selected notes and path labels.
  The list and inspector identify individual relationships even where
  several links share the same endpoints.
- The same `:nodes`, `:links`, `:source`, `:link-source`, `:filter`, `:load`,
  `focus-id`, `:depth`, `:max-nodes` and `:max-links` inputs apply. By default
  at most 160 notes and 420 links are drawn. A shared `:graph` overrides
  local feeds. Apply access control before supplying records to any view.

### Keep a graph current

Treat records as immutable. Use `graph.patch({ nodes, links, removeNodes, removeLinks })`
for changed rows only. A row with an existing ID replaces that row. Removing
a node also removes its connections. To load a new snapshot, use `replace`.
To refresh just one feed use `replaceNodes` or `replaceLinks`. A link with
a missing endpoint stays invisible until both ends are present.

`bindKnowledgeSources(graph, nodes, links)` from the same import accepts an
array or a DataSource on either side. It reads the currently loaded rows,
including filters. Keep pagination in mind when interpreting a missing
path. Call the returned function on teardown. The application still owns
both data sources.

To fetch neighbours on demand, supply your own async loader to
`graph.expand(id, load)`. It receives the node ID and an AbortSignal and
returns a batch of nodes and links. Concurrent requests for the same ID
share one promise. New IDs are added and existing edits are preserved.
Check `graph.loading(id)` for progress, handle rejected loads and use
`graph.cancel(id)` or `graph.cancel()` to discard pending work. A discarded
request resolves to `false`. A feed refresh cancels outstanding requests.

Only deliver authorized rows and metadata to the browser. The optional
`allowNode` and `allowLink` callbacks further restrict what gets indexed.
Call `replace` with the current authorized snapshot when permissions change.
A link never permits traversal through an unavailable node. The graph
does not fetch an origin or interpret a label as HTML.

## Reading source files

Use [Code Viewer](https://pdxui.com/components/pdx-code-viewer) for a snippet, a log or a group of
related files. It displays the original text without executing it. The example
below calls attention to the two lines that calculate the price.

```pdx
<template>
  <pdx-code-viewer label="price.ts" language="typescript" :value="source"
    highlight-lines="2-3" searchable wrap></pdx-code-viewer>
</template>

<script>
const source = 'export function price(total: number) {\n  const fee = total < 75 ? 4.5 : 0;\n  return total + fee;\n}';
</script>
```

Set `language="pdx"` for components. The viewer recognises HTML and PDX
bindings in the template, JavaScript and TypeScript in the script and CSS
in the style block. Code Editor and rich text code blocks use the same PDX
lexer. For a single language the viewer accepts `html`, `css`, `javascript`,
`typescript`, `python`, `sql`, `json` and plain `text`. Language modules load
on demand. A custom `:tokenize` function can return an array of
`{ text, token? }` runs. Their text must reproduce the input exactly.

Pass `:files` with a unique `name`, a `value` and an optional `language` per file
to show file buttons. The selected file takes precedence over `value`.
`selectFile(0)` opens the first file. A change emits `pdx-file-change` with
`index` and `name`. Use `goTo(42)` for a one-based line number.

Only 250 lines are rendered per page. Find searches the entire selected file
by line and Copy includes the whole file. For very long pages or dense
minified input, the built-in highlighters fall back to plain text. A multi-line
comment or string that crosses a page boundary can lose its colour.

## Editing source files

Use [Code Editor](https://pdxui.com/components/pdx-code-editor) for editable source text. A text
area is enough for ordinary prose. Choose the JSON Editor when the user needs
to work with a tree of properties. Code Editor edits the original text, so a
partially written file remains editable.

Bind `::value` for a short string. For a large file use `:file`. A document
stores small edits and their inverses, and keeps its selection and undo history
when you switch to another file. When both bindings are present, `file` owns
the edits. Read `serialize()` on save. This avoids copying the whole document
into application state on each keystroke.

```pdx
<template>
  <pdx-code-editor label="prices.ts" language="typescript" :file="prices">
    @snippet tools() {
      <button type="button" @click="showFee()">Find fee</button>
    }
  </pdx-code-editor>
  <p>Revision {{ prices.version() }}</p>
</template>
<script>
import { createCodeDocument } from '@pdxui/ui/code-editor/document';

const prices = createCodeDocument('const base = 65;\nconst fee = 4.5;');
function showFee() {
    const start = prices.offset(2, 7);
    prices.select(start, start + 3);
}
</script>
```

The document uses UTF-16 offsets with LF line breaks. Lines and columns start
at one. A range includes its start and excludes its end. Call
`prices.replace(from, to, text)` for a programmatic edit. The `pdx-edit`
event contains `edit` and `version`. Apply a patch only to the preceding
revision. When revisions were skipped, read a fresh snapshot with
`prices.slice()`. Saving uses the first line separator found when opening
the file. Mixed line endings are normalized.

The native input holds a moving window of complete lines. Use the document
for whole-file operations. The cost of the longest visible line still matters.
The optional JSON, JavaScript and TypeScript colours are lexical hints in the
current window. Dense windows (over 65,536 UTF-16 units or 2,048 tokens)
fall back to plain text to limit work during editing. Colours cannot resolve
names or validate the program. The editor never evaluates the text.

### Suggestions and syntax

Press Ctrl or Cmd with Space to list local matches. Arrows select a suggestion,
Enter or Tab accepts and Escape dismisses it. Add Shift to see a nearby
function signature. Local hints scan up to 4,096 characters before the caret.
They cover local declarations, keywords and literals. They do not resolve
imports or infer types. Pass `:complete="suggest"` for project-specific help.
The function receives `{ before, prefix, offset, language }` and an AbortSignal.
Return up to twelve choices as `{ label, insert?, detail?, signature? }` or a
promise of them. The editor replaces the prefix and records a single undo step.

[JSON Editor](https://pdxui.com/components/pdx-json-editor) defaults to a schema form.
Set `mode="source"` to edit the same model with syntax colours and key
suggestions. An incomplete draft stays local across mode changes. The model
and form submission retain the last valid document. Editing a field or
replacing the document discards the old draft. The root must match the
schema kind or be null. Validate individual field rules separately.

For a coloured diff, import `scriptTokens` from `@pdxui/ui/code-editor/color`
or `jsonTokens` from `@pdxui/ui/code-editor/json-color`. For PDX files, import
`pdxTokens` from `@pdxui/ui/code-editor/pdx-color`. Pass the function as
`:tokenize` to Diff Viewer. Colour is computed for each visible line.
Multi-line comments may lose their colour across lines. The change mark
takes precedence over the syntax colour. With no tokenizer, the viewer
needs neither language code nor an editor.

### Check a file in the background

Pass `:analyze` a function receiving `{ text, version }` and an `AbortSignal`.
Return an array of `{ from, to, message, severity? }`, or a promise of that
array. Each issue jumps to its source range. Editing invalidates the previous
result. A failed check raises `pdx-error` and leaves the file available.

For an isolated check use `codeWorker` from `@pdxui/ui/code-editor/worker`.
Give it a factory such as `() => new Worker(new URL('./check.worker.ts', import.meta.url), { type: 'module' })`.
The worker receives one snapshot and posts an array of issues. It starts after
a pause in typing and terminates on completion, failure, cancellation or
unmount. For a persistent language server use a custom analyzer and respect
its abort signal. Only send source to services your application authorizes.

Use Ctrl or Cmd with F to find literal text and G to go to a line. Escape
returns focus to the code. Tab leaves the input. The position button in the
status bar also opens the line control. Set `readonly` for review. The
application can still update the document programmatically.

## Reviewing source changes

Use the [Diff Viewer](https://pdxui.com/components/pdx-diff-viewer) when someone needs to review
two revisions without editing either. Pass `original` and `modified` as strings.
The viewer treats both as plain text, including HTML. To review several files,
pass a list with unique paths and bind the active path. Only that file is compared.

```pdx
<template>
  <pdx-diff-viewer :files="files" ::file="path" :context="2">
    @snippet discussion(line) {
      <p>{{ line.path }} · {{ line.side }} · line {{ line.line }}</p>
    }
  </pdx-diff-viewer>
</template>
<script>
const files = [
  { path: 'fare.ts', before: 'return 14;', after: 'return 12;' },
  { path: 'fare.test.ts', before: 'expect(fare()).toBe(14);', after: 'expect(fare()).toBe(12);' },
];
let path = $signal(files[0].path);
</script>
```

Select a line number to open the discussion. Read `selection` or handle
`pdx-line` for the path, revision side, one-based line number and text. Save
comments in your application, keyed by revision pair, path, side and line.
Restore the file first, then call `goTo('after', 12)` on the viewer. It opens
folded lines and returns false for a missing line. Use `before` for the original.

With a line number focused, the arrow keys move between lines and sides.
Press `n` or `p` to jump between changes. Find searches both revisions,
including folded lines. Layout follows the available width by default. Choose
`layout="unified"` or `layout="split"` to set the initial view. A page contains
up to 80 display rows by default. Changing `pageSize` limits rendered rows,
while the comparison still uses both complete inputs.

For a large export, call `compareText(original, modified)` from
`@pdxui/ui/diff-viewer/model` in a worker or on the server. Pass its structured
result as `:source` to bypass local comparison. This takes precedence over
`files` and the two strings. Set `ignoreWhitespace` when computing the result.
When `coarse` is true the work limit was reached. The viewer warns that a
replacement may include unchanged lines. Both revisions remain available.

## Editing articles in blocks

Use [Block Editor](https://pdxui.com/components/pdx-block-editor) when the application needs to
move, save or publish individual sections. An article is an ordered list of
blocks with stable IDs. Use Rich Text for inline styles, nested lists or a
document tree. An article keeps plain text in each block. It does not import
Rich Text or Editor.js JSON.

For a short draft, bind `::value` to a version 2 object. For larger documents,
supply a `source` and take a snapshot only when saving. The source takes
precedence over the value binding. A separate document per tab retains local
history while switching articles.

```pdx
<template>
  <pdx-block-editor label="Publication" :source="article">
    @snippet tools() {
      <button type="button" @click="save()">Save draft</button>
    }
  </pdx-block-editor>
  <output>{{ saved }}</output>
</template>
<script>
import { createBlockDocument } from '@pdxui/ui/block-editor/document';

const article = createBlockDocument({ version: 2, blocks: [
    { id: 'title', type: 'heading', text: 'Weekend on the lagoon' },
    { id: 'credit', type: 'task', text: 'Check the credits', checked: false },
] });
let saved = $signal('');
function save() { saved = JSON.stringify(article.snapshot()); }
</script>
```

Type `/` on an empty paragraph to choose a block type. Type `//` to start
the paragraph with a literal slash, for example `/articles`. Press Enter to
split the selection, Shift+Enter to keep a line break inside the block,
and Ctrl or Cmd+Enter to insert a paragraph even from a code block. Backspace
at the beginning joins adjacent non-image blocks. Pasting plain text with
line breaks creates multiple blocks except inside code or a caption.
Use a block's actions to change its type, duplicate, move or delete it.
Focus the grip and press Space, then an arrow and Space again to move it.
Escape cancels. Undo and redo operate on the document, including a paste
or a move as a single step.

The current page mounts at most `pageSize` blocks (60 by default).
Call `goTo(1)` to show the first block. The document API instead uses
zero-based indices and UTF-16 offsets with an exclusive end. The
`pdx-edit` detail gives the revision and the index of the suggested
caret. Revisions increase even on undo. Use `source.rows()[index].content()`
to read the changed content without cloning all blocks.

### Format and assets

A version 1 document has a `lines` array of strings. Opening it assigns
numeric IDs from zero. Saving always writes version 2. A version 2 block
has a unique string or safe integer `id`, a `type` and a string `text`.
The types are `text`, `heading`, `quote`, `bullet`, `code`, `task` and
`image`. Tasks require boolean `checked`. Images require a nonempty string
`ref`. Their text is the caption, empty by default. Numeric and string IDs
with the same spelling collide. Unknown fields and versions raise an error
in `createBlockDocument`. The component reports invalid bound data through
`pdx-error` and keeps editing unavailable until the application replaces it.

Use `article.insert(1, { type: 'image', ref: 'cover', text: 'Morning light' })`
to insert a media reference after the first block. Supply a `media(ref)`
snippet that looks up the asset by ID in the application's library.
The component never fetches a reference as a URL. An unavailable asset
retains its caption and ID. History records the reference separately from
the bytes, so removing a block leaves the asset in its library.

### Developer controls in the component galleries

Open API & TypeScript beside the playground in the showcase, or API on the component page. Type the ref with the generated HTMLElementTagNameMap entry. A ref is nullable until mount and after removal. Each example shows a method or a property read.

#### pdx-diagram

Pass an object or a function to `diagramConnect({ appearance })`. A function
can read your toolbar settings for the next connection. Choose a `route` of
`straight`, `orthogonal`, `vertical` or `curve`, a `stroke` of `solid`, `dashed`
or `dotted`, and an `arrow` of `none`, `start`, `end` or `both`. A curved link
uses a cubic Bézier. The same renderer keeps the label centred during drag,
undo and restore. Use the same tool on a whiteboard or workflow editor.

#### pdx-file-manager

In a modal use the `file-picker` block with `manage` for the tree and editing
tools. The default picker is read-only. Cancel discards the choice, while a
completed folder or file operation persists. Enforce permissions on the server.

Use a `FileProvider` from `@pdxui/ui/file-provider` to adapt your backend.
For example, implement `list(path)` with a folder query returning a
`FileListing` and `stat(path)` with a lookup returning one `FileEntry`.
A DataSource can back that query, provided you map your IDs to stable paths
and return all children of the requested folder. Implement `createFolder(path)`
and `rename(path, name)` with commands returning the resulting entry,
`move(paths, to)` and `remove(paths)` with commands that resolve after commit.
Use `upload(path, file, options)` for the file stream and `download(path, options)`
for a blob or a URL. Reuse the same provider in the dialog and the main view.
Call `refresh()` on an open manager after writes from another client.

#### pdx-code-editor

Use `language` for lexical highlighting in PDX, HTML, CSS, JavaScript, TypeScript, SQL, Python
or JSON. Set `autoSuggest` with `complete(context, signal)` to open a list
at the caret as the user types. Use the end of `context.before` to identify
the receiver and filter your schema with `context.prefix`. Pass the signal to
remote lookups. Ctrl+Space requests suggestions explicitly. This is a provider
interface, not a bundled project type checker.

#### pdx-image-editor

Use `toolLabels` for localised captions alongside the icons. Keep `tools` short
for task-specific editors. The toolbar scrolls horizontally on narrow screens.

#### pdx-knowledge-graph-3d

For a memory map use `appearance3d: { shape: 'glow', color: '#32c5ff', radius: 12 }`.
This uses a bright centre and fading halo in the existing shader. Keep labels
and types meaningful for search and keyboard navigation.
