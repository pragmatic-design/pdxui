# @pdxui/framework

The PDX UI runtime in one install: `@pdxui/core`, `@pdxui/design`, `@pdxui/ui`
and `@pdxui/router`.

```bash
pnpm add @pdxui/framework @pdxui/compiler
pnpm add -D @pdxui/cli
```

| Import | Contents | An app that takes one export from it ships |
|--------|----------|------|
| `@pdxui/framework` | The API of core, ui and the router; **no component registered** | ~13 KB gzip for a `signal` |
| `@pdxui/framework/core` | Core's API | ~2 KB for a `signal` |
| `@pdxui/framework/router` | The router, with `<pdx-router-outlet>` and `<pdx-link>` | ~12 KB for `navigate` |
| `@pdxui/framework/ui` | Every component registered | ~440 KB, paid only without the compiler |
| `@pdxui/framework/css` | Everything the design system styles — every component and all 13 themes — for a page that does not know which components it will render | CSS, not counted here |

An app built with the `pdx()` plugin needs nothing more: the compiler imports each component its
templates use. An app built **without** the plugin registers every component with one import in its
entry:

```ts
import '@pdxui/framework/ui';
```

Registering is a side effect, so no bundler can drop a component `/ui` registers. The numbers are a
production build of a module that imports one export (`tests/entry-cost.test.ts`, which holds them).

An app that knows what it renders imports `@pdxui/design/base` and one theme
(`@pdxui/design/themes/neutral` applies with no `pdx-theme` on `<html>`), and each component
brings its own CSS; that is what `pdx new project` writes.

The CLI is a separate dev dependency, and so is the compiler, which is a build-time Vite plugin.
Neither ships to the browser. An application that wants to choose its packages installs them one
by one instead.

`@pdxui/pragmatic`, which speaks to the Pragmatic .NET backend, is not included: an app on another
backend pays nothing for it. An app on Pragmatic adds it beside the framework,
`pnpm add @pdxui/pragmatic`.

Start from [Getting Started](https://pdxui.com/docs/getting-started).

## License

[MIT](LICENSE), as are the packages it bundles. See [docs/LICENSING.md](../../docs/LICENSING.md).
