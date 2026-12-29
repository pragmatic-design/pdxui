---
title: Building an overlay
description: "The positioning engine, the portal, the stack and the dismiss rules the built-in overlays are made of."
order: 19.5
---

# Building an overlay

`<pdx-dialog>`, `<pdx-popover>`, `<pdx-drawer>`, `<pdx-tooltip>`, `<pdx-dropdown-menu>` and
`<pdx-bottom-sheet>` cover most of what an application needs. **Start there.** This page is for the
case they do not cover — a bespoke picker, a canvas annotation, an inspector panel — and it documents
the parts those components are themselves made of.

Four problems, in the order you meet them: put it somewhere, keep it there, get it out of the
clipping context, and close it at the right moment.

## Putting it somewhere

The positioning engine is the floating-ui vocabulary, so if you already know that one you know this:

```ts
import { computeFloatingPosition, offset, flip, shift, arrow } from '@pdxui/core';

const { x, y, placement } = computeFloatingPosition(trigger, panel, {
  placement: 'bottom-start',
  strategy: 'absolute',              // or 'fixed'
  middleware: [offset(8), flip(), shift({ padding: 8 })],
});

panel.style.transform = `translate(${x}px, ${y}px)`;
```

The middleware run in order and each one may move the result:

| | |
| --- | --- |
| `offset(value)` | push the panel away from the trigger — a number, or `{ mainAxis, crossAxis }` |
| `flip(options?)` | not enough room below? put it above instead |
| `shift({ padding })` | slide it along its axis to stay in view, without changing side |
| `arrow({ element })` | compute where the little pointer goes; read it back from `middlewareData.arrow` |
| `sizeMiddleware(options?)` | hand you the available space, so a long list can cap its own height |
| `hideMiddleware(options?)` | tell you the reference has been scrolled out of sight, so you can hide rather than float over nothing |

`sizeMiddleware` and `hideMiddleware` carry those names on the package surface; inside they are
floating-ui's `size` and `hide`, renamed here to leave the shorter names free. A floating-ui example
that imports `size` needs that one line changed.

The reference can also be a **virtual element** — anything with a `getBoundingClientRect()` — which is
how you anchor to a text selection, a canvas coordinate or the mouse.

## Keeping it there

A position computed once is wrong as soon as anything scrolls:

```ts
const stop = autoUpdate(trigger, panel, () => {
  const { x, y } = computeFloatingPosition(trigger, panel, { /* … */ });
  panel.style.transform = `translate(${x}px, ${y}px)`;
});
```

`autoUpdate` watches scroll, resize and layout shifts and calls you back. It returns the way to stop,
and stopping it when the overlay closes is not optional.

## Getting out of the clipping context

Try [overlays](/infra/overlay) and [focus management](/infra/focus).
Keep the disposer for each portal, backdrop and focus trap. Call it when the
panel closes and when the owner unmounts. Only pop stack entries the owner
pushed. If the panel handles Escape itself, pass `escapeDeactivates: false`
to `focusTrap` and route Escape and Cancel through the same close handler.

An `overflow: hidden` ancestor clips the panel; a `transform` one becomes its containing block and
breaks `position: fixed`. Both are common in a real layout, and the answer is to render elsewhere:

```ts
import { createPortal } from '@pdxui/core';

const portal = createPortal(panelElement);        // into <body> by default
// portal.el is the container; portal.dispose() removes it
```

In a template the [`@portal` directive](/docs/template) is the declarative form of the same thing.
`createPortal` is for markup you build in code.

> Moving content changes what `provide`/`inject` resolves against — a portalled subtree looks up from
> where it **lands**, not from where it was written. See
> [Component Communication](/docs/provide-inject).

## The stack, and why it matters

Overlays stack, and everything about dismissing them depends on knowing which one is on top. That is
what `overlayStack` is for, and it is the piece that makes a hand-built overlay behave like a
built-in one instead of fighting it:

```ts
import { overlayStack, onClickOutsideStack } from '@pdxui/core';

const id = 'my-picker';
const z = overlayStack.push(id, { modal: false, element: panel });
panel.style.zIndex = String(z);                   // the stack assigns it, you do not guess

const stopOutside = onClickOutsideStack(id, panel, () => close());
const stopEscape = overlayStack.onDismissTop(() => { if (overlayStack.isTop(id)) close(); });

function close() {
  stopOutside(); stopEscape();
  overlayStack.pop(id);
}
```

Three things follow from being on the stack:

