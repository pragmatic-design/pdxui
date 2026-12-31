---
title: Reactivity
description: PDX's mental model — signals, derived, effects, and why.
order: 2
---

# Reactivity: the mental model

The hard part of a UI isn't drawing it once: it's **keeping it in sync** with the data as it
changes. When the user clicks, a response comes back from the server, a timer fires — something in
the state changes, and the DOM has to update to match. Without a system, you do it by hand: you
update the variable *and* remember to update every spot in the DOM that shows it. Miss one → bug.

PDX solves this with **signals**. The idea in one sentence:

> A signal is a value that **knows who's reading it**. When it changes, it notifies exactly those
> readers — and only those.

No Virtual DOM, no "re-render everything and diff". You change a signal, and only the piece of DOM
that actually depends on it updates.

## A counter, step by step

Let's start minimal. You declare state with `$signal`:

```pdx
let count = $signal(0);
```

`count` is now not a normal variable: it's a signal holding `0`. In the template you read it like
any value:

<div data-pdx-example="Counter.pdx">

```pdx
<template>
  <p>You clicked {{ count }} times</p>
  <pdx-button @click="inc">+1</pdx-button>
</template>
<script>
let count = $signal(0);
function inc() { count++; }
</script>
```

</div>

And you update it like any variable:

```pdx
let count = $signal(0);
function inc() { count++; }
```

Here's the compiler's magic. You write `count++`; the compiler rewrites it to
`__count.set(v => v + 1)`. And that `{{ count }}` in the template becomes a *subscription*: when you
call `set`, the signal notifies that very text node, which rewrites itself.

**Why it matters:** you declared no dependencies and called no "render". You wrote code that looks
normal, and the compiler generated the wiring. This is the principle behind all of PDX: *you declare
the intent, the compiler writes the connection.*

## $derived — values that depend on other values

Often a value isn't "first-hand" but **derives** from others. The classic mistake is recomputing it
by hand and keeping it in sync. With `$derived` you declare it once:

```pdx
let count = $signal(0);
const doubled = $derived(count * 2);
```

`doubled` **recomputes itself** whenever `count` changes — and *only* when needed. You never update
it: it's always, by definition, `count * 2`. You read it in the template like a signal:
`{{ doubled }}`.

Two guarantees that take worries off your plate:
- It's **lazy**: if nobody reads it, it doesn't compute.
- It's **glitch-free**: within a single update it's never computed twice, and you never see an
  inconsistent intermediate state.

Rule of thumb: **if a value can be expressed in terms of others, it's a `$derived`** — not a second
`$signal` you try to keep aligned.

## effect — when you need to "leave" the UI

`$signal` and `$derived` describe *data*. But sometimes you must perform an **action** when data
changes: write to `localStorage`, log, kick off a request, touch the DOM by hand. That's the job of
`effect`:

```pdx
import { effect } from '@pdxui/core';

let count = $signal(0);
effect(() => {
  console.log('count changed:', count);
});
```

The effect runs once immediately, and **re-runs whenever a signal it read changes**. You don't
declare dependencies — reading `count` inside the effect *is* the subscription.

If the effect creates something to clean up (a timer, a listener), return a cleanup function: it
runs before every re-run and on teardown.

```pdx
let count = $signal(0);
effect(() => {
  const id = setInterval(() => count++, 1000);
  return () => clearInterval(id);   // automatic cleanup
});
```

### Derived or effect? The rule

People mix them up. The distinction is sharp:

- Want **a value** to use in the UI? → `$derived`. (e.g. the cart total)
- Want **an action** on the outside world? → `effect`. (e.g. save the cart to `localStorage`)

A symptom of getting it wrong: if you find yourself writing a signal *inside* an effect to "compute"
a value, you almost certainly wanted a `$derived`.

## How an update flows

Start with `count = 0`. Each click runs `count++`. Follow the arrows from the signal to the three
places that read it.

<app-update-flow></app-update-flow>

- **Text** · The binding `{{ count }}` writes the new number to its text node.
- **Derived value** · The next read of `doubled` computes `count * 2`. The binding `{{ doubled }}` displays the result.
- **Effect** · The effect that reads `count` runs again. If it returned a cleanup function, that runs first.

The arrows show dependencies. They don't prescribe an execution order. The rest of the page stays
untouched because nothing else reads `count`.

## Let's build it together: live search

Save this example as `LiveSearch.pdx` and type `tea` to match both teas. Clear the field to see all three products. The input writes to
`query`, the list and its counter read `results`, and an effect logs searches of three or more
characters to the browser console.

<div data-pdx-example="LiveSearch.pdx">

```pdx
<template>
  <label>Search products <input type="search" ::value="query" /></label>
  <p aria-live="polite">Matches: {{ results.length }}</p>
  <ul>
    @for (results as product; track product.id) {
      <li>{{ product.name }}</li>
    }
  </ul>
</template>

<script>
import { effect } from '@pdxui/core';

const products = [
  { id: 1, name: 'Green tea' },
  { id: 2, name: 'Coffee' },
  { id: 3, name: 'Black tea' },
];
let query = $signal('');
const term = $derived(query.trim().toLowerCase());
const results = $derived(
  products.filter(product => product.name.toLowerCase().includes(term))
);

effect(() => {
  if (term.length >= 3) console.log('Search', term);
});
</script>
```

</div>

Try removing the effect. The list still filters and the count still updates. Both read the same
derived value, so neither needs a separate input handler.

## Common mistakes

- **Recomputing by hand instead of deriving.** `let total = a + b` won't update; `const total =
  $derived(a + b)` will.
- **Putting value logic in an effect.** Leads to duplicate, out-of-sync state: use `$derived`.
- **Forgetting cleanup.** Timers and listeners created in an effect must be closed in the return,
  otherwise they stay alive after teardown.

## In practice

| You want… | Use |
| --- | --- |
| state you change | `$signal` |
| a value computed from others | `$derived` |
| an action when something changes | `effect` |
| it to happen *less often*, or in a particular order | an [operator](/docs/signal-operators) |
| to follow something that is not a signal | a [bridge](/docs/signal-operators) |

With these three building blocks — and the compiler generating the wiring — you describe *what* must
be true, not *how* to update it. The rest of reactivity (watch, batch, ownership) is in
[Reactivity (API)](/docs/reactivity), but 90% of daily work lives here. One part of it you get for
free: the writes of a template event handler (`@click`, `@input`…) are batched, so an effect reading
them runs once, after the handler, never on a state half written.

The last two rows are the tenth: when the problem is about **time** — the search that fires on every
keystroke, the value you need the previous of, the request that must cancel the one before it — a
derived value cannot express it, and [Signal operators](/docs/signal-operators) is the page for that.
