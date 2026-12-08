# Blocks — ready screens to copy

> Generated from `packages/blocks` by `tools/gen-catalog.mjs`. Do not edit.

A block is a composition of the library's components, copied into the app as source:
`npx pdx add <block>` writes it under `src/blocks/<block>/` (`--dir` to choose), and from then on the
files are the app's. `npx pdx add` alone lists the blocks of the installed CLI. A block's text is
`blocks.<block>.*` in the app's dictionary, English when the app has none. Start from a block when
one fits the screen; change its layout and text in the copy, never re-create it by hand.

## Navigation

### `sidebar-groups` — Sidebar with groups

Two levels: section headings and groups that fold, the entry of the current page marked.

- Copy: `npx pdx add sidebar-groups`
- Uses: `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-search` — Sidebar with search

Two levels with a box that filters the menu, the match marked and its group opened.

- Copy: `npx pdx add sidebar-search`
- Uses: `<pdx-nav-menu>`, `<pdx-search-input>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-simple` — Simple sidebar

The app's name and one level of links, the entry of the current page marked.

- Copy: `npx pdx add sidebar-simple`
- Uses: `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-user` — Sidebar with the user

The signed-in user at the bottom: avatar, name and a menu with the profile and sign out.

- Copy: `npx pdx add sidebar-user`
- Uses: `<pdx-avatar>`, `<pdx-dropdown-menu>`, `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-workspace` — Sidebar with a workspace switcher

The workspace or team the user is in at the top, switched from there, and its menu below.

- Copy: `npx pdx add sidebar-workspace`
- Uses: `<pdx-nav-menu>`, `<pdx-select>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

## Results

### `result-404` — Page not found

The page for an address with no route: a title, a line that says so, a way back.

- Copy: `npx pdx add result-404`
- Uses: `<pdx-empty-state>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

