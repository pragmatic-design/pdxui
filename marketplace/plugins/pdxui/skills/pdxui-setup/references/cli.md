<!-- Copied from packages/site/content/docs/cli.md by gen-topics.mjs: edit it there. -->

# CLI

The `pdx` CLI is the entry point to the workflow. The key concept to internalize is that
**development and production are two different worlds** (see [The Compiler](compiler.md)): in dev
there's no compilation to wait for, in prod there's a build that optimizes with global knowledge.

## The commands

The CLI is its own package and a **dev dependency**: `@pdxui/framework` does not include it, and
without the install `npx pdx` asks the public registry for a package called `pdx` and gets a 404.
It needs Node 22.17 or later, the first release where Node's own `fs.glob` is stable.

```bash
npm i -D @pdxui/cli   # once per app
npx pdx dev       # interpreted dev server + HMR — your daily loop
npx pdx build     # compiled, optimized build — for production
npx pdx check     # validation + PDX_* diagnostics (no build)
npx pdx explain   # what a PDX_* code means, and what to write instead
npx pdx new       # scaffold a component/project
npx pdx add       # copy a block (a 404 page, a sidebar…) into the app, which then owns it
npx pdx analyze   # the project manifest: components, their API, the routes
npx pdx mcp       # the CLI as an MCP server, for an agent
npx pdx builder   # component tester + theme builder, on your own components
npx pdx theme     # generate a WCAG-AA theme from a brand color
npx pdx i18n      # extract keys, generate typed keys, validate dictionaries
npx pdx extract   # translation keys → template JSON
npx pdx migrate   # rewrite the forms the beta removed, list the ones to rewrite by hand
```

## pdx dev — develop without a build

```bash
npx pdx dev
```

You wait for no compilation: the runtime interprets `.pdx` on the fly, with hot-reload. Change a
component and see it update instantly. It's by design that development does *not* require a build —
the build is only for production.

## pdx build — production

```bash
npx pdx build
```

Here the compiler knows the whole project and generates the optimized output (inlined bindings,
pre-compiled templates, pre-linked routes, dead code removed). It produces the static artifacts to
serve.

`pdx dev` and `pdx build` use the project's `vite.config` when it has one. If that config already
registers `pdx()` — as the one `pdx new project` writes does — they use that plugin and its options,
and add no second one; the `plugins`, `components` and `prefix` of `pdx.config` then go in that
`pdx({ … })` call, and `pdx check` and the editor read the component folders and the prefix from it
too. Without a `pdx()` in the Vite config, they add their own, configured from `pdx.config`, and
`pdx check` and the editor read `pdx.config`. Either way each is declared once. The editor reads
them again when either file changes.

Source maps are off by default. `--sourcemap` turns them on, and they point at the line of the `.pdx`
you wrote, not at the generated code:

```bash
npx pdx build --sourcemap hidden   # .map files, no sourceMappingURL comment
npx pdx build --sourcemap true     # .map files, named by a comment in each chunk
```

`hidden` is the form for an error tracker: upload the `.map` files to it and leave them off the
server, so a stack trace from production resolves to your source while the browser never asks
for the maps. With `--standalone`, each component gets a `<name>.js.map` beside its `<name>.js`.

`--outDir` writes somewhere other than the config's (`dist` by default); `--minify` is on by
default, and `--no-minify` leaves the output readable.

`--compress` is on by default too: beside each page, script and stylesheet the build writes a
brotli copy, `index.html.br` beside `index.html`, compressed once at brotli's highest level. On the
showcase's heaviest list route that is 174 KB of JavaScript to download where gzip sends 197. A
server sends the copy as it is when the browser accepts brotli: nginx with `brotli_static on;` (the
`ngx_brotli` module), Caddy with `file_server { precompressed br gzip }`. A server that compresses on
the fly ignores the copies. `--no-compress` writes none.

### Static generation: `--ssg`

```bash
npx pdx build --ssg
```

