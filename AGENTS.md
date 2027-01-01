# AGENTS.md

Entry point for coding agents. Humans should start at [README.md](README.md) and
[CONTRIBUTING.md](CONTRIBUTING.md); everything here is also true for them, and CONTRIBUTING has the
detail this page points to.

## What this is

PDX UI: a signal-based UI framework whose compiler turns `.pdx` files into standard Web Components.
A TypeScript monorepo of pnpm workspaces. The published packages are `@pdxui/core`, `compiler`,
`router`, `ui`, `design`, `cli`, `lsp`, `framework`, `pdf` and `pragmatic`; `responsive` (the certification harness),
`showcase`, `site` and `builder` are not published. The table of packages is in CONTRIBUTING.

The compiler is the product: when a developer has to write the same wiring twice, the framework
has a bug, and the fix is a declaration the compiler turns into that wiring.

## Build and test

```bash
pnpm install                    # also points git at .githooks/
pnpm build                      # once on a fresh clone: framework typechecks against its siblings' dist/
pnpm test                       # every package: the vitest suites, then the browser suites one at a time
pnpm typecheck
pnpm lint                       # 0 errors; the warning count is a ratchet and must not rise
pnpm certify                    # a component change: contract geometry, axe, hostile CSS, keyboard, 13 themes
pnpm certify:visual             # an appearance change: visual regression in Docker
```

