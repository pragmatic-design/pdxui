---
title: Licensing
description: Every PDX package is MIT, the compiler and the component library included.
order: 25
---

# Licensing

Everything in PDX is **MIT**: every package, the compiler and the component library included. Free
for everyone — in production and in commercial products, at any scale, with no threshold and no
paid tier.

| Package | License | What it is |
|---------|---------|------------|
| `@pdxui/core` | MIT | Signals, templates, components, forms, data, i18n |
| `@pdxui/design` | MIT | The CSS design system: tokens, 13 themes, the theme engine |
| `@pdxui/router` | MIT | `@page` routing, guards, lazy routes |
| `@pdxui/cli` | MIT | `pdx dev · build · check · new · theme` |
| `@pdxui/lsp` | MIT | The `.pdx` language server, used by the VS Code extension |
| `@pdxui/compiler` | MIT | The `.pdx` language: the Vite plugin that turns `.pdx` into Web Components |
| `@pdxui/ui` | MIT | The component library |
| `@pdxui/framework` | MIT | The runtime in one install |
| `@pdxui/pdf` | MIT | PDF documents over a pluggable engine |
| `@pdxui/pragmatic` | MIT | The Pragmatic .NET backend's conventions |

Each package carries the full text in its `LICENSE` file and declares `"license": "MIT"` in its
`package.json`. The JavaScript the compiler emits into your project is yours.

`@pdxui/pdf` draws with an engine the app installs beside it. Its first engine is
[pdf.js](https://github.com/mozilla/pdf.js), `pdfjs-dist`, under the **Apache License 2.0**: an
optional peer dependency, which no other package needs and an app ships only when it installs it.

## The names and logos

"Pragmatic" and "PDX UI", their names and logos, are trademarks and are not covered by the MIT
license. You can use, change and redistribute the code; a fork, or a product built on it, uses a
name and a logo of its own.

## Supporting the project

PDX is funded through **GitHub Sponsors**. There is no commercial edition and no license key:
what is in the repository is all there is.

## Contributions

A contribution is licensed under the MIT license.