`--ssg` writes a page for every route: `/` as `index.html`, `/about` as `about/index.html`. `vite
preview` serves each at its address, `/about` with no trailing slash; a server in production needs the
same rule, a path that names a folder with an `index.html` answered by that file. Each
page is the built `index.html` with the route's content already in its body, and its `@title` and
`@meta` in the head. A visitor sees that
content before any JavaScript runs, and the app then takes it over instead of rendering it again:
the elements stay the same ones, and they become interactive.

The app is built with `pdx({ hydrate: true })`. If your `vite.config` registers `pdx()` itself, the
option has to be there; without it the build stops and says so. The routes are rendered in Node, in
a process of their own, with the app compiled for the server. The module scripts of `index.html`
run there first, in the page's order, whether they load a file or are written inline. A route with
parameters is generated
for the paths you list in `pdx.config`:

```ts
export default defineConfig({ ssg: { routes: ['/posts/1', '/posts/2'] } });
```

Each path is prepared as a navigation to it would be before it is rendered. Your `onBeforeNavigate`
hooks run, and each one is awaited, so a hook that loads what the page reads (its strings, say) has
loaded it by the time the page is written. Then the route's guards are checked against the
permissions your app has set. A hook the page needs has to be registered by a module, not in a
component's setup: a setup runs during the render, which is too late.

No visitor comes with a build, so there is no session and no language choice. Set what one would bring
in a module that `ssg.setup` names. The server imports it before your entry scripts:

```ts
export default defineConfig({ ssg: { setup: './src/ssg.ts' } });
```

```ts
// src/ssg.ts: the session a build renders the private pages with, and the language of a page
// nobody asked for in a language
import { setLocale } from '@pdxui/core';
import { auth } from './auth';
import { buildTokens } from './build-session'; // your own: tokens for an account made for builds

auth.setTokens(buildTokens());
setLocale('en');
```

A private page written this way shows what that session sees. A visitor without the session is
sent where your app sends them, as on any first load.

A route's `@loader` runs during the build, before its page is rendered, and the page is written with
the data it returned, not its loading branch. The page also carries that data, in a `pdx-ssg-data`
script that `ssgDataScript` (from `@pdxui/router/server`) writes. When the app starts,
`installRouteAdoption()` keeps it as the loader's result, so the first visit does not wait for the
loader. While the build
is younger than the loader's `staleTime` the loader does not run again; once the build is older, the
page shows the data it carries while the loader runs once behind it.

A loader that fetches a path of your own server, `fetch('/api/…')`, needs to know where that server
answers during the build, because Node has no page a relative URL could be relative to. Name it, and
have the API running there while you build:

```ts
export default defineConfig({ ssg: { origin: 'http://localhost:3000' } });
```

A loader that throws stops the build, naming the path. So does a result that JSON would not bring
back as it is, such as a `Date`, a class instance, a function or a cycle: the page carries the data as
JSON.

The build says what it did not write, and why:

- a route with parameters and no path listed;
- a path an `onBeforeNavigate` hook refused;
- a guarded route the permissions you have set do not grant;
- a redirect, a route's or a loader's `redirect()`;
- a path a loader answered with `notFound()`.

Reading the browser stops the build. If a component's setup, its render or a value in its template
reads a browser global such as `window`, `document` or `localStorage`, the build names the component
and the global. If a module
reads one when it is imported, the build names the file and the line. That work belongs in `onMount`,
which the server never runs, or behind `typeof window !== 'undefined'`. A component that cannot be
written for another reason (its render builds DOM by hand) is named with the reason, and the client
renders it at boot.

## pdx check — the quality gate

```bash
npx pdx check
```

Runs the **same checks** as the compiler and emits the structured diagnostics (`PDX_*` codes with
hints), without producing a build. It's meant for CI: drop it in the pipeline and block merges that
introduce problems (a `${}` in an attribute, a non-reactive variable used in the template, an invalid
prop type) *before* they reach production.

```bash
npx pdx check apps/admin          # check another project folder, as if run inside it
npx pdx check --json              # the report as JSON, for an agent or a script
npx pdx check --fix               # apply the fixes findings carry, then report what is left
npx pdx check --max-warnings 0    # exit 1 when there are more warnings than this
npx pdx check --design            # add the design review: heuristics and cross-file rules
npx pdx check --types             # add the TypeScript check of scripts and templates
npx pdx check --severity error    # report only errors (error, warn — the default — or info)
npx pdx check --i18n              # add the translation keys: one missing in a locale is a warning
```