- **the z-index is assigned**, not invented. Two hand-rolled overlays that each pick `9999` are a
  bug you cannot reason about;
- **`onClickOutsideStack` only fires when your overlay is on top** — which is the whole difference
  from a plain document listener. Click inside a dialog that opened over your menu and the menu must
  not close;
- **Escape dismisses the top one**, through `onDismissTop`, so a dialog over a menu closes the dialog
  and leaves the menu.

A non-modal overlay that stays open beside the page — `<pdx-dialog modal="false">` — is on the stack
too, with `modal: false`. It does not take Escape through `onDismissTop`, since focus may be on the
page: it listens on its own panel, and closes only when it is on top. When focus or a press goes into
it, it is popped and pushed again, so two open windows order by last use.

`overlayStack.count` and `modalCount` are signals — the second is what a body-scroll lock binds to,
so it releases only when the last modal goes.

## Choosing an action on mobile

For [an action sheet](/components/pdx-bottom-sheet), put the action buttons in
the body and Cancel in the footer slot. Keep messages outside the sheet so the
result remains visible when it closes. Use native buttons with `type="button"`
inside a form. With no footer the body reserves space for the home indicator.
A footer inside a nested dialog belongs to that dialog alone.

When opening a confirmation above the sheet, keep the triggering control mounted
until the answer arrives. Escape returns focus to it. If the operation removed
that control, the parent trap takes focus back inside the sheet.

Keep a destructive command apart from routine actions. In this example, only
the confirmation commits a deletion. Cancel, Escape and a downward swipe leave
the last result unchanged. Set the inner model to false before closing the sheet
so focus can return through both layers.

```pdx
<template>
  <button type="button" @click="actions = true">Draft actions</button>
  <p role="status">{{ result }}</p>
  <pdx-bottom-sheet ::open="actions" label="Draft actions" :detents="[0.6, 0.9]">
    <strong slot="header">Draft actions</strong>
    <button type="button" @click="choose('Archived')">Archive</button>
    <hr>
    <button type="button" @click="confirming = true">Delete</button>
    <button slot="footer" type="button" @click="actions = false">Cancel</button>
    <pdx-dialog ::open="confirming" title="Delete draft?" size="sm">
      <p>You cannot undo this choice.</p>
      <button slot="footer" type="button" @click="confirming = false">Keep draft</button>
      <button slot="footer" type="button" @click="choose('Deleted')">Delete draft</button>
    </pdx-dialog>
  </pdx-bottom-sheet>
</template>

<script>
let actions = $signal(false);
let confirming = $signal(false);
let result = $signal('Draft');

function choose(value: string) {
  confirming = false;
  result = value;
  actions = false;
}
</script>
```

The example records a local choice. For a remote operation, show the result
only after the request succeeds and keep a retry action available on failure.

For a draggable, non-modal surface, use `createBottomSheet(content, options)`
from `@pdxui/core`. The [overlay demo](/infra/overlay) uses detents of 40% and
80% of the viewport. Only the pointer that grabbed the handle can move it.
A cancelled drag restores the previous detent. A downward dismissal calls
`onDismiss` after the exit animation. Call `dispose()` before replacing a
sheet and when its owner unmounts. This cancels any pending callback. Keep
a close button in the content so a gesture is optional.

### Keep a window beside the page

Use [a non-modal dialog](/components/pdx-dialog) when readers need to work
with a record and still reach the page behind it. Here the draft survives
closing the window. Save copies it to the page. Only the window position and
size are stored on the device.

```pdx
<template>
  <pdx-button @click="editing = true">Edit delivery note</pdx-button>
  <pdx-dialog title="Delivery note" modal="false" draggable resizable
    state-key="delivery-note" ::open="editing">
    <textarea aria-label="Delivery note" ::value="draft"></textarea>
    <pdx-button slot="footer" @click="save()">Save note</pdx-button>
  </pdx-dialog>
  <output>{{ saved }}</output>
</template>

<script>
let editing = $signal(false);
let draft = $signal('');
let saved = $signal('');

function save() {
  saved = draft;
  editing = false;
}
</script>
```

Open a second window for tools by giving it its own open flag. To start
at a specific point, set `:position="{ x: 48, y: 120 }"`. Focus brings
a window to the front. Escape closes the active window. With the panel
focused, arrows move it, Alt and arrows resize it, and Shift takes larger
steps. A text field keeps its own editing shortcuts.

Use a distinct `state-key` for each window that should remember its layout.
If the browser blocks storage, moving and resizing still work for the
current opening. Below 768 px the panels dock at the bottom and give up
their resize handles. Widening the page restores the desktop layout without
overwriting the saved coordinates or clearing the draft.

