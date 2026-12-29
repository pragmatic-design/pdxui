---
title: Theming
description: "A different look without touching components: tokens, themes, archetypes, dark mode, density."
order: 15
---

# Theming

The central idea of theming in PDX: components **don't know colors**. They never write
`color: #1a73e8`. They read **tokens** (`var(--pdx-color-primary)`), and it's the *themes* that decide
what that token is worth. So you change the whole look of the app — colors, radii, shadows, fonts —
**without touching a line of the components**, and even at runtime.

The architecture has three layers:

```text
  pdx.tokens      base (grays, spacing, fonts) — no brand colors
      ▲
  pdx.themes      each theme defines --pdx-color-primary, accent, radius, shadow…
      ▲
  pdx.components  component styles use var(--pdx-*) — never hardcoded values
```

This page is the practical view. [Design theory](/docs/design-theory) is *why* it works, and
[Making a theme](/docs/making-a-theme) is how to build your own.

## Activating a theme

Two attributes on `<html>`:

```html
<html pdx-theme="pragmatic-gold" pdx-scheme="dark">
```

`pdx-theme` picks the token set; `pdx-scheme` (`light`/`dark`) decides which branch of the
`light-dark()` colors to use.

Some themes also have **structural** behaviours — their own pill tabs, elevated cards, filled inputs,
a bottom focus accent — for the variants that are a different shape rather than a different value.
A pill theme styles the `pills` variant of `pdx-tabs`; a tab bar that asks for `line`, `card` or
`segmented` keeps that shape in every theme. The corners of `pills` and `segmented` follow
`--pdx-tab-radius`, which a theme or any container sets (`0` for square tabs).
Horizontal `<pdx-tabs stretch>` fills the row while leaving the tabs at their natural
width. Use `<pdx-tabs full>` for equal shares. With both set, `full` wins.
They are tokens too (`--pdx-tab-indicator`, `--pdx-card-style`, `--pdx-input-style`,
`--pdx-input-focus`), and under the default browser target the design CSS reads them with container
style queries: a `pdx-theme` subtree gets its own, in the frame the theme changes, and there is
nothing to set but `pdx-theme`. Under `pdx({ target: 'baseline-2024' })` the CSS selects on
attributes on `<html>` instead (`pdx-tab-style="pill"`, `pdx-card-style="elevated"`, …), which
`setTheme` writes for you — the page's behaviours only, one frame after the switch. A generated
theme hands those attributes to you in `theme.attributes`.

## Letting a user pick one

Both attributes can be set by hand, and **you should not**:

```ts
import { setTheme, setScheme, toggleDarkMode, currentTheme, currentScheme } from '@pdxui/core';

setTheme('pragmatic-gold');
setScheme('dark');
setScheme('system');           // follow the OS, live
toggleDarkMode();              // the other one
```

`setScheme('system')` forgets the stored scheme and follows `prefers-color-scheme`: the page turns
dark when the OS does, with the page open, and the next visit starts from the OS again. Choosing
`'light'` or `'dark'` (or `toggleDarkMode()`) stops it. `currentScheme` still says the scheme in
force, `'light'` or `'dark'`; a picker that shows "System" keeps that choice itself, as the
`app-frame` block does.

`setTheme` does three things, and only the first is the attribute:

1. sets `pdx-theme` on `<html>`;
2. **persists it** by default so the choice survives a reload,
3. under `baseline-2024`, or without the `pdx()` plugin, **re-derives the structural attributes**
   above from the new theme's tokens. Under the default target the style queries need nothing more.

The third is the one that bites there. Under that target those attributes are read by CSS
selectors, and a theme switch that sets only `pdx-theme` leaves the *previous* theme's behaviour in
place: a card keeps a border it
should have lost, an input keeps the wrong fill. That is not hypothetical — it is what made 36 of
1591 screenshots differ when a test re-themed a page by hand.

`currentTheme` and `currentScheme` are **signals**, so a picker binds to them and follows a change
made anywhere:

```pdx
<template>
  <pdx-select :value="currentTheme()" @value-change="e => setTheme(e.detail.value)" :options="themes" />
  <pdx-button @click="toggleDarkMode">{{ currentScheme() === 'dark' ? '☀' : '☾' }}</pdx-button>
</template>
<script>
import { currentTheme, currentScheme, setTheme, toggleDarkMode } from '@pdxui/core';
const themes = [{ label: 'Neutral', value: 'neutral' }, { label: 'Material', value: 'material' }];
</script>
```

`getTheme()` and `getScheme()` are the plain reads, for code that is not in a reactive context and
just wants to know — a one-off decision, a value to send with a bug report. In a template or an
effect use the signals, or the UI will not follow a change.

On startup the stored choice is applied for you: a theme and a scheme saved earlier are read back
before the first paint, and a `pdx-scheme` you wrote in the HTML yourself is adopted rather than
overwritten. With neither, the system preference decides.

### Reading a token back

`createTokenBridge(prefix?, target?)` reads the `--pdx-*` custom properties as signals that follow a
theme change — for the cases where JavaScript has to know what the theme resolved to, a canvas or a
chart being the usual ones:

```ts
const tokens = createTokenBridge();
chart.setStroke(tokens.get('colorAccent')());   // --pdx-color-accent, as resolved
```

The other way round, `cssVar(name, initial, target?)` is a signal you write: its value is set on the
custom property (on `<html>` unless you give a target), so `cssVar('--pdx-color-accent', '#000')`
overrides the accent rather than reading it. `applyTheme(tokens, target?)` writes a set of custom properties onto an element — a subtree themed differently from the
page, which the [nested-theme guard](/docs/making-a-theme) is about.

If the app stores preferences in a cookie, pass `{ persist: false }` to
`setTheme` and `setScheme`. The signals and the document still update.
The stored preference stays untouched, even when following the system.
Apply the cookie value at startup as well as when the reader changes it.

### Matching an icon set to the theme

Keep one name per action and choose a set in the view. For example, register
a curated Solid set once and bind `:set="currentTheme() === 'material' ? 'solid' : 'pragmatic'"`
on the icons it covers. An explicit user choice should take precedence.
The [icon example](/components/pdx-icon) shows both sets side by side.
A sign-in provider needs a recognizable name even without a logo.
The SSO block keeps a provider with an unknown logo in a named button.

## The tokens

They're CSS variables `--pdx-*`: colors (`--pdx-color-primary`, `--pdx-color-text`, `--pdx-color-bg`…),
spacing (`--pdx-space-sm/md/lg…`), radii, fonts, shadows. When you customize, you **override a token**,
not a component:

```css
:root { --pdx-color-primary: oklch(0.55 0.2 260); }
```

Every component using `primary` adapts. Colors are in **OKLCH** (`oklch(lightness chroma hue)`) because
it's perceptually uniform: raising the *lightness* brightens predictably on any hue — handy for
generating a theme's variants.

### Label colors are tokens too

Every colored fill ships with the color its label must use:
`--pdx-color-primary-text`, `-danger-text`, `-success-text`, `-info-text`, `-warning-text`.

The rule is **white on every colored fill, with warning the single exception** (its pale yellow
keeps a dark label). If white can't reach 4.5:1 on a fill, the answer is to **darken the fill**,
not to darken the label — a dark label on a saturated button isn't what a primary button looks
like anywhere. [Design theory §3](/docs/design-theory) explains the mechanism, and why the naive
version of this rule silently shipped illegible buttons.

Use the token. Writing `color: white` on a button happens to be right today and is unowned by
the system tomorrow.

### Behavior tokens

Not every difference between two themes is a color. A second family of tokens carries the
decisions that change *shape*:

