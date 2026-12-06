---
name: pdxui-display
description: "PDX (@pdxui/ui) display atoms — button, button-group, copy-button, icon, badge, chip, avatar, divider, kbd, label, highlight, progress, meter, spinner, image, card, accordion, carousel — with props and events. Use when placing a basic visual element in a .pdx app."
---

# UI · Atoms & display

> Visual primitives and simple containers.  (20 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-accordion>`](references/pdx-accordion.md) — Expandable, collapsible sections.
- [`<pdx-avatar>`](references/pdx-avatar.md) — User image or initials, any size.
- [`<pdx-avatar-group>`](references/pdx-avatar-group.md) — Stacked avatars with an overflow count.
- [`<pdx-badge>`](references/pdx-badge.md) — A small count or status dot on anything.
- [`<pdx-button>`](references/pdx-button.md) — Clickable action — 9 variants, sizes, loading and icons.
- [`<pdx-button-group>`](references/pdx-button-group.md) — Joined buttons that read as one control.
- [`<pdx-card>`](references/pdx-card.md) — A surface for grouped content.
- [`<pdx-carousel>`](references/pdx-carousel.md) — A swipeable slideshow.
- [`<pdx-chip>`](references/pdx-chip.md) — Compact, optionally removable tag.
- [`<pdx-copy-button>`](references/pdx-copy-button.md) — Copy a value to the clipboard, with a copied state a screen reader hears.
- [`<pdx-divider>`](references/pdx-divider.md) — A plain or labeled separating line.
- [`<pdx-flag>`](references/pdx-flag.md) — A country's or region's flag, 4:3, drawn as an image from its own SVG: a page loads the flags it
shows, one small module each, not the set. Named by the region in the page's language, or hidden
from assistive technology when `decorative` (the name is said beside it). A region it has no flag
for draws nothing. The drawings are flag-icons' (MIT), taken by `scripts/gen-flags.mjs`.
- [`<pdx-highlight>`](references/pdx-highlight.md) — Mark the matches of a query in a text, case- and accent-insensitive.
- [`<pdx-icon>`](references/pdx-icon.md) — Crisp SVG icons from a shared set.
- [`<pdx-image>`](references/pdx-image.md) — Lazy, responsive image with placeholder.
- [`<pdx-kbd>`](references/pdx-kbd.md) — Render keyboard keys and shortcuts.
- [`<pdx-label>`](references/pdx-label.md) — A form label tied to its control.
- [`<pdx-meter>`](references/pdx-meter.md) — A level within a known range, coloured by how it reads; parts of a whole with a legend.
- [`<pdx-progress>`](references/pdx-progress.md) — Linear progress, determinate or not.
- [`<pdx-spinner>`](references/pdx-spinner.md) — A lightweight loading indicator.
