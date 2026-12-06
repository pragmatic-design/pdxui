# Blocks

A block is a ready composition of components that `pdx add` copies into an app, which then owns it:
a page for an address with no route, a sidebar with search, a login page. It is what shadcn's
`npx shadcn add`, Telerik's Building Blocks and Mantine UI hand out: source to copy, not a dependency
to update.

## What a block is, and what it is not

A block is written with **what the library already makes public**, and nothing else:

- the components of `@pdxui/ui` and the router's elements;
- markup and CSS — the design system's tokens and classes, and its own scoped style;
- calls to public APIs (`navigate`, `$t`, a store the app declares).

Anything that needs **new state, keyboard behaviour or the shape of a backend's data** is a component.
The component is built in `@pdxui/ui`, certified like every other, and the block uses it. A block that
would grow a roving tabindex, a selection model or a fetch contract is a component in the wrong place:
copied into a hundred apps, its bug can no longer be fixed by a release.

That rule is what keeps a block safe to copy. What an app changes in its copy is layout, text and
which components it composes, never behaviour that the library would otherwise fix for it.

## Where blocks live, and how they reach an app

`packages/blocks/` is a private workspace package, not published on its own. Each block is a folder:

```
packages/blocks/result-404/
├── block.json        name, title, category, description, files, requires, components
├── result-404.pdx    the file(s) `pdx add` copies — listed in block.json's `files`
└── preview.pdx       the block as an app shows it, for the catalogue; not copied
```

`block.json`:

| Field | What it says |
|---|---|
| `name` | The folder's name, and what `pdx add <name>` takes |
| `title`, `description` | What the catalogue prints |
| `category` | The catalogue's heading for it: «Results», «Navigation»… |
| `files` | The files copied, relative to the folder; none may climb out of it |
| `requires` | The minimum version of each `@pdxui/*` package the block uses |
| `components` | The tags of the components the block uses, exactly |

The CLI's build copies the folder into `dist/blocks/` with an `index.json`, so the registry an app
reads is always the one of the CLI it runs. `writeIndex` checks every `block.json` while it writes
the index: a block with wrong metadata fails the CLI's build. In this repository, with no build, the
command reads `packages/blocks/` directly.

`pdx add <block>` copies the files into `<dir>/<block>/` (`src/blocks` by default). It writes nothing
when a file is already there and `--force` is off, or when one of the app's `@pdxui/*` packages is
missing or older than `requires` says — looked up from the target folder upwards, as Node resolves
them. `pdx add` alone, or `--list`, prints the catalogue.

## Text

A block's text is `$t('blocks.<block>.' + key)` with the English the block was written in as the
answer when the app's dictionary has no entry: `$t` answers a missing key with the key itself, and the
block compares. The prefix is written in the call, so `pdx i18n` reads every key under it as used.
An app with no translations works; a translated app translates the block by adding
`blocks.result-404.title` and its siblings to its dictionaries.

## What holds it

`packages/cli/tests/blocks-registry.test.ts` reads every block: its `block.json` is complete and its
files exist, each `.pdx` compiles without a warning, `components` names exactly the `pdx-*` tags the
files use, and every `$t` starts with `blocks.<name>.`. `packages/cli/tests/add.test.ts` runs the
command on a temporary app.
