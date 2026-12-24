# @pdxui/framework

The PDX UI runtime in one install: `@pdxui/core`, `@pdxui/design`, `@pdxui/ui`
and `@pdxui/router`.

```bash
pnpm add @pdxui/framework @pdxui/compiler
pnpm add -D @pdxui/cli
```

| Import | Contents | An app that takes one export from it ships |
|--------|----------|------|
| `@pdxui/framework` | Runtime APIs and the router's outlet and link | ~20 KiB gzip for a `signal` |
| `@pdxui/framework/core` | Core's API | ~2 KiB for a `signal` |
| `@pdxui/framework/router` | The router, with `<pdx-router-outlet>` and `<pdx-link>` | ~19 KiB for `navigate` |
| `@pdxui/framework/ui` | Every component registered | ~452 KiB for the full catalogue |
| `@pdxui/framework/css` | Everything the design system styles — every component and all 13 themes — for a page that does not know which components it will render | CSS, not counted here |

For signals without routing, import `signal` from `@pdxui/framework/core`. The root includes
router registration in production. The `pdx()` plugin imports each UI component used by a
template. Without the plugin, import individual component entries or register the entire
catalogue at the application entry point.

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
