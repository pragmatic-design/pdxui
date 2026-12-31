---
title: Rendering API
description: "Templates, lists, conditional and deferred blocks, error boundaries, portals, transitions, keyframes, springs, tweens, the virtualizer, rendering to a string for static generation, and what a .pdx compiled to hydrate calls."
order: 24
parent: api
---

# Rendering API

Templates, lists, conditional and deferred blocks, error boundaries, portals, transitions, keyframes, springs, tweens, the virtualizer, rendering to a string for static generation, and what a .pdx compiled to hydrate calls. 122 exports, from `@pdxui/core` and `@pdxui/core/hydrate` and `@pdxui/core/server-dom` and `@pdxui/core/server`.

Part of the [API reference](/docs/api), generated from the source by `packages/site/scripts/gen-api.mjs`.

## `__rowBlock`

```ts
import { __rowBlock } from '@pdxui/core';

function __rowBlock(build: (frag: DocumentFragment, doc: Document) => void): () => Element
```

Compiler helper for a row with one native element at its root.
The builder runs once, on first use. Each call returns an independent clone.

## `__staticHTML`

```ts
import { __staticHTML } from '@pdxui/core';

function __staticHTML(content: string): DocumentFragment
```

Pre-compile static HTML into a cached template. Faster than html`` for fully static content.
 Used by the compiler in production mode for components with no reactive bindings.

## `adoptAwait`

```ts
import { adoptAwait } from '@pdxui/core/hydrate';

const adoptAwait: BlockAdoption
```

`@await`: the state the server wrote, followed from there.

## `adoptBoundary`

```ts
import { adoptBoundary } from '@pdxui/core/hydrate';

const adoptBoundary: BlockAdoption
```

`@try` / `@catch`: the content, or the fallback the server rendered where the content threw.

## `adoptChain`

```ts
import { adoptChain } from '@pdxui/core/hydrate';

const adoptChain: BlockAdoption
```

`@if` / `@else if` / `@else`: the branch the chain picks now.

## `adoptDefer`

```ts
import { adoptDefer } from '@pdxui/core/hydrate';

const adoptDefer: BlockAdoption
```

`@defer`: its markers, and the span a viewport trigger watches; the trigger renders it later.

## `adoptDynamic`

```ts
import { adoptDynamic } from '@pdxui/core/hydrate';

const adoptDynamic: BlockAdoption
```

`<component :is>`: the element the server wrote for the tag named now.

## `adoptedRange`

```ts
import { adoptedRange } from '@pdxui/core';

function adoptedRange(range: HydrationRange): AdoptedRange
```

A compiled block's answer once it has taken over `range`.

## `adoptHydrateOn`

```ts
import { adoptHydrateOn } from '@pdxui/core/hydrate';

const adoptHydrateOn: BlockAdoption
```

A part whose components are taken over when a trigger fires (`@hydrate`).

## `adoptList`

```ts
import { adoptList } from '@pdxui/core/hydrate';

const adoptList: BlockAdoption
```

`@for`: its rows, each adopted in its own scope.

## `adoptMatch`

```ts
import { adoptMatch } from '@pdxui/core/hydrate';

const adoptMatch: BlockAdoption
```

`@switch`: the case its value picks now.

## `adoptPortal`

```ts
import { adoptPortal } from '@pdxui/core/hydrate';

const adoptPortal: BlockAdoption
```

`@portal`: built as the client builds it, in its target, in place of the server's copy.

## `adoptShow`

```ts
import { adoptShow } from '@pdxui/core/hydrate';

const adoptShow: BlockAdoption
```

`@show`: its content, shown or hidden as the condition is now.

## `adoptSnippet`

```ts
import { adoptSnippet } from '@pdxui/core/hydrate';

const adoptSnippet: BlockAdoption
```

A snippet's render: what the snippet renders now.

## `adoptVirtualList`

```ts
import { adoptVirtualList } from '@pdxui/core/hydrate';

const adoptVirtualList: BlockAdoption
```

`@for … @virtual`: the rows of its first window.

## `adoptWhen`

```ts
import { adoptWhen } from '@pdxui/core/hydrate';

const adoptWhen: BlockAdoption
```

`@if` / `@else`: the branch the condition picks now.

## `animateContent`

```ts
import { animateContent } from '@pdxui/core';

function animateContent(el: Element, value: Motion): Animation | null
```

Play a transient effect. The content already holds its final state. A reduced
motion preference skips playback or cancels an active animation, even if paused.
Returns a native playback handle or null when no animation was started.

## `animateSequence`

```ts
import { animateSequence } from '@pdxui/core';

function animateSequence(clips: readonly MotionClip[], options?: { reverse?: boolean }): MotionSequence | null
```

Synchronise a group of native animations without a frame loop. The caller owns
the final DOM state and cancels the group on replacement or unmount. Returns
null for an empty sequence, unsupported animation or reduced motion.

## `animateSharedElement`

```ts
import { animateSharedElement } from '@pdxui/core';

function animateSharedElement(el: HTMLElement, fromRect: DOMRect, options?: SharedElementOptions): Promise<void>
```

FLIP-animate an element from where it WAS to where it is now.

Capture the rect with {@link captureRect} before the DOM changes, then call this after: it applies
the inverse transform and animates it away, so the element appears to travel between the two
positions. That is how a thumbnail becomes a header image across a route change.

Transform and opacity only — the properties the compositor can animate without layout — which is
why it stays smooth where animating `top`/`left` would not.

## `applyParallax`

```ts
import { applyParallax } from '@pdxui/core';

function applyParallax(layer: Element, options: number | ParallaxOptions): Dispose
```

Move a decorative child as its parent passes through view. Dispose to restore the original style.

## `assignBoundProperty`

```ts
import { assignBoundProperty } from '@pdxui/core';

function assignBoundProperty(el: Element, prop: string, value: unknown): void
```

Assign a bound value to a property.

A component installs its prop accessors when it connects, and a template binds while it builds the
fragment, before that. Most names are then simply absent, and assigning leaves an own data
property that the component takes over as a pre-upgrade value. A name the DOM also has as a bare
getter — `offsetTop` on pdx-affix, `prefix` on pdx-input — is not absent: assigning reaches the
native getter and throws "which has only a getter". On a custom element that value is defined as
the element's own data property instead, the same thing the plain assignment leaves for any other
name.

