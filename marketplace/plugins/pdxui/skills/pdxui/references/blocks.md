# Blocks — ready screens to copy

> Generated from `packages/blocks` by `tools/gen-catalog.mjs`. Do not edit.

A block is a composition of the library's components, copied into the app as source:
`npx pdx add <block>` writes it under `src/blocks/<block>/` (`--dir` to choose), and from then on the
files are the app's. `npx pdx add` alone lists the blocks of the installed CLI. A block's text is
`blocks.<block>.*` in the app's dictionary, English when the app has none. Start from a block when
one fits the screen; change its layout and text in the copy, never re-create it by hand.

## Results

### `result-404` — Page not found

The page for an address with no route: a title, a line that says so, a way back.

- Copy: `npx pdx add result-404`
- Uses: `<pdx-empty-state>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

