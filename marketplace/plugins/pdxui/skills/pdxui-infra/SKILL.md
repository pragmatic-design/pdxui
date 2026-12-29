---
name: pdxui-infra
description: "PDX infrastructure for .pdx apps. Use pdx-provide and pdx-error-boundary or find shared services for motion, gestures, drag and drop, commands, shortcuts, audio, offline data, transfer, permissions, focus, selection, overlays, tours and streaming."
---

# UI · Infrastructure

> Provider, error boundary, plumbing.  (2 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

For behavior shared by several controls, use the [service guide](../pdxui-data-layer/references/composables.md#shared-services).
It maps each problem to a component or service and a runnable demo.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-error-boundary>`](references/pdx-error-boundary.md) — Catch and recover from render errors.
- [`<pdx-provide>`](references/pdx-provide.md) — Provide context to a subtree.
