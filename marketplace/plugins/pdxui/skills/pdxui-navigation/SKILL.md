---
name: pdxui-navigation
description: "PDX navigation components — router-outlet, link, nav-menu, bottom-nav, breadcrumb, menu, menubar, dropdown and context menus, command palette, tabs, pagination, fab, split-button — with props and events. Use when adding links, navigation, menus, tabs or a command palette to a .pdx app."
---

# UI · Navigation & menus

> Navigation, menus, entries, pagination.  (16 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-bottom-nav>`](references/pdx-bottom-nav.md) — Mobile bottom navigation.
- [`<pdx-breadcrumb>`](references/pdx-breadcrumb.md) — Show the path to here.
- [`<pdx-command>`](references/pdx-command.md) — A ⌘K command palette.
- [`<pdx-context-menu>`](references/pdx-context-menu.md) — A right-click menu.
- [`<pdx-dropdown-menu>`](references/pdx-dropdown-menu.md) — A button that opens an action menu.
- [`<pdx-fab>`](references/pdx-fab.md) — A floating action button.
- [`<pdx-link>`](references/pdx-link.md) — A link that navigates without a reload and marks itself active.
- [`<pdx-menu>`](references/pdx-menu.md) — A list of actions.
- [`<pdx-menubar>`](references/pdx-menubar.md) — A desktop-style menu bar.
- [`<pdx-nav-menu>`](references/pdx-nav-menu.md) — A multi-level navigation menu.
- [`<pdx-navigation-menu>`](references/pdx-navigation-menu.md) — A site's horizontal navigation whose items open panels of links: a mega menu.
- [`<pdx-navigation-menu-item>`](references/pdx-navigation-menu-item.md) — One entry of a navigation menu: a link, or a trigger with its panel.
- [`<pdx-pagination>`](references/pdx-pagination.md) — Page through long results.
- [`<pdx-router-outlet>`](references/pdx-router-outlet.md) — Where the page the current route matches is rendered.
- [`<pdx-split-button>`](references/pdx-split-button.md) — A primary action plus a menu.
- [`<pdx-tabs>`](references/pdx-tabs.md) — Switch between panels.