`--types` runs the type-check the editor shows, without an editor: the script and every template
expression of every `.pdx`, in one TypeScript program, with the project's `tsconfig.json` for paths
and libraries. Each error is a `PDX_TS` finding at its line in the `.pdx`, with the TypeScript code
in `tsCode`, and counts as an error — a handler that calls `saved('no')` where `@event saved: number`
is declared fails the check. It uses the project's TypeScript, so the project needs `typescript`
installed.

`pdx check` is the **gate**: it reports defects — what is wrong whatever the reviewer thinks.
`pdx check --design` is the **review**: it adds the design rules of
[Component Design](https://pdxui.com/docs/component-design) that are questions rather than verdicts — a file that
holds several pieces, a colour written as a value, logic copied across pages. In `--json` every
finding carries its `category`, `defect` or `design`. The dev server prints defects too, and the
design questions only with `pdx({ design: true })`.

Errors always exit 1; warnings do only past `--max-warnings`. Each finding names its place as
`file:line:column`. Some findings carry a **fix**: in `--json` it is `fix: { title, edits }`, each
edit an offset range into the `.pdx` file (`start`, `end`, `newText`) with its `line`/`column` and
`endLine`/`endColumn`. `--fix` applies them — a fix whose edits overlap another is left out, whole —
and checks the file again, a few rounds, since fixing one finding can uncover another (a `${}` in a
bound value stops the compile, and what the compile finds appears once it is gone). The report then
describes the file **after**: what was applied under `fixed: [{ code, title }]`,
and under `warnings` only what is still there. The editor's quick fixes apply the same edits.

### When a finding is intended

A finding that is right where it is — a palette swatch *is* a colour literal — is exempted in the
file, in the comment form of its block, with the reason:

```html
<!-- pdx-ignore PDX_RAW_INTERPOLATION: the page shows the raw form -->   (template)
/* pdx-ignore PDX_COLOUR_LITERAL: a palette swatch */                     (style)
// pdx-ignore PDX_NON_REACTIVE: read once, on purpose                     (script)
```

It silences that code on the **next line**; `pdx-ignore-file CODE: reason` silences it in the whole
file. An exemption without a reason exempts nothing and is an error (`PDX_IGNORE_WITHOUT_REASON`);
one that silences nothing is reported as `PDX_IGNORE_UNUSED`, so it cannot outlive its cause. The
compiler, the editor and `pdx check` honour the same comments; `--json` counts what they silenced in
`summary.ignored`.

## pdx explain — what a code means

```bash
npx pdx explain PDX_RAW_INTERPOLATION          # the entry, for a person
npx pdx explain PDX_RAW_INTERPOLATION --json   # the same entry, for an agent
```

Prints the catalog entry for a code: its severity, what it means, what to write instead, and its
address on [Diagnostics](diagnostics.md). A misspelt code exits 1 and names the closest one. In
`pdx check --json`, every finding carries the same address as `url`.

## pdx migrate — move code to the beta

```bash
npx pdx migrate              # the current folder: rewrite, write, report
npx pdx migrate src --dry    # print what it would change, write nothing
```

The beta replaces the alpha, and every form it removes or changes is registered once in the compiler.
A removed form is an error, [`PDX_REMOVED_FORM`](diagnostics.md), whose message names what to
write instead. `pdx migrate` reads the same list: it rewrites every form that has a mechanical
rewrite, writes the files, and lists each place a person has to rewrite — a form with no mechanical
rewrite, and every *fix*, a behaviour that changed because the old one was a defect (an arrow function
assigned to a `$signal` is now stored, not called with the previous value). It reads `.pdx` files,
scripts, `vite.config.*`, where the plugin's options are, and the HTML page that mounts the app, and
leaves `node_modules` and `dist` alone. A second run changes nothing.

Some entries are `changed`: valid source whose meaning changed, rewritten so the alpha code keeps
what it did. They fire on code written for the beta too — `event-bubbles` adds `(bubbles)` to every
`@event` — so run `pdx migrate` once, on the alpha code, and after that read its `changed` reports
instead of applying them. The [release notes](https://github.com/pragmatic-design/pdxui/blob/main/docs/releases/beta.md)
list what it does not detect.

One rewrite creates a file. The alpha's string context keys (`@provide user = …`, `@inject user;`)
become tokens: `pdx migrate` writes one per key into `src/contexts.ts` (`contexts.ts` at the root
without `src/`), adds to that module when it exists, and imports the token on both sides. A token it
writes is `context<unknown>`; give it its type. The library's keys take the library's tokens, as
`errorContext` takes `ErrorContext` from `@pdxui/ui/error-boundary`.

## pdx new — start fast

```bash
npx pdx new
```

Scaffolds a new component or project following the correct patterns, so you don't start from an empty
file: `pdx new component user-card`, `pdx new page settings`, `pdx new project shop`. `--dir` puts it
somewhere other than the current folder. A project comes with an `AGENTS.md`, which tells an AI agent
opened in it how to work — see [Using PDX with an AI agent](agents.md).

A new project depends on the packages its files import by name — `@pdxui/core`, `@pdxui/design`,
`@pdxui/router` and `@pdxui/ui`, since the compiled `.pdx` imports core, a library tag's module from
ui and the router for `@page` — with `@pdxui/cli`, `@pdxui/compiler` and `vite` as dev dependencies,
all at the version of the CLI that created it. Declared one by one, they install with pnpm too, which
does not resolve a package reached only through another (`@pdxui/framework`). Its `index.html` imports
the design system's base and one theme — `@pdxui/design/base` and `@pdxui/design/themes/neutral`, the
theme that applies with no `pdx-theme` on `<html>` — and places `<app-root>`, the tag its `App.pdx`
declares with `@tag 'app-root'`; each component brings its
own CSS when the compiler imports it. To use another theme, import it instead of neutral and set
`pdx-theme` on `<html>` ([Theming](https://pdxui.com/docs/theming#shipping-one-instead-of-thirteen)). Start it from a folder with no project yet with
`npx @pdxui/cli new project shop`, then `npm install` and `npm run dev`.

## pdx add — copy a block

```bash
npx pdx add                 # the catalogue, by category (same as --list)
npx pdx add result-404      # copy the block into src/blocks/result-404/
```

A block is a ready composition of components — a page for an address with no route, a sidebar, a
login page — handed to the app as source: once copied, the files are the app's, to change as it likes.
It is written with the library's components, markup, CSS and public APIs only, so it needs nothing the
app does not already install. The registry is part of the CLI, so the blocks are always those of the
CLI's version. Every block is shown live, with its source, in the [Blocks gallery](https://pdxui.com/blocks).

- `--dir` puts the block's folder somewhere other than `src/blocks`.
- A file that already exists is not overwritten: the command writes nothing and says which files are
  in the way. `--force` overwrites them.
- Each block names the minimum version of the `@pdxui/*` packages it uses. When the app's are older,
  or not installed, the command says which and writes nothing.
- It prints the files it wrote and the components the block uses.
- `--list` prints the catalogue; `pdx add` with no block does the same.

A block's text goes through the app's dictionary under `blocks.<block>.` — `blocks.result-404.title` —
and is English when the app has no translation for it, so an app with no translations works and a
translated one translates it ([Internationalization](../../pdxui-i18n/references/i18n.md)).

## pdx analyze — the project manifest

```bash
npx pdx analyze                     # writes pdx-manifest.json
npx pdx analyze --out docs/api.json # somewhere else
npx pdx analyze --json              # prints it, writes nothing — the form for an agent
```

Reads every `.pdx` of the project and describes it as data. `components` lists each one with the tag
it registers (the compiler's rule: `App.pdx` is `app-app`, or its `@tag`), its file, props with type
and default, events with their payload, slots, exposed methods, signals, stores, `@fetch` endpoints,
`@form` fields, and the other components it uses. `provides` and `injects` list the context tokens of
its `@provide` and `@inject`, each with the module it is imported from (`{ token: 'CurrentUser', from:
'./contexts' }`); an inject with a fallback is `optional`. The library's `custom-elements.json`
records the same under `x-pdx-context`. `actions` lists each `@action` an agent may call — those with
`with { agent: '…' }` — with its `agent`, `consequential` and `input`, the JSON schema of its
parameter's type (`{}` when the type is one the analysis cannot read from its text alone, such as an
interface). `routes` is the route table: every component with
`@page`, sorted by path, as `{ path, file, tag, guard, loader, layout }`.

It is what an agent reads before it touches a project: which components exist and how to call them,
and which page answers which URL, without opening a file.

## pdx mcp — the CLI, for an agent

```bash
npx pdx mcp
```

Starts an [MCP](https://modelcontextprotocol.io) server over stdio, rooted at the current folder, so
an agent calls the CLI as tools instead of running commands and reading their text:

- `check` — the `pdx check --json` report: each finding with its position and, when it has one, the
  fix as text edits. `files`, `design` and `types` narrow or widen it; `fix: true` applies the fixes;
- `explain` — a `PDX_*` code's catalog entry;
- `component` — one component's props, events, slots, methods, description and the import the
  compiler writes for it; `components` — every tag with a one-line description, filtered by `query`;
- `project` — the `pdx analyze` manifest, routes included;
- `docs` — the sections of this documentation that best match `query`, with their URLs.

Every answer is JSON. Add it to an agent that speaks MCP — in Claude Code, from the project folder:

```bash
claude mcp add pdx -- npx pdx mcp
```

## pdx builder — see and measure

```bash
npx pdx builder --port 5230 --open
```

Serves the [Theme Builder](https://themebuilder.pdxui.com/) against your project: every
component in a chosen theme, scheme and viewport, with contrast, overflow and touch targets
measured on the rendered page. `--host` if you need it reachable from a device.

## pdx theme — generate a theme

```bash
npx pdx theme acme --brand "#6442d6" --language material --out src/themes/acme.css
```

One brand color and an archetype produce a complete, WCAG-gated theme. `--strict` is **on by
default**, so the command exits non-zero when a contrast pair fails AA — it is a CI check as much
as a generator. The rest is optional: `--accent` and `--focus` (hex or `oklch()`, derived from the
brand when omitted), `--neutral` (a hue 0–360 for the grey tint), `--density` (`compact`, `normal`,
`comfort`), `--radius` (`sharp`, `rounded`, `pill`), and `--quiet` to leave out the validation report.
Workflow: [Making a theme](https://pdxui.com/docs/making-a-theme).

## pdx i18n — keys, types, dictionaries

```bash
npx pdx i18n extract                # scan .pdx/.ts/.js for $t() keys → translations/template.json
npx pdx i18n types --locale en      # generate i18n-keys.d.ts so $t() is type-checked
npx pdx i18n validate               # missing/orphan keys per locale + malformed ICU messages
```

`pdx i18n validate --strict-orphans` also fails on keys nobody uses. A dictionary in a language the
library ships no strings for gets a warning: its components render English there. See
[i18n](../../pdxui-i18n/references/i18n.md) for the runtime side.

**Where it looks for dictionaries**: `translations/*.json`, `locales/*.json` and
`public/locales/*.json`, under the source root and the project root. Anywhere else, say so:
`pdx i18n validate --dicts "i18n/**/*.json"`. When it finds nothing it prints every place it tried.

**A composed key is a prefix, not a key.** `$t('nav.' + key)` and ``$t(`nav.${key}`)`` are read as
the prefix `nav.`: never reported as missing, and every dictionary entry under it counts as used —
so `--strict-orphans` is usable in an app that translates an enum. A prefix that matches no entry
at all is a warning, because at runtime it renders the raw key.

**Two registries, and it tells them apart.** `$t('router.notFound')` renders the raw key:
`router.notFound` belongs to the component string registry, not to your dictionary. `validate`
reports it by name and points at `setLocaleStrings`, instead of counting it as a missing
translation you would then add where nothing reads it.

`pdx extract` is the older standalone form of `pdx i18n extract`, writing to
`src/translations/template.json` (`--output` for another file). New projects should use the
subcommand.