## Backdrop, and the two queues

```ts
import { createBackdrop } from '@pdxui/core';

const backdrop = createBackdrop({ blur: true, zIndex: z - 1, onClick: () => close() });
// backdrop.dispose() when the overlay closes
```

For overlays that must not appear at the same time there are two queues, and both are already wired
into their components:

- **`createDialogQueue()` / `getDialogQueue()`** — one dialog at a time, the rest wait their turn.
  `getDialogQueue()` returns the shared one, which the dialog service (`dialog.confirm()`,
  `dialog.alert()`, `dialog.open()`) pushes to and `<pdx-overlay-outlet>` renders;
- **`createToastQueue(options?)`** — toasts, with a cap and a dismissal policy, behind
  `<pdx-toast>`. At most `maxVisible` (5) show at once; the ones past it wait in order, and each
  starts its timer when it takes a place, so none times out unread. The global queue behind
  `toast.success()` and the others is set once, at startup, with
  `configureToasts({ maxVisible, defaultDuration })` from `@pdxui/ui/toast`. A late call throws,
  because the queue already exists. On a touch screen a toast is swiped away toward the edge its
  stack sits on; `<pdx-toast swipe-direction="none">` turns it off.

  Use a stable `id` to replace one notification as a task progresses, including while
  it waits for a slot. Use separate IDs for independent undo actions. Place one
  `<pdx-toast>` outside the router outlet if notifications should survive navigation.
  Keyboard focus and hover pause the timeout. A persistent action can use `duration: 0`.

## Optional notification cues

Keep the visible toast and the inbox announcement. If the reader enables sound,
let the app load its own cue on demand. A blocked player must leave the visual
feedback intact. Choose one delivery point: the queue's `onAdd` callback or
the inbox's `pdx-notification-arrive` event when arrivals also create a toast.
Use the inbox event for a cue that belongs only to a mounted inbox.

```ts
import { configureToasts } from '@pdxui/ui/toast';

export function configureFeedback(
  enabled: () => boolean,
  loadCue: () => Promise<() => Promise<void>>,
  report: (error: unknown) => void,
) {
  configureToasts({
    onAdd(item) {
      if (!enabled() || item.type !== 'error') return;
      void loadCue().then(play => {
        if (enabled()) return play();
      }).catch(report);
    },
  });
}
```

Configure this once in the app shell. The callback runs on addition, including
replacement or queuing, so rapid updates may need rate limiting. The optional
`onDismiss` callback receives removed items, including those removed by clear.
Neither hook adds a player or loads an asset by itself.

### A cue shared by two controls

Try the [notification](/infra/commands) or open **Save sound** in the
[task board](/components/pdx-kanban). The board confirms a write visually
before attempting playback. A conflict rolls back the edit and stays silent.
A browser can deny playback after a server response, so keep the saved state
independent of the sound.

`createAudioCue` accepts a URL or a local `File` or `Blob`. The app supplies the
sound. This example uses a file selected by the user. Call `setEnabled(true)`
when they opt in. Playback starts in the click handler, so the browser can
associate it with the gesture. A later call restarts the same player.

```ts
import { createAudioCue } from '@pdxui/core';
import { toast } from '@pdxui/ui/toast';

export function feedback(file: File) {
  const cue = createAudioCue(file);
  return {
    sound: cue.setEnabled,
    test: cue.play,
    notify() {
      toast.info('Task assigned');
      return cue.play();
    },
    stop: cue.stop,
    dispose: cue.dispose,
  };
}
```

`play()` resolves to `false` when muted, unavailable, interrupted or denied.
`stop()` pauses the player. `setEnabled(false)` also releases it and revokes
the owned object URL. Component setup registers disposal automatically.
When creating the cue in an event handler, dispose it on file replacement
and on teardown. Try [Optional sound](/components/pdx-toast) with a local file.

## The checklist

A hand-built overlay is correct when it does all of this, which is the real argument for using a
built-in component when one fits:

1. positioned with `computeFloatingPosition`, kept with `autoUpdate`, both stopped on close;
2. portalled if any ancestor clips or transforms;
3. pushed onto `overlayStack`, and popped;
4. dismissed on outside click through `onClickOutsideStack`, and on Escape through `onDismissTop`;
5. focus trapped and restored — see [Accessibility](/docs/accessibility);
6. announced, if opening it is not otherwise visible to a screen reader.
