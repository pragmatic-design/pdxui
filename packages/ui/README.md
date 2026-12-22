# @pdxui/ui

PDX UI's Web Components are built with its compiler and design system. The [generated catalog](./custom-elements.json) lists the available tags.
Among them are the data grid, forms and fields, date and time pickers, dialogs, drawers and toasts,
menus, tabs, trees, charts and a rich-text editor. Every component is a standard custom element
(`<pdx-*>`). Most of them carry a certification manifest, which measures them in 13 themes for
geometry, accessibility (axe), keyboard behaviour and isolation from hostile CSS.

```bash
pnpm add @pdxui/ui @pdxui/core @pdxui/design
```

In a `.pdx` application you import nothing: the compiler imports each component you use in a
template. Anywhere else, import the component, or `@pdxui/ui` for all of them:

```ts
import '@pdxui/design/base';
import '@pdxui/design/themes/neutral';
import '@pdxui/ui/data-grid';   // brings its own stylesheet
```

```html
<pdx-data-grid label="Orders"></pdx-data-grid>
```

Components created only from script are imported by hand, for example
`import { toast } from '@pdxui/ui/toast'`.

Besides one entry per component, the package exports a few modules of its own:

| Import | Contents |
|---|---|
| `@pdxui/ui/icon/icon-map` | `defineIcons()`, the map a `pdx-icon` name resolves in, without the component |
| `@pdxui/ui/icons/<name>` | One icon of the built-in set |
| `@pdxui/ui/icon/pragmatic-icons` | `registerPragmaticIcons()`, the whole set |
| `@pdxui/ui/data-grid/auto-page-size` | `autoPageSize()`, a page size that fills the grid's height |
| `@pdxui/ui/flag/flag-regions` | `flagRegions()`, every region `pdx-flag` draws |

A page with no bundler loads the library from a CDN: `dist/browser/pdx-ui.js` registers every
component, and `dist/browser/core/reactivity.js` and `core/i18n.js` give core's signals and i18n to
the page's own script without a second copy of core.

## Documentation

- [Components](https://pdxui.com/docs/components) and the live gallery on [pdxui.com](https://pdxui.com)
- [Accessibility](https://pdxui.com/docs/accessibility), [overlays](https://pdxui.com/docs/overlays), [imperative methods](https://pdxui.com/docs/imperative-methods)
- `custom-elements.json` (the `@pdxui/ui/manifest` export) describes every component's props,
  events, slots and roles, for editors and agents.

## License

[MIT](LICENSE). See [docs/LICENSING.md](../../docs/LICENSING.md).