The prototype walk runs only while the element has no own property of that name, which after the
component's setup it always has. The inline build calls this too, for a component's props.

A null for a name the platform defines and the component does not — `tabIndex`, `hidden`, `title`
— is the plain element's "no value", `clearBoundProperty` (#1263): `el.tabIndex = null` coerces to 0,
a tab stop. A prop the component declares is its own property, and takes the null by its own rule.

## `attach`

```ts
import { attach } from '@pdxui/core';

function attach<V>(el: Element, fn: Attachment<V>, value?: () => V): void
```

Run `fn(el, value)` as an attachment of `el`: now, again when `value()` changes (its previous
cleanup first), and its cleanup once more when the scope that called `attach` is disposed.

## `autofocus`

```ts
import { autofocus } from '@pdxui/core';

const autofocus: Attachment
```

`attach:autofocus` — focus the element once it is in the document. On a component it focuses the
first focusable element inside the host. Unlike the `autofocus` attribute, it works for an element
a block renders after the page loaded.

## `awaitBlock`

```ts
import { awaitBlock } from '@pdxui/core';

function awaitBlock<T = unknown>(source: () => unknown, thenFn: (value: () => T) => Node | DocumentFragment, loadingFn: (() => Node | DocumentFragment | null) | null, errorFn: ((error: unknown, retry: () => void) => Node | DocumentFragment) | null, options: AwaitTiming = {}): DocumentFragment
```

The `@await` block. `source` is read reactively; the block shows:
  - the body, given a getter for the result, once there is one — and keeps it through a refresh;
  - `@error`, given the error and a retry, for a failure with no result, or when `maxMs` runs out
    (an {@link AwaitTimeoutError}); retry calls the source's `refetch()`, or reads the expression
    again. Without `error`, a failure throws to the enclosing boundary and a timeout leaves
    `@loading` up;
  - `@loading` while waiting, after `minMs` when it is set — a result that arrives earlier renders
    the body with no spinner frame.
The timers start when the block renders, restart when it starts waiting again (a new promise, a
source back to pending with no data), and stop when it is removed. With `error`, an exception the
body throws while it renders reaches `@error` too.

Usage:
  ${awaitBlock(() => users, (list) => html`<ul>${…list()…}</ul>`, () => html`<p>Loading…</p>`,
      (err, retry) => html`<button @click=${retry}>Retry</button>`, { maxMs: 5000 })}

## `awaitReady`

```ts
import { awaitReady } from '@pdxui/core';

function awaitReady(value: unknown): boolean
```

Whether `@await (value)` has a result: `true` for a result, `false` while waiting, and for a
failure it throws the reason as an Error. The same rules as {@link awaitBlock}, as a condition.

⚠️ The expression must yield the SAME promise each time it is evaluated: a call that makes a new
promise per evaluation (`@await (fetchUser())`) starts over on every re-run and never settles —
store the promise, or use a resource.

## `awaitTimed`

```ts
import { awaitTimed } from '@pdxui/core';

function awaitTimed(condition: () => boolean, thenFn: () => Node | DocumentFragment, loadingFn: (() => Node | DocumentFragment | null) | null, options: AwaitTiming): DocumentFragment
```

`@await (condition) { minMs, maxMs }` over a plain condition: {@link awaitBlock} with no value
bound and no `@error`, so `maxMs` running out leaves `@loading` up.

Usage:
  ${awaitTimed(() => ready(), () => html`<main/>`, () => html`<loading/>`, { minMs: 200 })}

## `AwaitTimeoutError`

```ts
import { AwaitTimeoutError } from '@pdxui/core';

class AwaitTimeoutError
```

`@await`'s `maxMs` ran out with no result. The source is not cancelled; a later result replaces it.

## `bindAttribute`

```ts
import { bindAttribute } from '@pdxui/core';

function bindAttribute(el: Element, attr: string, value: () => unknown, group?: BindGroup): void
function bindAttribute(el: Element, attr: string, value: unknown, once: 1): void
```