| Token | Decides |
|---|---|
| `--pdx-button-radius` | Button corners, independently of the global radius ramp |
| `--pdx-button-min-height` / `--pdx-input-min-height` | Control heights (44px in Cupertino, per Apple HIG) |
| `--pdx-control-min-height` | The height shared by the controls that sit beside a button — the input frame, `pdx-toggle`, the tag input — each falling back to its own token above |
| `--pdx-control-radius` | The corner of a button-like control that is not the button itself (`pdx-toggle` and its group), falling back to `--pdx-button-radius` |
| `--pdx-input-style` | `outlined` / `filled` / `underlined` |
| `--pdx-tab-indicator` / `-size` | `underline` or `pill`, and its thickness |
| `--pdx-card-style` | `bordered` / `elevated` / `flat` |
| `--pdx-accordion-icon` / `-color` | The accordion's disclosure mark, the same in the CSS accordion and `pdx-accordion`: `chevron` (› turning to ⌄, the default), `plus-minus` (+ becoming −, Editorial), `caret` (▸ turning to ▾: Corporate, Cyberpunk, Metro, Playful) or `none`, and its colour. An accordion's `icon`, or a `.pdx-accordion-{value}` class in the CSS tier, keeps its own |
| `--pdx-disclosure-shape` / `-size` / `-stroke` / `-rotation` | The arrow every expandable row draws (tree, data grid, nav menu, fieldset): `chevron`, `triangle` (Cupertino) or `plus`, its size and stroke, and its turn when open |
| `--pdx-spinner-shape` | The loading indicator every spinner draws, the library's own (data grid, list, block-ui) included: `spinner` (a ring), `arc` (Material, Pragmatic), `dots` (Playful), `pulse` (Glass, Neumorphic), `bars` (Metro), `orbit` (Cyberpunk) or `bar` (Editorial). A `pdx-spinner` with a `variant` keeps its own |
| `--pdx-breadcrumb-separator` | The separator character |
| `--pdx-table-header-*` | Transform, tracking, weight, size, color, rules |
| `--pdx-opacity-disabled` | How far a disabled control fades |
| `--pdx-border-width` / `-focus` | Border weights |

Material has pill buttons on rounded cards; Metro has zero radius and no shadows; Cupertino has
large-radius buttons and 44pt targets. These tokens are how a theme says so.

A chart's series take a categorical palette, `--pdx-chart-1` … `--pdx-chart-8`, derived from the
theme's primary: it starts at the primary's hue and turns round the wheel, lighter in dark, so no
series is drawn in the colour of an error. A theme may declare its own.

### Component tokens

Each component has tokens of its own, named `--pdx-<component>-<property>[-<state>]`:
`--pdx-button-bg`, `--pdx-button-bg-hover`, `--pdx-button-color`. Its CSS reads its own token first
and falls back to a global one, so you restyle one component without touching the rest, at any level:

```css
:root { --pdx-button-bg: var(--pdx-color-accent); }          /* every button */
.billing { --pdx-button-bg: var(--pdx-color-success); }      /* the buttons in one section */
```

```html
<pdx-button style="--pdx-button-bg: var(--pdx-color-danger)">Delete</pdx-button>   <!-- one button -->
```

Where a component's attribute or state chooses a value for one of its tokens, as `size` does
`--pdx-avatar-size` or `symbols` does `--pdx-kbd-separator`, the order is: the token set on the
element, then the attribute, then a value inherited from a section or `:root`, then the default. So
`<pdx-avatar size="xs">` stays small inside a section that sets a larger avatar, and
`style="--pdx-avatar-size: 44px"` on that avatar still wins.

A component's page lists its tokens and their defaults. Two were renamed to this convention:
`--pdx-button-hover-shadow` is `--pdx-button-shadow-hover`, and `--pdx-button-hover-transform` is
`--pdx-button-transform-hover`; the old names still apply.

### Restyling a library component

What a component exposes for styling is its tokens, its **host attributes**, its **custom states**
and its **parts**, not the classes it puts on its own elements, which are not public and changed in
the beta. Select the host by what you set on it, its condition with `:state()`, and its pieces with
`[data-part]`:

```css
pdx-button[variant="primary"] > [data-part="root"] { letter-spacing: 0.02em; }
pdx-button:state(loading) > [data-part="root"] { cursor: progress; }
pdx-input:state(invalid) [data-part="root"] { background: var(--pdx-color-danger-soft); }
```

A component's page lists its states and parts. Native markup styled with the design system's classes
(`<button class="pdx-primary">`) keeps them: only the components stopped writing them on their own
elements. In a `.pdx`, a scoped selector that reaches into a component is reported
(`scoped-reaches-child`).

## The built-in themes

Thirteen themes: `neutral` (the canvas), `material`, `fluent`, `cupertino`, `pragmatic`,
`pragmatic-gold`, `corporate`, `playful`, `cyberpunk`, `editorial`, `neumorphic`, `glass`,
`metro`. The "famous" themes follow the original specs (Material 3, Fluent 2, Apple HIG,
Windows 8 Modern UI), not rough imitations.

Twelve of them are also available as **archetypes** to the generator — a starting point that
keeps that design language and takes *your* brand color. `pragmatic-gold` is a shipped theme
rather than an archetype: it is the `pragmatic` language with a different brand.

### Shipping one instead of thirteen

Start with the base and the theme you use. The browser needs both before the first paint.
If everyone sees the same theme, loading the other twelve adds render-blocking CSS.

```ts
import '@pdxui/design/base';        // reset, tokens, layout, typography, and the @layer order
import '@pdxui/design/themes/pragmatic';
```

A project made by `pdx new project` starts this way, on `neutral` — the theme that applies with no
`pdx-theme` on `<html>`. Each component brings its own CSS when it is imported, and so does the
CSS-only tier: a `.pdx-table`, a `.pdx-input` or an alert on plain markup in a template makes the
compiler import the sheet that draws it. For CSS-only classes in HTML the compiler cannot see,
such as content from a CMS, add `import '@pdxui/design/native';`. Keep the base in the entry.
It declares the layer order so your unlayered CSS can override the design system.

### Shipping a theme picker

For an instant switch among all thirteen themes, replace the single theme import with
`@pdxui/design/themes`. This keeps component styles with the pages that use them.

```ts
import '@pdxui/design/base';
import '@pdxui/design/themes';
```

For just two choices, import those two theme subpaths alongside the base. Reserve
`import '@pdxui/design'` for pages that need the full stylesheet up front. It includes
the base, all themes, the CSS-only tier and every component's CSS.

A Vite app can also defer alternate themes. Keep the initial sheet in the entry. Await
the chosen sheet before calling `setTheme`, so the previous theme stays visible until
the new tokens are available. A slower download must not override a later choice.

```js
import '@pdxui/design/base';
import '@pdxui/design/themes/pragmatic';
import { setTheme } from '@pdxui/core';

const sheets = {
    pragmatic: () => Promise.resolve(),
    fluent: () => import('@pdxui/design/themes/fluent'),
    material: () => import('@pdxui/design/themes/material'),
};
let choice = 0;
export async function chooseTheme(name) {
    if (!Object.hasOwn(sheets, name)) throw new Error('Unknown theme');
    const current = ++choice;
    await sheets[name]();
    if (choice === current) setTheme(name);
}
```

Handle a rejected load in the picker and keep the previous selection. When restoring
a saved choice on startup, load its sheet before revealing the app. If that first
paint must happen without waiting for another request, ship the supported themes
together.

Because PDX uses CSS layers, a global stylesheet you did not write for PDX — a CMS theme, an old reset, a
`button { … }` meant for the rest of the page — restyles the components: unlayered, it wins. To keep
it away from them, put it in a layer declared **before** the design system's:

```css
@layer host, pdx;                        /* first, before @pdxui/design is loaded */
@import url('legacy.css') layer(host);
```