While you work, run what you touch: `pnpm --filter @pdxui/core exec vitest run tests/signal.test.ts`.
The `pre-push` hook runs typecheck, lint, `pnpm test:affected` (the vitest suites of the packages
the change touches and of those built on them; the browser suites are CI's) and the benchmarks; do
not bypass it.
Certification runs in CI on every pull request; `PDX_CERTIFY=1 git push` runs it locally first,
which is worth it for a component change.

## The things most likely to be got wrong

1. **A component that is not exported is not registered, and nothing says so.** A `<pdx-*>` tag is
   auto-imported through the `exports` of `packages/ui/package.json`, which are generated: after
   adding a component run `pnpm --dir packages/ui run manifest` and then `run exports`, add its
   import to `packages/ui/src/index.ts` by hand, and restart Vite with `--force`. A component is
   `src/{name}/pdx-{name}.pdx`, imported with its extension (`import './x/pdx-x.pdx'`); the build
   compiles it and writes its `.d.ts`. It imports its own stylesheet by the `.css` name,
   `import '@pdxui/design/components/{name}.css';`: an app installed from npm pre-bundles ui's dist in
   `vite dev`, and only a `.css` specifier reaches the page from there.
2. **A `ctx.track()` that returns before it reads a signal never runs again.** Read the signals
   first, then touch the DOM in a frame.
3. **Bind attributes with `:attr=`, never `${}`.** The compiler warns with `PDX_RAW_INTERPOLATION`.
4. **A fill colour is never a text colour.** Text in a semantic colour takes
   `--pdx-color-{name}-ink`; the tint behind it, `-soft`.
5. **Dev and a production build must render the same.** There is one render path, the same in both
   (#107); a build only adds optimisations on top. A difference between the two is a compiler bug:
   the render parity table (`packages/core/tests/render-parity.test.ts`) and the dev-server suites
   hold it, and a test that runs only one of them does not show it.

## Where things live

| | |
|---|---|
| Architecture | [docs/architecture](docs/architecture): `framework.md`, then `core.md` and `compiler.md` |
| The language's formal reference: every rune and directive, its grammar, its diagnostics | [docs/language](docs/language), held to the compiler by `packages/compiler/tests/language-reference.test.ts` |
| Component design rules (the compiler's design checks cite them) | [docs/PDX-COMPONENT-DESIGN.md](docs/PDX-COMPONENT-DESIGN.md) |
| User documentation, published as the site | `packages/site/content/docs/` |
| A component | `packages/ui/src/{name}/pdx-{name}.pdx` |
| Its demo page, and one component per demo section | `packages/compiler/demo/showcase-new/pages/comp-{name}.pdx`, `pages/sections/comp-{name}/` |
| Its certification manifest | `packages/responsive/tests/manifests/{name}.manifest.ts` |
| Themes and tokens, for designers | [packages/design/THEMING.md](packages/design/THEMING.md) |
| Agent skills for building with PDX | `marketplace/plugins/pdxui/` |

## Files you do not edit by hand

These are generated. Change the source and run the command; the gate fails when a copy drifts.

| Generated | Source | Command |
|---|---|---|
| The marked bindings in `packages/ui/src/pivot-grid/pdx-pivot-grid.pdx` and `pivot-report.ts` | the Pivot Grid `@prop`, `@model` and `@event` declarations | `node packages/ui/scripts/gen-pivot-bindings.mjs` |
| `packages/ui/custom-elements.json` | the components' `component()` declarations | `pnpm --dir packages/ui run manifest` |
| the `exports` of `packages/ui/package.json` | the component folders | `pnpm --dir packages/ui run exports` |
| `packages/ui/parts.json`, what the compiler imports beside a component because the markup makes it certain | the `@certain` lines above a component's `lazyPart()`, the form template's `TYPE_TAG` and `TYPE_ALSO`, the cases of pdx-inline-edit's `buildEditor()` | `pnpm --dir packages/ui run parts` (after `manifest` and `exports`, which it reads) |
| `packages/ui/class-producers.json`, where a component writes a class whose name it builds at run time from the bare `pdx-` prefix | the `@class-producer` lines beside those sites in the components; core and the router declare theirs the same way, and the same test holds them | `pnpm --dir packages/ui run class-producers` (after `manifest`, which it reads) |
| `packages/ui/src/icon/pragmatic/*.ts`, `…/icon/pragmatic-loaders.ts`, `…/shared/glyph-data.ts` | `packages/ui/src/icon/pragmatic-icon-data.ts` and static icon uses under `packages/ui/src` | `pnpm --dir packages/ui run icons` |
| `packages/ui/src/flag/flags/*.ts`, `…/flag/flag-loaders.ts` | flag-icons' `flags/4x3` (MIT, see `licenses/THIRD-PARTY.md`) | `pnpm --dir packages/ui run flags -- --from <flag-icons>/flags/4x3` (the steps are in the script's header) |
| `packages/ui/src/rich-text/emoji/emoji-data.generated.ts`, the emoji of the rich text's symbol panel | Unicode's `emoji-test.txt`, checked in as `packages/ui/scripts/emoji-test.txt` (Unicode License v3, see `licenses/THIRD-PARTY.md`) | `node packages/ui/scripts/gen-emoji.mjs` |
| `packages/ui/tests/scenarios/generated/`, `…/contracts/generated/` | the certification manifests | `pnpm certify:gen` |
| `packages/compiler/src/compiler/html-entities.generated.ts`, every named character reference, and core's server copy, `packages/core/src/server/html-entities.generated.ts` and `html-entities.ts` | the WHATWG list, `packages/compiler/scripts/html-entities.whatwg.json`, and the decoder `packages/compiler/src/compiler/html-entities.ts` | `node packages/compiler/scripts/gen-html-entities.mjs` |
| `packages/compiler/src/no-import-tags.generated.ts`, the `pdx-` tags that need no import and the attributes the CSS selects on each | the design CSS's element and attribute selectors and `component()` / `define()` calls in every package's `src/` | `pnpm --dir packages/compiler run no-import-tags` |
| the blocks' gallery, `packages/compiler/demo/showcase-new/pages/blocks-*.pdx` and `…/showcase-new/blocks-nav.generated.ts` | the blocks of `packages/blocks` | `node packages/blocks/scripts/gen-gallery.mjs` |
| the skill catalogue under `marketplace/plugins/pdxui/skills/` | `custom-elements.json`, the site's summaries, the sources' events, `packages/blocks` (`blocks.md`) | `node marketplace/plugins/pdxui/skills/pdxui/tools/gen-catalog.mjs` and `gen-topics.mjs` |
| `packages/site/content/docs/api.md`, the `api-*.md` module pages, and the skill's `api.md` | core's and router's public surface | `node packages/site/scripts/gen-api.mjs` |
| `packages/design/src/themes/*.css`, the 13 shipped themes | `packages/design/theme-sources/*.css`, overrides inside `@pdx-theme <name> { … }` | `node packages/design/scripts/gen-themes.mjs` |
| a design stylesheet with `@variant` rules, `packages/design/src/<path>.css` | `packages/design/variant-sources/<path>.css`, checked against `custom-elements.json` | `node packages/design/scripts/gen-variants.mjs` |
| `packages/design/src/class-sheets.json`, the entry of each class of the CSS-only tier, which the compiler imports | the selectors of `packages/design/src/surfaces/*.css` and the shared `components/` sheets | `node packages/design/scripts/gen-class-sheets.mjs` (after `gen-variants`, which rewrites the surfaces) |
| the layered entries, `packages/design/src/{components,surfaces,themes}/layered/*.css` | the stylesheets beside them and `base.css`'s layer order | `node packages/design/scripts/gen-layered-entries.mjs` |

A snapshot (`__snapshots__/*.snap`) is updated with `vitest -u` only after reading every line of its
diff. A change under `marketplace/` raises the plugin's `version` in `.claude-plugin/marketplace.json`
and `plugins/pdxui/.claude-plugin/plugin.json` together: an installed copy updates only when it moves.

## How a change gets accepted

Agent-written contributions are welcome. What follows is the bar a change is held to.

**Component quality is a product requirement.** For a new or substantially extended component,
compare the main user and developer tasks with the strongest relevant alternatives. Demonstrate
feature parity on those tasks and a reproducible advantage. Record the versions, data, interaction
costs, bundle sizes and trade-offs. Exercise the public API from a consumer app. A working gallery
example alone does not establish parity. Keep reusable behavior in the library.

**Data components use DataSource by default.** Follow Data Grid's typed `source` contract and
keep a simple local array input. Preserve existing input names. Share loading, error, retry,
selection and editing behavior where applicable. Test local and remote data, partial results,
source replacement and cleanup. The caller owns an external source. A loaded page cannot stand
in for global aggregates or a complete dependency graph.

**Know what done means before you start.** Name the thing that will show the change worked: a test,
an exit code, a measurement in the browser. If no such thing exists, building it comes first.

**Verified means you ran it.** Show the command and its output. The absence of an error is not
evidence of success: check that the step did what it was for.

**Check instead of assuming.** If confirming something costs one command — a path, an option, a
signature, what a document says — run it. One occurrence is a hypothesis; look at a second before
treating it as the convention.

**A bug becomes a test first.** Write the test that reproduces it and see it fail, then fix it. A
test that passes the first time proves nothing yet: take the fix out, and it must fail. Geometry,
focus and layout are measured in a browser, not in happy-dom.

**Know what was red before you came.** When a suite fails, check whether it failed without your
change before investigating it.

**Fix the cause.** If the correct fix is larger than the change you set out to make, say so; do not
ship the workaround as the repair.

**Never invent** an API, an option, a file's contents, a command's output or a test result.

**Say what you left out.** A change that covers part of what was asked is fine when the rest is
stated.

**These need an explicit reason in the pull request**, because each makes a red signal green without
fixing anything: an empty `catch`; a cast to `any` to satisfy the compiler; a disabled test or a
weakened assertion; an `eslint-disable`; `--no-verify`; a sleep standing in for real
synchronisation.

**Do not bring in a new dependency** without raising it first, and keep the change to what was
asked: no reformatting, no import reordering, no renames in code you were not sent to touch.

**If three attempts at the same problem fail, stop**, and report what you tried, what you observed
and what you would need.
