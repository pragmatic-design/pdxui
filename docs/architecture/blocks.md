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
└── result-404.pdx    the block's entry, `<name>.pdx`, and any other file `pdx add` copies — listed
                      in block.json's `files`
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
| `preview` | Optional. `"phone"`: the gallery and the certification show the block in a phone-sized screen of its own (390 × 640), for a block that is a small screen's layout and pins a bar to the screen's edge, as `topbar-mobile` pins its sections to the bottom. Any other value fails the check |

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

## Certification

Light, because a block adds layout and not behaviour, and the components inside it are certified in
all 13 themes already. The certification generator (`packages/responsive/tests/tooling/generate.ts`)
reads `packages/blocks` and gives each block one scenario, on `tier-blocks.html`, in three themes —
`neutral`, `material`, `pragmatic` — where:

- axe scans it (Dim 2);
- Tab must reach every interactive element it holds (Dim 4, the `tabReachesAll` rule of the keyboard
  runner);
- the visual runner keeps a baseline of it (Dim 5). A running clock in a block, an element with
  `role="timer"` (login-otp's resend countdown), is masked: its text changes between two
  screenshots of the same page, and the rest of the block is compared.

A block whose `preview` is `"phone"` is measured in the same phone-sized screen the gallery draws. The
screen has layout containment, so it is the box a fixed bar of the block is pinned to, as the
viewport would be on a phone.

No geometry rules and no hostile CSS: those belong to its components. `pnpm certify` and
`pnpm certify:visual` run them with everything else; the block manifests are `blockManifests` in the
generated registry, apart from the components' `manifests`.

## The gallery

`node packages/blocks/scripts/gen-gallery.mjs` writes a showcase page per category,
`pages/blocks-<category>.pdx`, each block rendered live with its `pdx add` line and its files, and the
sidebar's "Blocks" group, `blocks-nav.generated.ts`. A category can carry a note under its intro,
written in `packages/blocks/scripts/category-notes.json` with a link: what the category leaves to a
component because it is state, not layout — the Navigation page sends favourites, recent items and the
icon rail to `pdx-app-shell`. A note for a category no block is in fails the generator. The site ports the pages as it ports the component
pages and serves them under `/blocks`. The showcase and the site list `packages/blocks` among their
component folders (`pdx({ components })`), so a gallery's `<app-<block>>` resolves to the block's file
as an app's copy under `src/` would. The pages are generated: change the block and run the script.

## What holds it

`packages/cli/tests/blocks-registry.test.ts` reads every block: its `block.json` is complete and its
files exist, each `.pdx` compiles without a warning, uses only tags the library has and `components`
names exactly them, every `$t` starts with `blocks.<name>.`, and the gallery on disk is what
`gen-gallery.mjs` writes. `packages/cli/tests/add.test.ts` runs the command on a temporary app.
`packages/site/tests/blocks-gallery.spec.ts` opens each block's gallery page on the built site.