Then nothing the design system declares can be overridden by it. The certification measures this
contract on every component (style isolation, on `neutral` and `material`). A component's text —
colour, font, line height, letter spacing — follows the container you place it in, as a native
element's does: a rule in that layer that styles the container reaches the component through it,
by design, and a bare `span { … }` no longer reaches the elements the component draws itself. One
gap remains: a bare rule that draws a **border** (`div { border: … }`) still reaches some of a
component's inner elements. Each manifest lists those leaks, and they are being closed (#319).

**The component styles are not in `base`.** Each component imports its own — `@pdxui/ui/data-grid`
brings `@pdxui/design/components/data-grid.css` with it — so an app ships the styles of what it
renders. You write nothing: the compiler already auto-imports the components your templates use, and
their CSS travels with them. The whole design system is **69.8 KB gzipped** and `base` is 9.1 KB
(measured on the package's built stylesheets): an app ships the base, its theme, and the sheets of
what its pages render.

### Fonts: what each theme names, and loading them

A theme **names** its font families in `--pdx-font-sans`, `--pdx-font-heading` and `--pdx-font-mono`;
`@pdxui/design` ships **no font files** and no `@font-face`. A family the browser cannot find falls
through to the next one in the list, down to `system-ui`, so a theme renders everywhere, but in the
system font until the app loads the family it names. Font files are weight on the first paint, each
carries its own licence, and a font CDN sees every visitor: which to load, and from where, is the
app's call.

| Theme | Sans (body) | Heading | Mono |
|---|---|---|---|
| `neutral` (the base tokens) | Inter | Manrope | JetBrains Mono |
| `pragmatic`, `pragmatic-gold` | Inter | DM Sans | JetBrains Mono |
| `material` | Roboto | Roboto | JetBrains Mono |
| `corporate` | IBM Plex Sans | IBM Plex Sans | IBM Plex Mono |
| `playful` | Nunito | Fredoka | JetBrains Mono |
| `cyberpunk` | Exo 2 | Rajdhani | JetBrains Mono |
| `editorial` | Source Serif 4 | Playfair Display | DM Mono |
| `glass` | Space Grotesk | Space Grotesk | JetBrains Mono |
| `neumorphic` | Quicksand | Quicksand | JetBrains Mono |
| `fluent` | Segoe UI Variable, Segoe UI | Segoe UI Variable, Segoe UI | Cascadia Code, Consolas |
| `metro` | Segoe UI | Segoe UI | Consolas |
| `cupertino` | the Apple system font (-apple-system, SF Pro Display) | the Apple system font (-apple-system, SF Pro Display) | SF Mono, Menlo |

The table lists the families a theme asks for; the rest of the token's list, ending in `system-ui`
or `monospace`, is the fallback. `fluent`, `metro` and `cupertino` name **platform fonts**: they
apply on the systems that have them, and the fallback elsewhere. Do not self-host those without
checking their licence; the Segoe and SF families are licensed with their operating systems.

To self-host the families of the theme you ship, put the `woff2` files next to your app and declare
them under the **same family name** the token uses, with the weights of the weight tokens: 400,
500, 600 and 700 (`--pdx-weight-normal` to `-bold`; `editorial`'s headings use 800, `metro`'s 300).

```css
/* fonts.css, loaded before the design system */
@font-face {
  font-family: 'Inter';            /* exactly the name in --pdx-font-sans */
  src: url('/fonts/inter-latin-400.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;              /* text shows in the fallback while the file loads */
}
/* …one rule per weight, or one rule with font-weight: 100 900 for a variable file */
```

A package that ships the files works the same way, as long as the family name it declares matches the
token: `@fontsource/inter`'s per-weight stylesheets (`import '@fontsource/inter/400.css'`) declare
`'Inter'`. An app that changes the family changes the token, not the theme:
`--pdx-font-sans: 'My Font', system-ui, sans-serif;` in its own unlayered CSS.

## Dark mode

It's not a separate theme: it's the `scheme` dimension. Tokens use `light-dark(light-value,
dark-value)`, and `pdx-scheme` decides which. In dark the grays invert: the background goes dark, the
text light.

**In nine of the thirteen themes the primary fill is the same colour in both schemes**, and that is
a consequence of the label rule above rather than an oversight. A white label fixes the ceiling of the
fill's lightness at about L 0.52–0.58 in *either* scheme — above it the white drops below 4.5:1 — and
most themes are tuned close to that edge. The scheme changes surfaces and text; it does not change
the brand colour.

The rule underneath is the one to carry, because it is what makes the exceptions legal: **a fill
moves only as far as its label still reads on it, or the label moves with it.** The primary also has
to stand out at 3:1 against the page and a card in both schemes, and four themes move it for that:

- `editorial` flips both: a near-black blue behind a white label in light, a pale gold behind a
  near-black label in dark, `--pdx-color-primary` and `--pdx-color-primary-text` in the same breath.
- `neutral` lightens its charcoal in dark (L 0.35 to 0.52), and the white label still reads 5.2:1.
- `material` goes from L 0.50 to 0.53 in dark, the white label at 5.4:1.
- `pragmatic-gold` deepens its gold in light (L 0.65, 0.78 in dark), the dark label at 6.0:1.

A theme that brightened only the fill past that point would ship a label nobody can read:
brightening the primaries of the other themes in dark takes white-on-primary to 2.44–3.19:1.

> **Gotcha.** Never hardcode `white`/`black` as background or text: you'd use a color that doesn't
> follow the scheme. Use `var(--pdx-color-bg)` / `var(--pdx-color-text)`. (The one exception is
> the label on a colored fill — and that has its own token, see above.)

Check both schemes whenever you change anything. A contrast pair can pass in light and fail in
dark; that is the most common way a theme ships broken.

## Density

The same UI, more compact or more airy, without redesigning anything. Three levels (`compact`,
`normal`, `comfort`) via a factor:

```text
height = calc(var(--pdx-*-min-height) * var(--pdx-density-factor))
```

with `--pdx-density-factor` = 0.75 / 1 / 1.25. Change the factor and every control tightens or widens
consistently — useful for dense dashboards vs touch interfaces.

The factor is set with an attribute: `pdx-density="compact|normal|comfort"` on `<html>`, or on any
element for a denser or roomier part of the page. Seven themes declare a density of their own
(`fluent` 0.9, `editorial` 1.2, …); the attribute overrides it, because its rules sit in a cascade
layer after the themes, and without the attribute the theme's own density applies.

```html
<html pdx-theme="fluent" pdx-density="compact">
```

> There are **two** densities and they are not the same knob. The one above is a *runtime*
> multiplier you can change live. The generator's `density` option (`0.85 / 1 / 1.15`) multiplies
> the spacing values when a theme is produced and bakes them into it. Use the runtime factor for
> a user preference; use the generator option when a theme is inherently dense.

## Your own theme

Three ways, one engine — all produce the same CSS:

- **[Theme Builder](https://themebuilder.pdxui.com/)** — pick a brand and an archetype, watch
  every component restyle, export CSS or DTCG.
- **`pdx theme acme --brand "#6442d6" --language material`** — one command, WCAG-gated: it exits
  non-zero when a pair is below 3:1, and reports a pair under 4.5:1 as a warning.
- **`createTheme()` from `@pdxui/design/engine`** — when a theme is data in your app.

Shipping one is a CSS file plus an attribute:

```ts
import '@pdxui/design/base';
import './themes/acme.css';    // after, so it wins
```

```html
<html pdx-theme="acme" pdx-scheme="light">
```

Full walkthrough, including the WCAG gate and DTCG interchange:
[Making a theme](/docs/making-a-theme).

## In practice

- **Re-brand** → override the tokens (`--pdx-color-primary`…), not the components.
- **Label on a colored button** → `--pdx-color-*-text`, never a literal.
- **Dark mode** → `pdx-scheme="dark"`; use tokens, never `white`/`black`; verify both schemes.
- **Compact** → `--pdx-density-factor`.
- **Change everything live** → `setAttribute('pdx-theme', …)` at runtime.
- **A theme of your own** → generate it; don't hand-write 200 tokens.