`:attr` that is an attribute — `aria-*`, `data-*`, a hyphenated name, `role` on SVG.
With `once`, `value` is the value itself, written once with no effect (#1270); with a group, the
binding is added to it (#1275).

## `bindAttributeOrProperty`

```ts
import { bindAttributeOrProperty } from '@pdxui/core';

function bindAttributeOrProperty(el: Element, attr: string, prop: string, value: () => unknown, group?: BindGroup): void
function bindAttributeOrProperty(el: Element, attr: string, prop: string, value: unknown, once: 1): void
```

`:attr` on an element that may or may not have the property: asked at each write, as core's
`bindProperty` asks (`prop in el`). A name the element does not have — `:itemprop`, `:for` on a
&lt;div> — is its attribute; assigning it would set an expando nothing reads. With `once`, `value` is the
value itself, written once with no effect (#1270); with a group, the binding is added to it (#1275).

## `bindComponentProp`

```ts
import { bindComponentProp } from '@pdxui/core';

function bindComponentProp(el: Element, prop: string, value: () => unknown, group?: BindGroup): void
```

`:prop` on a component (#1346): its value assigned through `assignBoundProperty`, which works before
the component is upgraded. Written out, each one was its own effect. A URL prop is `bindUrl`'s. With
a group, the binding is added to it (#1275).

## `bindGesture`

```ts
import { bindGesture } from '@pdxui/core';

function bindGesture(el: Element, name: string, value: unknown): boolean
```

Wire a gesture directive the compiler emits — `@__swipe` with `[direction, handler]`, `@__longpress`
and `@__pinch` with a handler — to the pointer gesture it names. `name` is the attribute without
its `@`. False for any other name, which is an ordinary event. Both render paths call it: the
template path's `bindAttribute` before its generic event branch, the inline path directly (#99).

## `bindGroup`

```ts
import { bindGroup } from '@pdxui/core';

function bindGroup(g: BindGroup, held?: readonly unknown[]): void
```

Run the bindings of `g` in one effect: each getter read, and its write made when the value differs
from the one it wrote last. A signal one binding reads re-runs them all; the others read their value
again and write nothing. The writes are those of each binding alone, in the order they were added.

`held`, one per binding in the order they were added: the value the static markup already holds for
it, which the compiler wrote there — the value with the props at their defaults (#1275). The first
run then writes only a binding whose value differs from it. Undefined, or a hole, is not known: that
binding is written at the first run.

## `bindInterpolation`

```ts
import { bindInterpolation } from '@pdxui/core';

function bindInterpolation(anchor: Text, value: () => unknown, constant = false): void
```

Render what `value()` returns where `anchor`, an empty text node already in place, stands, and follow
it: a primitive is the anchor's text (`interpolationText`), a Node, a fragment or an array is put in
as nodes. Both render paths interpolate through it — the inline path wrote only text, so an array
read `a,b` in a production build and `ab` in dev (#100).

`constant`: the compiler knows the value cannot change — a literal, or a `@for` row's track key
(#110). It is written once, by the same rule, outside any tracking: no effect is created, and what
it reads does not subscribe the render it sits in.

## `bindNativeProperty`

```ts
import { bindNativeProperty } from '@pdxui/core';

function bindNativeProperty(el: Element, attr: string, prop: string, value: () => unknown, group?: BindGroup): void
function bindNativeProperty(el: Element, attr: string, prop: string, value: unknown, once: 1): void
```

`:attr` that the element certainly has as a property (`disabled` on an `<input>`), bound as `attr`.
With `once`, `value` is the value itself, written once with no effect (#1270); with a group, the
binding is added to it (#1275).

## `bindParts`

```ts
import { bindParts } from '@pdxui/core';

function bindParts(el: Element, value: unknown): void
```

Add `el` to the array the signal `value` holds, and take it out when the scope that rendered it is
disposed. A value that is not a signal is ignored, as by `bindRef`.

A row is bound while it is being built, before it is in the document, and an `@for` binds a
thousand in one turn. So an added element is in the array at once, at its end — what `onMount`
reads, which runs in the same turn — and one microtask later the array is settled: document
order, and the elements whose scope was disposed taken out. One copy and one sort per turn, not
one per row. A row that only moves, as a keyed `@for` moves one, keeps its place in the array
until an element comes or goes.

## `bindRef`

```ts
import { bindRef } from '@pdxui/core';

function bindRef(el: Element, value: unknown): void
```

Put `el` in the ref signal `value`, and take it out again — back to `null` — when the scope that
rendered it is disposed (#262), unless another element has taken the ref meanwhile, as the other
branch of an `@if`/`@else` does. A value that is not a signal is ignored. Both render paths bind a
`:ref` through it.

## `bindStyleText`

```ts
import { bindStyleText } from '@pdxui/core';

function bindStyleText(el: Element, value: () => unknown, group?: BindGroup): void
function bindStyleText(el: Element, value: unknown, once: 1): void
```

`:style="expr"` on a plain element, HTML or SVG (#1240): a string is the element's inline style,
null or undefined as `''`; an object a declaration per key, as the literal `:style="{ … }"` sets
them, the element's other declarations kept (#1957).
With `once`, `value` is the value itself, written once with no effect (#1270); with a group, the
binding is added to it (#1275).

## `bindText`

```ts
import { bindText } from '@pdxui/core';

function bindText(anchor: ChildNode, value: () => unknown, group: BindGroup): void
```

`{{ expr }}` the compiler knows is text — a string, number or boolean prop, a literal, a template
string (#1275) — added to a block's group: its text is put in place of `anchor`, the empty marker the
static markup holds there, and then written to that text node. As `bindInterpolation` renders a
primitive: null, undefined and false are the empty text, which replaces the marker too. An interpolation
that may render nodes keeps `bindInterpolation`, whose value is re-read only when what IT reads
changes: in a group, an unrelated change would build its nodes again.

## `bindTwoWay`

```ts
import { bindTwoWay } from '@pdxui/core';

function bindTwoWay(el: Element, descriptor: string, value: TemplateValue): void
```

Two-way binding: `::value`, `::checked`, with the modifiers `.lazy`, `.trim`, `.number` and
`.debounce(ms)`, of a signal or of the general form `{ get, set }` (#126, see ./two-way-value).

The inline build calls this too, so the two builds listen the same way: a component through its
model's event (#124) — with `.lazy`, the native `change` its inner input bubbles to the host, the
commit (#479); a prop that is not a model, one way (#125) — a `<select>` and a checkbox through
`change`. The inline path had its own copy that listened to `input` on
everything, and `::value` was one-way on a component in a production build (#97).

## `bindUrl`

```ts
import { bindUrl } from '@pdxui/core';

function bindUrl(el: Element, attr: string, prop: string | null, value: () => unknown, group?: BindGroup): void
function bindUrl(el: Element, attr: string, prop: string | null, value: unknown, once: 1): void
```

`:href`, `:src`, `:action`, `:formaction`, `:poster`, `:xlink:href` (#1346): the value goes through
`sanitizeBoundUrl` first, and a refused or null value removes the attribute, so a `javascript:` URL
never becomes a live link. Written out, each one was its own effect of about 120 bytes gzip.

`prop` is the property the URL is written to: a component's prop (assigned before its upgrade, as
`assignBoundProperty` does) or a plain element's own property (`href` on an &lt;a>). A plain element
that does not have it, and `null` for a name that is only an attribute (`xlink:href`, SVG), write
the attribute. With `once`, `value` is the value itself, written once with no effect (#1270); with a
group, the binding is added to it (#1275).

## `blockAnimation`

```ts
import { blockAnimation } from '@pdxui/core';

const blockAnimation: BlockAnimation
```

The animation a conditional block with transitions is given.

## `cancelPrefetches`

```ts
import { cancelPrefetches } from '@pdxui/core';

function cancelPrefetches(except?: string): string[]
```

Drop every queued prefetch except `except`'s. What is running finishes. Returns the keys dropped,
so their owner can forget them and queue them again later.

## `captureRect`

```ts
import { captureRect } from '@pdxui/core';

function captureRect(el: HTMLElement): DOMRect
```

Animate an element from one position/size to another (FLIP technique).
Used for: list reorder, modal open from card, page transitions.

```
const first = captureRect(sourceEl);
// ... DOM changes (move element, change route) ...
animateSharedElement(targetEl, first, { duration: 400 });
```

## `checkNode`

```ts
import { checkNode } from '@pdxui/core';

function checkNode(node: Node | null, tag: string): Element
```

`node`, which must be the element `tag`: what the walk reaches is what the template binds.

## `classText`

```ts
import { classText } from '@pdxui/core';

function classText(value: unknown): string
```

The class text of a bound value: a string as it is, an object its truthy keys, null, undefined and false none.

## `clearBoundProperty`

```ts
import { clearBoundProperty } from '@pdxui/core';

function clearBoundProperty(el: Element, attr: string, prop: string): void
```

A bound value went to null or undefined on a PLAIN element's property `prop`, bound as `attr`.
What "no value" means follows the type the property holds, as Vue's `patchDOMProp` does:

- boolean (`checked`, `disabled`) → false;
- string (`value`, `textContent`, `title`) → '' and the attribute goes. Removing the attribute
  alone leaves live state on screen: a field's `value` and a node's text are not their attribute;
- anything else — a number (`maxLength`, `tabIndex`), an object (`style`) → the attribute goes, and
  nothing is assigned: `maxLength = null` coerces to 0, a field that takes no characters, and
  `style = null` does not clear the inline style everywhere (happy-dom keeps it).

The inline build calls this too, so both builds clear a property the same way.

## `clickOutside`

```ts
import { clickOutside } from '@pdxui/core';

const clickOutside: Attachment<((event: Event) => void) | undefined>
```

`attach:clickOutside="close"` — call the handler for a press (`pointerdown`) anywhere outside the
element, with the event. Inside it, nothing happens.

## `createVirtualizer`

```ts
import { createVirtualizer } from '@pdxui/core';

function createVirtualizer(options: VirtualizerOptions): VirtualizerReturn
```

Render only the rows that are on screen: given a count and a size estimate, it returns the window
to draw and the total height to reserve.

`estimateSize` may be wrong — `measureElement` corrects it from the DOM as rows render, and keeps
observing each row it measured, which is what makes variable-height content work without
measuring everything up front. A row above the viewport that changes size moves the scroll
position with it, and `scrollTo` corrects itself once the rows it lands on are measured.

`overscan` (3) is how many rows to draw beyond the viewport: too few and fast scrolling shows
blank space, too many and the saving disappears.

## `declaredSnippet`

```ts
import { declaredSnippet } from '@pdxui/core';

function declaredSnippet(ctx: object, name: string, args: (scope: Record<string, unknown>) => readonly unknown[]): SlotFunction | undefined
```

The parent's snippet for the declared slot `name`, as the `SlotFunction` the component calls with a
scope object, the arguments taken from it by `args` (#492). Undefined when the parent gave none.
Every component of the library reads its snippets with it. Read where the component draws, so a
snippet set after mount is the one drawn.

## `defer`

```ts
import { defer } from '@pdxui/core';

function defer(options: DeferOptions, loadFn: (() => Promise<unknown>) | null, renderFn: (module?: unknown) => Node | DocumentFragment): DocumentFragment
```

Lazy-load content when trigger conditions are met.

Usage:
  ${defer({
    trigger: 'viewport | idle(2000)',
    placeholder: () => html`<div class="skeleton">...</div>`,
    loading: () => html`<spinner/>`,
  }, () => import('./heavy-chart.js'), (mod) => html`<heavy-chart/>`)}

Simple usage (no dynamic import):
  ${defer({ trigger: 'viewport' },
    null,
    () => html`<div class="heavy">Loaded!</div>`)}

## `deferCode`

```ts
import { deferCode } from '@pdxui/core';

function deferCode(load: () => Promise<unknown>): DeferCode
```

`load`, run at most once until it fails, and known to have arrived once it has.

## `deferWhen`

```ts
import { deferWhen } from '@pdxui/core';

function deferWhen(when: () => unknown, code: DeferCode | null, render: () => Node | DocumentFragment): DocumentFragment
```

A block that renders `render()` before its end marker the first time `when()` is truthy, once `code`
— the block's components, or null when it has none — has arrived.

## `delegate`

```ts
import { delegate } from '@pdxui/core';

function delegate(host: Element, el: Element, type: string, handler: (event: Event, scope?: unknown) => void, scope?: unknown): void
```

Store `handler` for events of `type` on `el`, an element `host` rendered, and make sure `host`
listens to `type` once. With a `scope`, the handler is called with it after the event: a row's
handler, shared by every row, reads the row from it (#375).

## `dynamic`

```ts
import { dynamic } from '@pdxui/core';

function dynamic(tagFn: () => string, propsFn?: (() => Record<string, unknown>) | null, options?: DynamicOptions): DocumentFragment
```

Dynamically render a component by tag name with enhanced features.
Reactively creates/destroys/caches elements when the tag changes.

@param tagFn - Reactive function returning component tag name
@param propsFn - Optional reactive function returning props to pass
@param options - Keep-alive, transitions, lazy loading options

## `each`

```ts
import { each } from '@pdxui/core';

function each<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: T, index: number) => Node, options?: TransitionOptions): DocumentFragment
```

Keyed list rendering with string key support.
Thin wrapper over repeat() with friendlier API.

Usage:
  ${each(() => items(), 'id', (item) => html`<div>${item.name}</div>`)}
  ${each(() => items(), (item) => item.id, (item) => html`<div>${item.name}</div>`)}

## `eachDestructured`

```ts
import { eachDestructured } from '@pdxui/core';

function eachDestructured<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: T, index: number) => Node, options?: TransitionOptions, empty?: ListEmpty): DocumentFragment
```

{@link each}, as a destructured `@for` — `@for (rows as { id, label }; track id)` — compiles to:
a large append renders in slices, as a plain `@for`'s `eachRow` does (#242, #398). A hand-written
`each()` keeps the single pass, because its caller may read the DOM right after the write, and so
does a `@for … @sync`: {@link eachDestructuredSync}.

## `eachDestructuredSync`

```ts
import { eachDestructuredSync } from '@pdxui/core';

function eachDestructuredSync<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: T, index: number) => Node, options?: TransitionOptions, empty?: ListEmpty): DocumentFragment
```

{@link eachDestructured} for a `@for … @sync`: every row in the task that wrote the list, however
many. A function of its own, so that a bundle whose lists are all `@sync` carries no slicing code.

## `eachRow`

```ts
import { eachRow } from '@pdxui/core';

function eachRow<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: () => T, index: () => number) => Node, options?: TransitionOptions, empty?: ListEmpty): DocumentFragment
```

Keyed list whose rows see their CURRENT item — what `@for` compiles to.

Like {@link each}, but `renderFn` receives getters: `item()` and `index()`. A row reused for the
same key keeps its DOM node, and its getters move to the new object and position, so an immutable
update (`rows.map(r => r.id === id ? { ...r, done: true } : r)`) reaches the row's bindings. With
`each()` the row's closures keep the object it was created with. Read the getters
inside a binding (`${() => item().name}`) — a read while the row is built is a snapshot.

## `eachRowSync`

```ts
import { eachRowSync } from '@pdxui/core';

function eachRowSync<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: () => T, index: () => number) => Node, options?: TransitionOptions, empty?: ListEmpty): DocumentFragment
```

{@link eachRow} for a `@for … @sync`: every row in the task that wrote the list, and no slicing code.

## `eachStatic`

```ts
import { eachStatic } from '@pdxui/core';

function eachStatic<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: () => T, index: () => number) => Node, options?: TransitionOptions, empty?: ListEmpty, rows?: RepeatOptions['rows']): DocumentFragment
```

{@link eachRow} with static rows (#1233) and value rows (#1237): what `@for` compiles to when the row
reads its item as a value — never its index, no two-way binding. Each row's getter answers the item
it holds, with no item signal. A value row keeps its effects: a kept key whose item is replaced has
the new item written to the row and those effects run again on it, its nodes kept. A static row, its
bindings written once, or a row with a block inside, is built again in its place instead.

## `eachStaticSync`

```ts
import { eachStaticSync } from '@pdxui/core';

function eachStaticSync<T>(items: () => T[], key: string | ((item: T, index: number) => unknown), renderFn: (item: () => T, index: () => number) => Node, options?: TransitionOptions, empty?: ListEmpty, rows?: RepeatOptions['rows']): DocumentFragment
```

{@link eachStatic} for a `@for … @sync`: every row in the task that wrote the list, and no slicing code.

## `eachVirtual`

```ts
import { eachVirtual } from '@pdxui/core';

function eachVirtual<T>(items: () => T[] | PagedSource<T> | null | undefined, key: string | ((item: T, index: number) => unknown), render: ((item: T, index: number) => Node) | ((item: () => T, index: () => number) => Node), options: VirtualListOptions = {}): DocumentFragment
```

Render a keyed list virtually inside the element it is placed in. Returns the nodes to place: two
markers, and between them the spacers and the rows of the window.

## `easings`

```ts
import { easings } from '@pdxui/core';

const easings
```

The easing curves `tween()` accepts, as plain `(t: number) => number` on 0..1.

Prefer an `easeOut*` for anything the user triggered: it moves fastest at the start, so the
interface feels like it responded immediately. `easeInOut*` suits something moving on its own,
`linear` suits a progress bar and almost nothing else.

Any function of the same shape works — this is a convenience set, not a closed list.

## `enter`

```ts
import { enter } from '@pdxui/core';

function enter(node: Node, animation?: string): Promise<void>
```

Apply enter transition to a node. Adds CSS classes, waits for transition, removes classes.
Returns a Promise that resolves when the transition completes.

## `errorBoundary`

```ts
import { errorBoundary } from '@pdxui/core';

function errorBoundary(contentFn: () => Node | DocumentFragment, fallbackFn: (error: Error, retry: () => void) => Node | DocumentFragment, options?: ErrorBoundaryOptions): DocumentFragment
```

Wrap content in an error boundary. If the content function or any of its
reactive effects throw, the fallback is rendered instead.

@param contentFn — function that renders the content
@param fallbackFn — function that renders the fallback (receives error + retry fn)
@param options — optional: maxRetries, autoRetry, retryDelay, onError callback

## `exit`

```ts
import { exit } from '@pdxui/core';

function exit(node: Node, animation?: string): Promise<void>
```

Apply exit transition to a node. Adds CSS classes, waits for transition, then removes the node.
Returns a Promise that resolves when the node is removed.

## `flipAnimate`

```ts
import { flipAnimate } from '@pdxui/core';

function flipAnimate(oldPositions: Map<Element, Rect>, nodes: Node[], duration = 300): void
```

FLIP animate elements that changed position after a DOM mutation.
Compares old positions to new positions and animates the delta.

@param oldPositions - Map from recordPositions() before mutation
@param nodes - Current nodes after mutation
@param duration - Animation duration in ms (default 300)

## `html`

```ts
import { html } from '@pdxui/core';

function html(strings: TemplateStringsArray, ...values: TemplateValue[]): DocumentFragment
```

Tagged template literal that produces reactive DOM. It needs a DOM: where there is none it throws,
naming the call, instead of returning something that is not a fragment. Module evaluation never
calls it, so a module that uses it still imports.

## `hydrateOn`

```ts
import { hydrateOn } from '@pdxui/core';

function hydrateOn(options: HydrateOnOptions, renderFn: () => Node | DocumentFragment): DocumentFragment
```

The content `renderFn` makes, taken over when a trigger in `options` fires if the page was generated.

## `hydrationRange`

```ts
import { hydrationRange } from '@pdxui/core';

function hydrationRange(): HydrationRange | null
```

The range a compiled block is to take over, or null when it builds its markup: outside a hydration,
or inside one where nothing handed it a range (a block the client renders afresh).

## `injectTransitionCSS`

```ts
import { injectTransitionCSS } from '@pdxui/core';

function injectTransitionCSS(): void
```

Inject the stylesheet the built-in transitions need (fade, slide, scale, collapse), once.

Idempotent and SSR-safe: repeated calls do nothing and it is a no-op without a `document`. Call it
only if you use the transition class names WITHOUT `@pdxui/design`, which already ships them —
otherwise you get the same rules twice.

## `insert`

```ts
import { insert } from '@pdxui/core';

function insert(parent: Node, node: Node, before?: Node | null): void
```

Insert a node before a marker, or append to parent.

## `installCompiledHydration`

```ts
import { installCompiledHydration } from '@pdxui/core/hydrate';

function installCompiledHydration(): void
```

Hydrate pre-rendered components from now on, taking over only the kinds of block the modules
register: what `pdx({ hydrate: true })` calls, each of its modules registering the blocks its
template uses, so an app carries the adoption of no block it does not have (#1595).

## `installHydration`

```ts
import { installHydration } from '@pdxui/core/hydrate';

function installHydration(): void
```

Hydrate pre-rendered components from now on, instead of rendering them over their markup — with
every kind of helper block taken over: for a page whose components the compiler did not write.

## `installServerDom`

```ts
import { installServerDom } from '@pdxui/core/server-dom';

function installServerDom(): void
```

Install the server DOM as globals, each only where the environment has none: Node's own `Event`,
`EventTarget` and `CustomEvent` are kept. Call it before importing the app's modules. Idempotent.

## `interpolationText`

```ts
import { interpolationText } from '@pdxui/core';

function interpolationText(value: unknown): string
```

The text a value renders as when it is interpolated: `null`, `undefined` and `false` are empty text,
so `{{ user?.name }}` and `{{ busy && 'Saving…' }}` print nothing rather than a word; anything else
is `String(value)`, `0` included.

The inline build writes its text nodes through this too, so a page reads the same in dev and in a
production build: a plain `String(value)` would show `null` and `false`.

## `keyframes`

```ts
import { keyframes } from '@pdxui/core';

function keyframes(name: string, frames: Keyframe[], options?: KeyframeAnimationOptions): AnimationConfig
```

Define a reusable keyframe animation.

Usage:
  const bounce = keyframes('bounce', [
    { offset: 0, transform: 'translateY(0)' },
    { offset: 0.5, transform: 'translateY(-20px)' },
    { offset: 1, transform: 'translateY(0)' },
  ], { duration: 500, easing: 'ease-out' });

## `listAnimation`

```ts
import { listAnimation } from '@pdxui/core';

const listAnimation: ListAnimation
```

The animation a list with transitions is given.

## `listEmpty`

```ts
import { listEmpty } from '@pdxui/core';

function listEmpty(render: () => Node): ListEmpty
```

The `@empty` a compiled `@for … @empty` hands its list: `render` shown while the list has no row.

## `listenHydrated`

```ts
import { listenHydrated } from '@pdxui/core/hydrate';

function listenHydrated(node: Node, type: string, handler: EventListener, options?: AddEventListenerOptions): EventListener
```

Register a template listener. Return the actual listener for hosts that unbind on disposal.

## `marker`

```ts
import { marker } from '@pdxui/core';

function marker(label?: string): Comment
```

Create a comment marker for conditional/list boundaries.

## `match`

```ts
import { match } from '@pdxui/core';

function match<T extends string | number>(value: () => T, cases: Record<string, () => Node | DocumentFragment> & { _?: () => Node | DocumentFragment }): DocumentFragment
```

Switch/case rendering. Reactively renders the matching case.
Use `_` key as default/fallback case.

Usage:
  ${match(() => status(), {
      active: () => html`<span class="green">Active</span>`,
      inactive: () => html`<span class="red">Inactive</span>`,
      _: () => html`<span>Unknown</span>`,
  })}

## `motion`

```ts
import { motion } from '@pdxui/core';

const motion: Attachment<Motion | false | null | undefined>
```

Attach to any element with attach:motion. A new value or unmount interrupts playback.

## `offerPart`

```ts
import { offerPart } from '@pdxui/core';

function offerPart(marker: Node): void
```

Offer what the server wrote in the value's place `marker` to the next compiled block that starts: a
block built before the helper that places it is called — `show()`'s content — takes it over. Outside a
hydration, or for a marker that is no value's place, nothing.

## `pages`

```ts
import { pages } from '@pdxui/core';

function pages<K extends string>(activePage: () => K, pageMap: Record<K, () => Node | DocumentFragment>): DocumentFragment
```

Render one page at a time, caching previous pages (keep-alive).
Pages are created lazily on first visit and hidden (not destroyed) when inactive.

@param activePage - Reactive function returning the current page key.
@param pageMap - Map of page key → render function.
@returns DocumentFragment with all cached pages (only active one is visible).

## `parallax`

```ts
import { parallax } from '@pdxui/core';

const parallax: Attachment<number | ParallaxOptions | false | null | undefined>
```

Attach to each decorative child. A false or null binding disables its motion.

## `partText`

```ts
import { partText } from '@pdxui/core';

function partText(open: Node | null): Text
```

An interpolation's place, `open`, as the text node the client binds: the text the server wrote, or
an empty one where it wrote none. The markers go. A place that holds more than a text — a template
the value returned — is emptied: the binding renders it, as a mount does.

## `placePart`

```ts
import { placePart } from '@pdxui/core';

function placePart(marker: ChildNode, block: Node): void
```

Put a block where its anchor `marker` is: in a mount, in its place; while hydrating, `marker` is the
open of the value's place the server wrote, and the block takes over what is in it (hydrate/adopt.ts).

## `playKeyframes`

```ts
import { playKeyframes } from '@pdxui/core';

function playKeyframes(el: HTMLElement, config: AnimationConfig): Promise<void>
```

Play a keyframe animation on an element. Returns a Promise.
Used by enter()/exit() when they receive an AnimationConfig instead of a string.

## `portal`

```ts
import { portal } from '@pdxui/core';

function portal(contentFn: () => Node | DocumentFragment, target: string | Element, options?: PortalOptions): DocumentFragment
```

Render content into a different part of the document, while it stays owned by the component that
declared it.

For anything that must escape an ancestor's `overflow: hidden`, `transform` or stacking context —
a dropdown inside a scrolling panel, a modal inside a card. The content is created here, so its
effects are disposed with this subtree even though the nodes live elsewhere; that ownership is the
reason to use this rather than `document.body.appendChild`.

`enter`/`exit` name CSS classes for the transitions.

## `projectedNode`

```ts
import { projectedNode } from '@pdxui/core';

function projectedNode(host: Element, slot: string, inGroup: number, inAll: number): Node | null
```

A child the template gives the component `host`: where its slot put it in the server's markup — the
`inGroup`-th node of the region of slot `slot`, or the `inAll`-th of the light DOM of a component the
server could not render. A host that is not a pre-rendered component has its children in place.

## `queuePrefetch`

```ts
import { queuePrefetch } from '@pdxui/core';

function queuePrefetch(key: string, load: () => Promise<unknown>): boolean
```

Queue a prefetch under `key` (a route pattern, a deferred block). Returns whether it was queued:
false when the same key is already queued or running.

## `recordPositions`

```ts
import { recordPositions } from '@pdxui/core';

function recordPositions(nodes: Node[]): Map<Element, Rect>
```

Record positions of elements before a DOM mutation.
Returns a map of element → bounding rect.

## `registerServerElement`

```ts
import { registerServerElement } from '@pdxui/core/server';

function registerServerElement(tag: string, render: (attributes: ReadonlyMap<string, string | null>) => ServerRender): void
```

Render `tag` — a custom element that is not a component — to a string with `render`, given the
attributes its template wrote. Without one, it renders as a plain element with its template's children.

## `releaseProjected`

```ts
import { releaseProjected } from '@pdxui/core';

function releaseProjected(host: Element, slot: string): void
```

The template gives the component `host` children for slot `slot`, and binds none of them: the
parent's walk is through that region without reaching into it, so it says so — or the region's
markers would wait for it forever (#1625). A host that is not a pre-rendered component has no region.

## `remove`

```ts
import { remove } from '@pdxui/core';

function remove(node: Node): void
```

Remove a node from its parent.

## `renderSnippet`

```ts
import { renderSnippet } from '@pdxui/core';

function renderSnippet(source: () => unknown, args: () => readonly unknown[], fallback?: (() => Node | null) | null): DocumentFragment
```

Render the snippet `source()` returns, called with `args()`, between two markers: again whenever the
function or an argument changes, and `fallback` (the optional slot's `@else`) or nothing while there
is no function. The snippet's own effects and bindings belong to this render, not to the code that
wrote the snippet: they are disposed when it renders again and when the block around it goes.

## `renderToString`

```ts
import { renderToString } from '@pdxui/core/server';

function renderToString(fn: () => unknown, i18n?: ServerI18n): string
```

Render what `fn` returns — an html`` template, typically — to a string.

## `renderToStringWithReport`

```ts
import { renderToStringWithReport } from '@pdxui/core/server';

function renderToStringWithReport(fn: () => unknown, i18n?: ServerI18n): { html: string; skipped: SkippedComponent[]; head: ServerHead; tags: string[] }
```

Render the page and report its head, distinct component tags and any empty hosts with their reasons.

## `repeat`

```ts
import { repeat } from '@pdxui/core';

function repeat<T>(items: (() => T[]), keyFn: (item: T, index: number) => unknown, renderFn: (item: T, index: number) => Node, options?: RepeatOptions): DocumentFragment
```

Renders a reactive list with keyed reconciliation.

@param items - Signal or function returning the array
@param keyFn - Extracts a unique key from each item
@param renderFn - Creates DOM for a single item
@param options - Transition options (enter, exit, move)
@returns A DocumentFragment with a start/end marker; updates automatically

## `repeatWithSlot`

```ts
import { repeatWithSlot } from '@pdxui/core';

function repeatWithSlot<T>(items: () => T[], keyFn: (item: T, index: number) => unknown, slotFn: SlotFunction | undefined | null, renderFn: ((item: T, index: number) => Node) | null, defaultFn: (item: T, index: number) => Node, scopeMapper?: (item: T, index: number) => Record<string, unknown>, options?: RepeatOptions): DocumentFragment
```

Renders a reactive keyed list using the best available renderer.

Priority: slot template (declarative) > render callback (imperative) > default.
The slot function is called once per item inside repeat()'s reconciliation —
it does NOT create a separate effect per item.

@param items - Signal or getter returning the array
@param keyFn - Unique key extractor per item
@param slotFn - The parent's snippet, as `declaredSnippet` gives it
@param renderFn - Imperative render callback prop (backward compat)
@param defaultFn - Built-in default renderer
@param scopeMapper - Converts (item, index) to the slot scope object
@param options - Transition options for enter/exit/move animations

## `rowSelections`

```ts
import { rowSelections } from '@pdxui/core';

function rowSelections(selections: RowSelection[]): (rows: () => readonly MappedItem<unknown>[]) => void
```

The option of a list whose rows carry selection sites: the list follows each source with one effect,
and on a change writes the sites of the row it left and of the row it reached. The rows are found by
their key among the list's own — no row registers itself, so none has anything to let go of when it
is removed — and the effect belongs to the scope the list is rendered in, and ends with it. Only this
list's sites are written: an element inside a row may carry another list's.

## `selectRow`

```ts
import { selectRow } from '@pdxui/core';

function selectRow(el: Element, site: SelectionSite, key: unknown, source: () => unknown, idle?: boolean): void
```

In a row keyed `key`: `el` shows whether `source` is that key. Written now, by `site`, and again by
the row's list when the selection reaches or leaves the row ({@link rowSelections}). The read of
`source` subscribes nothing, wherever the row is built.

`idle`: the compiler knows the site does nothing to a row just built that is not selected — it adds
classes the markup does not have — so it is written only for the selected row. A list of 1,000 rows
otherwise asked each for its class list to remove a class none of them had.

## `serverElement`

```ts
import { serverElement } from '@pdxui/core/server';

function serverElement(tag: string, attributes: Readonly<Record<string, string>> = {}, props: Readonly<Record<string, unknown>> = {}, inner: unknown = null): ServerElement
```

An element by its tag, rendered to a string: what a helper, or an element's server render, creates.

## `setProp`

```ts
import { setProp } from '@pdxui/core';

function setProp(el: Element, key: string, value: unknown): void
```

Set a property or attribute on an element. Handles special cases (events, boolean attrs, style, class).

## `show`

```ts
import { show } from '@pdxui/core';

function show(condition: () => boolean, content: Node | DocumentFragment): DocumentFragment
```

Show/hide without removing from DOM. Toggles display:none.
Unlike when(), preserves element state (scroll, canvas, form values).

Usage:
  ${show(() => isVisible(), html`<div class="panel">...</div>`)}

## `skipNode`

```ts
import { skipNode } from '@pdxui/core';

function skipNode(node: Node | null): Node | null
```

The node after `node` in the client's static markup: a value's place counts as one node, and so does
what a `<slot>` received, which the server wrote in the slot's place.

## `spring`

```ts
import { spring } from '@pdxui/core';

function spring(config?: SpringConfig): string
```

Generate a CSS `linear()` easing string that approximates spring physics.
Uses CSS `linear()` (Baseline 2024) with sampled spring simulation.

Usage:
  const ease = spring({ stiffness: 300, damping: 20 });
  element.style.transitionTimingFunction = ease;
  // → "linear(0, 0.042, 0.158, 0.336, ...)"

@returns CSS easing string for use in transition-timing-function

## `staticBlock`

```ts
import { staticBlock } from '@pdxui/core';

function staticBlock(build: (frag: DocumentFragment, doc: Document) => void, imported = false): () => DocumentFragment
```

The static markup of one block of a compiled template — the root, an `@if` branch, an `@for` row —
built once and copied per render. Emitted by the compiler: `build` appends the block's static nodes
to the fragment it is handed, creating them with the document it is handed.

The markup is built on the first call, not at import (#93), into a `<template>`'s content: that
document has no custom-element registry and loads nothing, so no component constructor runs and no
image is fetched while it is built.

Each call clones it, and the page adopts the copy when it is inserted, as `html```'s copies are: a
component in it is upgraded then, and a property a binding set before is taken over by a PDX
component at its upgrade (#1296). `imported` copies with `importNode` instead, which upgrades the
components in the copy before the bindings run, as `createElement` did: the compiler asks for it when
the block holds an element that is not PDX's, whose definition may not take over such a property.

## `staticMarkup`

```ts
import { staticMarkup } from '@pdxui/core';

function staticMarkup(html: string): (frag: DocumentFragment, doc: Document) => void
```

A block's static markup written as HTML (#369): the builder `staticBlock` runs. Far shorter than
one DOM call per node, and the compiler emits it only for a block the HTML parser keeps exactly as
its own tree. Parsed once, in the inert document `staticBlock` builds in.

An empty comment `<!---->` stands for an empty text node — an anchor the render binds, which no
parse can produce — and is replaced by one. A comment the markup really holds is never empty.

## `takePrefetch`

```ts
import { takePrefetch } from '@pdxui/core';

function takePrefetch(key: string): Promise<unknown> | undefined
```

The prefetch a navigation needs, handed over: a queued one starts at once, as an urgent load; a
running one is returned as it is, for the navigation to await rather than start a second load.
Undefined when there is none, and the navigation loads on its own.

## `templatePipe`

```ts
import { templatePipe } from '@pdxui/core';

function pipe<T>(value: T, ...transforms: ((v: any) => any)[]): unknown
```

Value transformation chain. Applies transforms left-to-right.

Usage:
  ${pipe(item.price, currency, compact)}
  :text=${() => pipe(name(), uppercase, truncate(20))}

## `text`

```ts
import { text } from '@pdxui/core';

function text(value: string): Text
```

Create a text node. SSR returns null-safe stub.

## `trackUrgentLoad`

```ts
import { trackUrgentLoad } from '@pdxui/core';

function trackUrgentLoad<T>(load: Promise<T>): Promise<T>
```

A load the visitor is waiting for: while it is in flight, no queued prefetch starts. It is never
queued itself. Returns the same promise.

## `trapFocus`

```ts
import { trapFocus } from '@pdxui/core';

const trapFocus: Attachment
```

`attach:trapFocus` — keep Tab inside the element and hide what is beside it from screen readers
(core's `focusTrap`), from the moment it is in the document until its scope is disposed, which
gives focus back to where it was.

## `tween`

```ts
import { tween } from '@pdxui/core';

function tween(target: () => number, config?: TweenConfig): TweenSignal
```

Animate a numeric signal smoothly between values.
When the target signal changes, the tween interpolates over duration.

Usage:
  const target = signal(0);
  const smooth = tween(() => target());
  target.set(100); // smooth animates 0→100 over 300ms

  effect(() => {
    element.style.transform = `translateX(${smooth()}px)`;
  });

## `tweenMulti`

```ts
import { tweenMulti } from '@pdxui/core';

function tweenMulti<K extends string>(targets: Record<K, () => number>, config?: TweenConfig): TweenMultiSignal<K>
```

Animate multiple numeric values simultaneously.

Usage:
  const pos = tweenMulti({ x: () => targetX(), y: () => targetY() }, { duration: 500 });
  effect(() => {
    const { x, y } = pos();
    el.style.transform = `translate(${x}px, ${y}px)`;
  });

## `useAdoption`

```ts
import { useAdoption } from '@pdxui/core/hydrate';

function useAdoption(...adoptions: BlockAdoption[]): void
```

Take over the kinds of block `adoptions` name from now on. A module compiled to hydrate calls it.

## `useScrollAnimation`

```ts
import { useScrollAnimation } from '@pdxui/core';

function useScrollAnimation(el: () => HTMLElement | null, options?: ScrollAnimationOptions): ScrollAnimationReturn
```

Reveal-on-scroll: toggles a class when an element enters the viewport, and reports the
intersection ratio.

Uses IntersectionObserver, so it costs nothing per frame — unlike a scroll listener, which is the
usual way this gets written. `once: true` stops observing after the first entry, which is what a
one-shot reveal wants; leaving it false re-triggers on the way back.

Respect `prefers-reduced-motion` in the CSS the class drives: this only adds the class.

## `when`

```ts
import { when } from '@pdxui/core';

function when(condition: () => boolean, thenFn: () => Node | DocumentFragment, elseFn?: (() => Node | DocumentFragment | null) | null, options?: TransitionOptions): DocumentFragment
```

Conditional rendering. Reactively shows thenFn or elseFn based on condition.
Supports enter/exit transitions when TransitionOptions are provided: the hand-written entry, which
gives them `blockAnimation` itself (#1259). What the compiler emits for `@if` is `whenBlock`.

Usage:
  ${when(() => isOpen(), () => html`<span>Open!</span>`)}
  ${when(() => isOpen(), () => html`<span>Yes</span>`, () => html`<span>No</span>`,
         { enter: 'fade-in', exit: 'fade-out' })}

## `whenBlock`

```ts
import { whenBlock } from '@pdxui/core';

function whenBlock(condition: () => boolean, thenFn: () => Node | DocumentFragment, elseFn?: (() => Node | DocumentFragment | null) | null, options?: TransitionOptions): DocumentFragment
```

Conditional rendering as the compiler emits it for `@if` (#1259): its transitions run with the
animation its options name, `block`, which the compiler names for an `@if` that declares one. With
none, its branches are placed and removed as they are, and this module brings in no animation code.

## `whenChain`

```ts
import { whenChain } from '@pdxui/core';

function whenChain(select: () => number, branches: ReadonlyArray<(() => Node | DocumentFragment | null) | null>): DocumentFragment
```

Render the branch `select()` picks — `branches[select()]`, or nothing for an index without one —
between two markers, and rebuild it only when the pick changes. What a transition-less
`@if` / `@else if` / `@else` chain compiles to.
