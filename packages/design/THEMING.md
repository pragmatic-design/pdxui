# The PDX UI theme system — a designer's guide

> How a theme is built, what you can change, and why accessibility is guaranteed rather than hoped for.

## In one sentence

A **theme** is a set of **tokens** (values: colours, radii, spacing, fonts, behaviours). Components **have no colours of their own**: they read tokens. Change the tokens and the whole product changes with them — **consistently**, and **accessibly** by construction.

---

## 1. The three levels

```
1. Base tokens       tokens.css          → the "palette" plus the default scales
2. Themes            themes/<name>.css   → each theme redefines some tokens to give it a personality
3. Components        surfaces/ components → read tokens through var(--pdx-*). Never touched to build a theme
```

A designer works at levels **1–2**. Level 3 is a *consumer*: when a component looks wrong, it is almost always a token to fix, not the component.

---

## 2. What a theme defines

**A. Colours** (in OKLCH — see §3)
- `primary`, `accent`
- semantic: `danger`, `success`, `warning`, `info` (plus their `*-text` label colour)
- greys (a 50→950 scale), surfaces (`bg`, `surface`, `inset`), `text`, `muted`, `border`, `focus`

**B. Behaviour tokens** — the **personality levers** (they change the *shape*, not only the colour):
| Token | Values |
|---|---|
| `--pdx-button-radius` | `0` · `0.5rem` · `9999px` (pill) |
| `--pdx-input-style` | `outlined` · `filled` · `underlined` |
| `--pdx-input-focus` | `ring` · `bottom` (the bottom accent of a focused field) |
| `--pdx-tab-indicator` | `underline` · `pill` (the theme styles the `pills` variant its own way; `line`, `card` and `segmented` keep their shape in every theme, #1090) |
| `--pdx-tab-radius` | a length: the corners of `pdx-tabs`' `pills` (the group's and each tab's) and `segmented` (the group's outer ones), `0` for square tabs. Unset, each keeps its own default, a pill theme's included (#1779). Inherited, so a container can set it too |
| `--pdx-card-style` | `bordered` · `elevated` · `flat` |
| `--pdx-accordion-icon` | `chevron` (› turning to ⌄, the default) · `plus-minus` (+ becoming −) · `caret` (▸ turning to ▾) · `none`: the accordion's disclosure mark, the same in the CSS tier and `pdx-accordion` (#1937). An instance chooses its own with `pdx-accordion`'s `icon` or a `.pdx-accordion-{value}` class; `--pdx-accordion-icon-color` is its colour |
| `--pdx-field-required-marker` | the `content` after a required field's label: `' *'` (unset) · any string · `none`. Inherited, so it can also be set on one form or one field; the control's `aria-required` is set whatever it is |
| `--pdx-field-optional-text` | the `content` after a native `<label class="pdx-field-optional">`: `' (optional)'` (unset) · any string. Inherited. `pdx-label` and `pdx-form-field` do not read it: they write the library string `field.optional`, which a language pack translates (#1996) |
| density | `compact` · `normal` · `comfort` — a theme may declare its own `--pdx-density-factor`; the reader's `pdx-density` attribute (on `<html>` or any element) overrides it, from the layer `pdx.preferences` after the themes |

The CSS writes the structural ones — input style and focus, tab indicator, card style, the accordion's
icon — as
rules on attributes, `[pdx-card-style="elevated"] .pdx-surface-card`. An app built with `pdx()` on the
default target gets them rewritten into container style queries on the tokens (#156), so a
`pdx-theme` subtree has its own behaviours; under `baseline-2024`, or with no `pdx()`, `setTheme`
mirrors the tokens into those attributes on `<html>`. Write such a rule with the attribute in the
selector's leading compound: anywhere else the rewrite refuses it.

**C. Scales**: spacing, radii, **typography** (font plus a modular scale), **shadows** (5 levels), motion.

**D. Component tokens** — one component's own values, named `--pdx-<component>-<property>[-<state>]`
(#154): `--pdx-button-bg`, `--pdx-button-bg-hover`, `--pdx-button-color`, `--pdx-button-radius`, … A
component reads its own token first and falls back to the global value (or, for a button, its
variant's), so a theme sets one like any token, and a page sets it at `:root`, on a subtree, or on one
element: `<pdx-button style="--pdx-button-bg: var(--pdx-color-accent)">`. A component's stylesheet never
declares its own token below the host, which would hide all three (#2010): it reads the token into a
private `--_<component>-*` copy with the default. An attribute or a state that chooses a token's value
(`size` → `--pdx-avatar-size`) declares it on the host at zero specificity, `:where(pdx-avatar[size="xs"])`,
so the token set on the element beats the attribute, and the attribute beats a value inherited from
above; `packages/core/tests/design-tokens.test.ts` holds both rules. Each component's tokens, with
the default `tokens.css` gives, are in the manifest (`cssProperties`) and on the component's docs page.
Two were renamed to the convention in #154 — `--pdx-button-hover-shadow` → `--pdx-button-shadow-hover`,
`--pdx-button-hover-transform` → `--pdx-button-transform-hover` — and the old names still apply: they
are read after the new ones. The accordion's open-state transform, renamed then too, went with its
glyph tokens when the mark became `--pdx-accordion-icon` (#1937).

---

## 3. OKLCH — the colour model

Every colour is `oklch(Lightness Chroma Hue)`:
- **Lightness** 0–1 (0 = black, 1 = white)
- **Chroma** 0–0.4 (saturation: 0 = grey, 0.2 = vivid)
- **Hue** 0–360

Hue reference: `25` red · `85` gold · `155` green · `220` blue · `290` purple · `330` pink.

**Why OKLCH and not HEX/HSL:** it is *perceptually uniform* — lightening by `+0.1` looks like the same amount of lightening on any hue. That makes themes predictable and computable, which is what the engine and the contrast checker work on.

---

## 4. Light and dark

- A `pdx-scheme="light|dark"` attribute on `<html>` picks the scheme.
- Tokens carry both versions: `light-dark(light-value, dark-value)` — the browser chooses.
- In **dark**: dark backgrounds but **never pure black** (`~oklch(0.13)`), **off-white** text (never pure white, which haloes), and semantic colours slightly darker so they stay legible.

> ⚠️ Without `pdx-scheme` set, `light-dark()` does not resolve and the colours fall apart. It is always present in production.

---

## 5. Accessibility — guaranteed, not optional

Every text/background pair meets **WCAG AA** (4.5:1 for normal text, 3:1 for UI elements) **in light AND in dark**.

**The rule for coloured buttons** (it matters):
- **A WHITE label** on every coloured fill (primary, danger, success, info).
- When white is not legible on it, **the FILL is darkened** until it is — a coloured button does **not** get dark text.
- **The status exception is `warning`** (a light yellow), which takes dark text.
- **The theme exception is `pragmatic-gold`'s primary**: a gold fill, where white reaches 2.02:1 and the dark label 9.72:1. It keeps the dark label; darkening the gold until white held would make it brown.
- **One fill, one label.** Each status — `success`, `warning`, `danger`, `info` — fills with its own colour, `--pdx-color-{status}`, and labels with that fill's `--pdx-color-{status}-text`, in every component that fills with it: button, banner, chip, badge. Info reads the info colour, not the primary or the accent. `secondary` keeps the same fill in dark as in light. The gate checks every pair.
- **Statuses are told apart by hue**: in every shipped theme, the hues of `info`, `success`, `warning` and `danger` are at least 45° apart in OKLCH.

**The rule for coloured text**:
- A fill colour is **never** a text colour. A fill tuned for a white label is too light for text on the light page and too dark for text on the dark one, and warning's amber is unreadable as text on white. Written in the fill colour, tinted badges, outline and tonal chips, links and error messages fail AA in 26 of 26 theme×scheme combinations.
- Text in a feedback colour uses **`--pdx-color-{primary,accent,danger,success,warning,info}-ink`**, on `bg`, `surface`, `inset` or its own tint.
- A tint behind such text uses **`--pdx-color-{…}-soft`**.
- Both are **derived** from the theme's own colour with relative colour syntax, in `tokens.css`. Ink is darkened in light (L ≤ 0.46) and lightened in dark (L ≥ 0.72). A theme that re-hues danger gets a matching ink and tint without declaring either.
- `--pdx-color-muted` must hold on `bg` and `inset` as well as on `surface`: it carries every description.

**The rule for the focus colour**: `--pdx-color-focus` reaches **3:1** (WCAG 2.4.11) on `bg`, `surface` and `inset`, in both schemes. One value cannot: a colour light enough for the dark page is too light for the white one. So a theme declares it with `light-dark()`, the same hue twice at two lightnesses. The engine derives both from the brand, or from `focusColor`, moving only the lightness; `validate()` reports `CONTRAST_FOCUS_ON_*` when a value falls short.

**The focus indicator is one outline** (#1912): every focusable control draws `outline: var(--pdx-focus-width) solid var(--pdx-color-focus)` at `outline-offset: var(--pdx-focus-offset)` — 2px and 2px by default, WCAG 2.4.13's minimum area. A theme changes those three tokens and nothing else: no halo, no glow, no rule of its own (Fluent's focus stroke is its text colour, 1px off the control). The certification measures it: `focus-indicator.spec.ts` tabs through every component in every theme and scheme and checks that the pixels that change on focus add up to a 2px perimeter at 3:1.

An automatic **gate** measures the contrast of every theme: a pair that fails is reported, with its line and its ratio. **Current audit: 14 themes × light/dark → 0 failures.**

Other rules: colour is never the only signal of a state (an icon or a word carries it too); `prefers-reduced-motion` disables the animations; disabled elements are exempt from the contrast requirement.

---

## 6. Two ways to build a theme

**A. By hand (CSS)** — for a signature theme with a strong personality.
Write `theme-sources/<name>.css`, redefining the tokens plus whatever per-component touches it needs (gradients, accents, icons). Material, Cupertino and Fluent are built this way. The per-component touches go inside `@pdx-theme <name> { … }`, written without the theme root: `.pdx-primary { … }`, or `[pdx-tab-style="pill"]& .pdx-tab { … }` where `&` is the root, as in CSS nesting. `pnpm --filter @pdxui/design gen:theme-files` writes `src/themes/<name>.css` from it, each rule with the root before it and the guard that keeps it out of a nested theme of another name (#155) — that file is generated, never edited.

**B. Generated by the engine** — for a brand, in one command.
Give it a brand colour and a few options, and it produces a **complete theme, mathematically coherent and WCAG-safe already**:

```bash
pdx theme my-brand --brand=#6442d6 --language=material
# → the theme's full CSS: OKLCH palette + scales + behaviour, validated (--strict)
```

Options: `--language` (material, fluent, cupertino, neutral…), `--accent`, `--neutral` (the hue of the greys), `--density`, `--radius`. The engine resolves hue conflicts on its own (a brand too close to `danger` red, say) and picks the label colours.

---

## 7. The themes that ship (13)

`neutral` (the neutral canvas) · `pragmatic` · `pragmatic-gold` · `material` · `fluent` · `cupertino` · `metro` · `corporate` · `playful` · `cyberpunk` · `editorial` · `neumorphic` · `glass` — the 13 imported by `pragmatic-design.css`.

> ℹ️ **`neutral` is one name for two things, deliberately aligned:** the **shipped canvas theme** (`themes/neutral.css`, active even with no `[pdx-theme]`) and the **engine's default design language** (`pdx theme --language=neutral`), used to *generate* a theme from a brand colour. (The 13 shipped stylesheets are still hand-written; the engine does not generate the shipped themes yet.)

The **Pragmatic** themes are a family sharing one design language: their pills tabs fully round and filled with the primary (the `line` and `card` variants keep their shape), a `›` chevron breadcrumb, a "premium" hover with lift and glow, Inter/DM Sans.

The **famous** themes (Material, Fluent, Cupertino) follow the official specs — update them by reading the original guidelines, not by eye.

---

## 8. What a designer may change

✅ Brand, accent and semantic colours (in OKLCH) · behaviour tokens (radius, input/tab/card style, icons) · fonts, type scale, radii, shadows.

🚫 Colours picked by eye and out of contrast (the gate rejects them) · inline styles on individual components · hardcoded pure black or white for backgrounds and text.

---

### Control shapes

Set the radius on a container or a single control. The switch uses the same
radius on the track and thumb, so the thumb stays visible at either end.
The code cells keep their size. Leave the properties unset to follow the theme.

```css
pdx-otp-input { --pdx-otp-radius: 50%; }
pdx-switch { --pdx-switch-radius: 3px; }
```

### Select menu density

Set `--pdx-select-option-height` on `pdx-select` independently of the trigger’s
`size`. For example, use `3rem` for two lines in an item template. A short list
can grow to fit a taller item. Above 100 options, every row has the same height,
so allow room for the tallest item. Touch targets keep their theme minimum
(44px by default). Leave the property unset for 2rem or 36px in a virtual list.

## 9. A workflow that works

1. **Start close**: an existing theme that resembles what you want, or `pdx theme` with your brand colour.
2. **Give it a personality** through the behaviour tokens (radius, input-style, tab/card, icons) — not colour alone.
3. **Check light and dark**, both.
4. **Let the gate speak**: the WCAG check confirms the accessibility, or refuses it.
5. **Screenshot** the components that matter (buttons, forms, cards, tables) in both schemes.

### New-theme checklist
- [ ] Colours: primary, accent, semantic, greys, surfaces, borders, focus
- [ ] Behaviour tokens: button-radius, input-style, tab-indicator, card-style, accordion-icon
- [ ] Dark mode: every token in `light-dark(...)`, off-white text, semantic fills dark enough for a white label (`warning` excepted)
- [ ] Font and type scale
- [ ] WCAG gate: 0 failures in light and dark
- [ ] Screenshots of the main components, light and dark
- [ ] The component overrides inside `@pdx-theme <name> { … }` in `theme-sources/<name>.css`, then `gen:theme-files`: the guard is the generator's, never hand-written. A component variant's override is an `@variant pdx-<name> …` rule there, not a class rule (#512)

---

## 10. What is tokenised and what is not (the honest section)

A theme's **frame** is 100% tokens; its **rich personality** is still partly per-theme CSS. The map below is measured against the 14 themes that exist today.

### ✅ Complete (tokens only)
- **Colours**: all of them
- **Scales**: spacing, radius, typography, shadows (5 levels), durations and easings, z-index
- **Tonal elevation**: two levels above the card (#1913). `--pdx-color-overlay` is a dialog, drawer, sheet, command palette or toast; `--pdx-color-raised` is a popup that opens from a control — a select, menu, popover, date picker — a step above, since it opens from inside a dialog as often as from a card. In dark each is a step lighter than the one below it (Material 3: a shadow barely reads there); in light both are white and the shadow does the work. Both are derived from `--pdx-color-surface`, so a theme that sets its surface gets its levels; the gate (`validate()`, and the shipped-theme test) asks at least 0.02 OKLCH lightness between levels in dark. They replace the five numbered surface tokens, removed (the CHANGELOG has the migration).
- **The card's border**: `--pdx-card-border-width` and `--pdx-card-border-color`. A theme sets these, never `border` on `.pdx-surface-card`: from the themes' layer that shorthand beat the `.pdx-card-accent` top edge (#1913).
- **Opt-in decoration** (value tokens, off by default, no JS): `--pdx-primary-gradient` (a gradient on primary), `--pdx-button-transform-hover` + `--pdx-button-shadow-hover` (the premium lift/glow, a lone button's: a button joined in a button group, an input group or a split button keeps its place, and `composition.css` turns both off there, #1086). A card's accent edge is the `.pdx-card-accent-*` classes, and its width and colour are `--pdx-card-accent-width` and `--pdx-card-accent-color`: the same two drive the edge the pragmatic themes put on every card, so `--pdx-card-accent-width: 0` takes it away (#1996). `pdx-app-layout`'s ground is `--pdx-app-layout-bg`, `--pdx-color-bg` when unset.
- **Base behaviour**: `input-style`, `button-radius`, `button/input-min-height`, `tab-indicator` (+ `size`), `card-style`, `density-factor`, and the focus outline: `--pdx-color-focus`, `--pdx-focus-width`, `--pdx-focus-offset`

### 🟡 Partly tokenised
- **Glyphs** (the breadcrumb separator): the glyph itself is a token (`--pdx-breadcrumb-separator`), but its font-size and weight are still per-theme, written by hand in the `content:` rule. The accordion's mark is no longer a glyph: it is a value, `--pdx-accordion-icon`, drawn in CSS (#1937).

### ⚪ Declared, and read by nothing

Some tokens exist in `tokens.css` and **no component reads them**: setting one does nothing at all. That is why they do not appear in the §11 tables — a lever that moves nothing, documented beside levers that work, is worse than a missing lever, because the documentation is what makes it look alive.

The list is **measured, not hand-compiled**: `pnpm lint` prints it on every run, and the decision taken about each one — adopt it (a component ought to read it and has the value hardcoded today) or reserve it (the set is real, and adopting it is a design choice) — lives in `packages/core/tests/design-tokens.test.ts`, next to the number it defends. A token that is adopted comes back here with a row of its own.

### ❌ Not tokens yet — the roadmap
Hardcoded patterns counted across the themes: `box-shadow` ×61 · `transform` ×31 · `::after` ×34 · `content:` ×22 · `backdrop-filter` ×18 · `linear-gradient` ×4.

| Gap | Kind | Effort | Note |
|---|---|---|---|
| `--pdx-breadcrumb-separator` (the glyph) | value | low | a partial win — font-size and weight remain |

> **Why value tokens:** the "flags" that look as though they need an attribute plus JS (gradient, hover, accent) are expressible as **value tokens with a neutral default** (`initial`/`none`), read by the component with a fallback → a pure-CSS opt-in, no JS. That is what `primary-gradient` and `button-hover` are; and `card-accent` is a class system.

### Intrinsically CSS (an escape hatch, and rightly so)
`backdrop-filter` (vibrancy / Liquid Glass, Acrylic / Mica), real **icon glyphs**, and `transform` **animations**. Forcing these into tokens is not worth it: a theme writes them in its own file.

### Where that leaves us
A **neutral or corporate** theme is already 100% tokens. A **strongly styled** theme is still ~50–75% hand-written CSS: every roadmap item we close moves a slice of that CSS into the vocabulary.

---

## 11. Reference — the tokens components read

> Defaults from the base theme. Every theme redefines a subset of them. `light-dark(a,b)` is the
> light/dark pair.

This section is **generated** from `packages/design/src/tokens.css`:

```
node packages/design/scripts/gen-theming-reference.mjs
```

`packages/core/tests/design-tokens.test.ts` regenerates it and compares it with the file on disk, so
a token added to `tokens.css` and not carried here is a red test rather than an oversight nobody
notices. A hand-written copy drifts behind its source, and a reader who finds no row for a token
family concludes it cannot be themed.

Two things the generator decides:

- **colour ramps are abbreviated** — `--pdx-primary-50 … -950` is a single `--pdx-primary-*` row,
  because a ramp is generated from a hue token and twelve rows across seven ramps is noise;
- **tokens nothing reads do not appear** — listing them would be documentation promising a lever
  that moves nothing. The set is the one `unreadTokens()` computes,
  the same one the test asserts a ceiling on. Which they are, and why, is §10.

The font tokens (`--pdx-font-sans`, `-heading`, `-mono`) name families; the package ships no font
files and no `@font-face`. The families each theme names, and how an app self-hosts them, are on the
site's Theming page, "Fonts: what each theme names, and loading them".

<!-- BEGIN GENERATED token-reference — node scripts/gen-theming-reference.mjs -->

### Neutral grays

Near-zero chroma for a truly vanilla default.

| Token | Default |
|---|---|
| `--pdx-gray-*` | `scale (50…900/950)` |

### Primary ramp

| Token | Default |
|---|---|
| `--pdx-primary-*` | `scale (50…900/950)` |

### Secondary ramp

| Token | Default |
|---|---|
| `--pdx-secondary-*` | `scale (50…900/950)` |

### Accent ramp

| Token | Default |
|---|---|
| `--pdx-accent-*` | `scale (50…900/950)` |

### Danger ramp

| Token | Default |
|---|---|
| `--pdx-danger-*` | `scale (50…900/950)` |

### Warning ramp

| Token | Default |
|---|---|
| `--pdx-warning-*` | `scale (50…900/950)` |

### Success ramp

| Token | Default |
|---|---|
| `--pdx-success-*` | `scale (50…900/950)` |

### Info ramp

| Token | Default |
|---|---|
| `--pdx-info-*` | `scale (50…900/950)` |

### Surfaces

| Token | Default |
|---|---|
| `--pdx-color-bg` | `light-dark(var(--pdx-gray-50), var(--pdx-gray-950))` |
| `--pdx-color-surface` | `light-dark(white, var(--pdx-gray-900))` |
| `--pdx-color-inset` | `light-dark(var(--pdx-gray-100), var(--pdx-gray-800))` |

### Overlay

A dialog, drawer, sheet or palette: in dark a step lighter than a card, since a shadow barely reads there (#1913).

| Token | Default |
|---|---|
| `--pdx-color-overlay` | `light-dark(white, oklch(from var(--pdx-color-surface) calc(l + 0.03) c h))` |
| `--pdx-color-raised` | `light-dark(white, oklch(from var(--pdx-color-surface) calc(l + 0.06) c h))` |

### Backdrop

The dimmed page behind a dialog, drawer, sheet or palette, one value in both schemes; -strong, the page all but gone behind an image lightbox.

| Token | Default |
|---|---|
| `--pdx-color-backdrop` | `oklch(0 0 0 / 0.5)` |
| `--pdx-color-backdrop-strong` | `oklch(0 0 0 / 0.9)` |

### Text

| Token | Default |
|---|---|
| `--pdx-color-text` | `light-dark(var(--pdx-gray-900), var(--pdx-gray-100))` |

### Muted is gray-500, capped at L 0.50 in light: six themes' gray-500 read 4.0–4.45 on their

| Token | Default |
|---|---|
| `--pdx-color-muted` | `light-dark(oklch(from var(--pdx-gray-500) min(l, 0.50) c h), var(--pdx-gray-400))` |

### Subtle is not a text colour

Borders, dividers, decorative icons and fills only.

| Token | Default |
|---|---|
| `--pdx-color-subtle` | `light-dark(var(--pdx-gray-400), var(--pdx-gray-600))` |

### Borders

| Token | Default |
|---|---|
| `--pdx-color-border` | `light-dark(var(--pdx-gray-200), var(--pdx-gray-700))` |
| `--pdx-color-border-strong` | `light-dark(var(--pdx-gray-300), var(--pdx-gray-600))` |

### The boundary that identifies a control: a checkbox or radio unchecked, a switch's off track, a

| Token | Default |
|---|---|
| `--pdx-color-border-control` | `light-dark(oklch(from var(--pdx-color-muted) max(l, 0.6) c h), oklch(from var(--pdx-color-muted) min(l, 0.62) c h))` |

### A skeleton's fill and its wave's highlight (#1501): the theme's text, translucent, so it sits at

| Token | Default |
|---|---|
| `--pdx-skeleton-bg` | `oklch(from var(--pdx-color-text) l c h / 0.14)` |
| `--pdx-skeleton-highlight` | `oklch(from var(--pdx-color-text) l c h / 0.05)` |

### Neutral charcoal primary

Functional, deliberately unbranded.

| Token | Default |
|---|---|
| `--pdx-color-primary` | `light-dark(oklch(0.35 0.02 260), oklch(0.52 0.02 260))` |
| `--pdx-color-primary-hover` | `light-dark(oklch(0.28 0.03 260), oklch(0.46 0.03 260))` |
| `--pdx-color-primary-text` | `oklch(0.98 0.002 260)` |

### Tonal secondary, derived from the primary

| Token | Default |
|---|---|
| `--pdx-color-secondary` | `light-dark(oklch(from var(--pdx-color-primary) 0.92 min(c, 0.05) h), oklch(from var(--pdx-color-primary) 0.32 min(c, 0.06) h))` |
| `--pdx-color-secondary-hover` | `light-dark(oklch(from var(--pdx-color-primary) 0.88 min(c, 0.06) h), oklch(from var(--pdx-color-primary) 0.37 min(c, 0.07) h))` |
| `--pdx-color-secondary-text` | `light-dark(oklch(from var(--pdx-color-primary) 0.30 min(c, 0.12) h), oklch(from var(--pdx-color-primary) 0.93 min(c, 0.05) h))` |
| `--pdx-color-accent` | `light-dark(oklch(0.55 0.12 170), oklch(0.65 0.12 170))` |
| `--pdx-color-accent-hover` | `light-dark(oklch(0.48 0.14 170), oklch(0.58 0.14 170))` |

### The label on an accent FILL. No status is painted with the accent: info has its own colour

| Token | Default |
|---|---|
| `--pdx-color-accent-text` | `light-dark(white, var(--pdx-gray-900))` |
| `--pdx-color-danger` | `light-dark(oklch(0.55 0.20 25), oklch(0.575 0.18 25))` |
| `--pdx-color-danger-hover` | `light-dark(oklch(0.48 0.22 25), oklch(0.50 0.20 25))` |
| `--pdx-color-warning` | `light-dark(oklch(0.75 0.15 85), oklch(0.78 0.12 85))` |
| `--pdx-color-warning-hover` | `light-dark(oklch(0.68 0.17 85), oklch(0.72 0.14 85))` |

### danger/success/info fills darkened (esp. dark scheme 0.65→~0.53) so a WHITE label

| Token | Default |
|---|---|
| `--pdx-color-success` | `light-dark(oklch(0.52 0.18 155), oklch(0.53 0.15 155))` |
| `--pdx-color-success-hover` | `light-dark(oklch(0.45 0.20 155), oklch(0.46 0.18 155))` |
| `--pdx-color-info` | `light-dark(oklch(0.52 0.16 220), oklch(0.53 0.14 220))` |
| `--pdx-color-info-hover` | `light-dark(oklch(0.45 0.18 220), oklch(0.46 0.16 220))` |

### Semantic button label colors. danger/success/info keep a WHITE label in both

| Token | Default |
|---|---|
| `--pdx-color-danger-text` | `white` |
| `--pdx-color-success-text` | `white` |
| `--pdx-color-warning-text` | `var(--pdx-gray-900)` |
| `--pdx-color-info-text` | `white` |

### A colour as TEXT, and the tint behind it. A fill cannot double as a text

| Token | Default |
|---|---|
| `--pdx-color-primary-ink` | `light-dark(oklch(from var(--pdx-color-primary) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-primary) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-accent-ink` | `light-dark(oklch(from var(--pdx-color-accent) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-accent) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-danger-ink` | `light-dark(oklch(from var(--pdx-color-danger) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-danger) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-success-ink` | `light-dark(oklch(from var(--pdx-color-success) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-success) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-warning-ink` | `light-dark(oklch(from var(--pdx-color-warning) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-warning) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-info-ink` | `light-dark(oklch(from var(--pdx-color-info) min(l, 0.46) min(c, 0.15) h), oklch(from var(--pdx-color-info) max(l, 0.72) min(c, 0.12) h))` |
| `--pdx-color-primary-soft` | `light-dark(oklch(from var(--pdx-color-primary) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-primary) 0.27 min(c, 0.05) h))` |
| `--pdx-color-accent-soft` | `light-dark(oklch(from var(--pdx-color-accent) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-accent) 0.27 min(c, 0.05) h))` |
| `--pdx-color-danger-soft` | `light-dark(oklch(from var(--pdx-color-danger) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-danger) 0.27 min(c, 0.05) h))` |
| `--pdx-color-success-soft` | `light-dark(oklch(from var(--pdx-color-success) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-success) 0.27 min(c, 0.05) h))` |
| `--pdx-color-warning-soft` | `light-dark(oklch(from var(--pdx-color-warning) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-warning) 0.27 min(c, 0.05) h))` |
| `--pdx-color-info-soft` | `light-dark(oklch(from var(--pdx-color-info) 0.94 min(c, 0.05) h), oklch(from var(--pdx-color-info) 0.27 min(c, 0.05) h))` |

### Chart palette (#1520): the colours of a chart's series, which mean nothing but "another

| Token | Default |
|---|---|
| `--pdx-chart-1` | `light-dark(oklch(from var(--pdx-color-primary) 0.52 0.13 h), oklch(from var(--pdx-color-primary) 0.70 0.12 h))` |
| `--pdx-chart-2` | `light-dark(oklch(from var(--pdx-color-primary) 0.40 0.12 calc(h + 150)), oklch(from var(--pdx-color-primary) 0.84 0.11 calc(h + 150)))` |
| `--pdx-chart-3` | `light-dark(oklch(from var(--pdx-color-primary) 0.56 0.13 calc(h + 60)), oklch(from var(--pdx-color-primary) 0.68 0.12 calc(h + 60)))` |
| `--pdx-chart-4` | `light-dark(oklch(from var(--pdx-color-primary) 0.42 0.12 calc(h + 240)), oklch(from var(--pdx-color-primary) 0.82 0.11 calc(h + 240)))` |
| `--pdx-chart-5` | `light-dark(oklch(from var(--pdx-color-primary) 0.55 0.13 calc(h + 300)), oklch(from var(--pdx-color-primary) 0.69 0.12 calc(h + 300)))` |
| `--pdx-chart-6` | `light-dark(oklch(from var(--pdx-color-primary) 0.41 0.11 calc(h + 105)), oklch(from var(--pdx-color-primary) 0.84 0.11 calc(h + 105)))` |
| `--pdx-chart-7` | `light-dark(oklch(from var(--pdx-color-primary) 0.56 0.13 calc(h + 195)), oklch(from var(--pdx-color-primary) 0.70 0.12 calc(h + 195)))` |
| `--pdx-chart-8` | `light-dark(oklch(from var(--pdx-color-primary) 0.43 0.13 calc(h + 330)), oklch(from var(--pdx-color-primary) 0.82 0.11 calc(h + 330)))` |

### Focus

Single ring via outline (no double-border effect); one colour per scheme, ≥ 3:1 on bg, surface and inset (WCAG 2.4.11, #1912).

| Token | Default |
|---|---|
| `--pdx-color-focus` | `light-dark(oklch(0.58 0.20 250), oklch(0.65 0.20 250))` |

### C. Spacing (density-scaled)

| Token | Default |
|---|---|
| `--pdx-density-factor` | `1` |
| `--pdx-space-2xs` | `calc(0.25rem * var(--pdx-density-factor))` |
| `--pdx-space-xs` | `calc(0.5rem * var(--pdx-density-factor))` |
| `--pdx-space-sm` | `calc(0.75rem * var(--pdx-density-factor))` |
| `--pdx-space-md` | `calc(1rem * var(--pdx-density-factor))` |
| `--pdx-space-lg` | `calc(1.5rem * var(--pdx-density-factor))` |
| `--pdx-space-xl` | `calc(2.5rem * var(--pdx-density-factor))` |
| `--pdx-space-2xl` | `calc(4rem * var(--pdx-density-factor))` |
| `--pdx-space-3xl` | `calc(4.5rem * var(--pdx-density-factor))` |
| `--pdx-row-height` | `auto` |
| `--pdx-row-cell-height` | `var(--pdx-row-height)` |
| `--pdx-nav-item-height` | `auto` |
| `--pdx-section-height` | `calc(48px * var(--pdx-density-factor))` |
| `--pdx-control-height` | `calc(32px * var(--pdx-density-factor))` |

### A modal's geometry, so an application can state it

| Token | Default |
|---|---|
| `--pdx-dialog-width-sm` | `360px` |
| `--pdx-dialog-width-md` | `480px` |
| `--pdx-dialog-width-lg` | `640px` |
| `--pdx-dialog-width-xl` | `800px` |
| `--pdx-dialog-header-height` | `auto` |
| `--pdx-dialog-footer-height` | `auto` |

### The two spacing values a page has: the gutter AROUND a surface and the inset INSIDE it

| Token | Default |
|---|---|
| `--pdx-gutter` | `calc(24px * var(--pdx-density-factor))` |
| `--pdx-inset` | `calc(16px * var(--pdx-density-factor))` |

### D. Typography

| Token | Default |
|---|---|
| `--pdx-font-sans` | `'Inter', system-ui, -apple-system, sans-serif` |
| `--pdx-font-heading` | `'Manrope', system-ui, sans-serif` |
| `--pdx-font-mono` | `'JetBrains Mono', 'Fira Code', 'Consolas', monospace` |

### Line heights

| Token | Default |
|---|---|
| `--pdx-line-tight` | `1.25` |
| `--pdx-line-normal` | `1.6` |
| `--pdx-line-loose` | `1.8` |

### Font weights

| Token | Default |
|---|---|
| `--pdx-weight-normal` | `400` |
| `--pdx-weight-medium` | `500` |
| `--pdx-weight-semibold` | `600` |
| `--pdx-weight-bold` | `700` |

### E. Radius

| Token | Default |
|---|---|
| `--pdx-radius-sm` | `0.25rem` |
| `--pdx-radius-md` | `0.5rem` |
| `--pdx-radius-lg` | `0.75rem` |
| `--pdx-radius-xl` | `1rem` |
| `--pdx-radius-full` | `9999px` |

### Shadow color adapts to scheme via light-dark() on the color portion

| Token | Default |
|---|---|
| `--pdx-shadow-color` | `light-dark(oklch(0 0 0 / 0.08), oklch(0 0 0 / 0.4))` |
| `--pdx-shadow-sm` | `0 1px 2px var(--pdx-shadow-color)` |
| `--pdx-shadow-md` | `0 4px 6px -1px var(--pdx-shadow-color), 0 2px 4px -2px var(--pdx-shadow-color)` |
| `--pdx-shadow-lg` | `0 10px 15px -3px var(--pdx-shadow-color), 0 4px 6px -4px var(--pdx-shadow-color)` |
| `--pdx-shadow-xl` | `0 20px 25px -5px var(--pdx-shadow-color), 0 8px 10px -6px var(--pdx-shadow-color)` |

### Easings (Material 3 spec)

| Token | Default |
|---|---|
| `--pdx-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` |
| `--pdx-ease-decelerate` | `cubic-bezier(0, 0, 0, 1)` |
| `--pdx-ease-accelerate` | `cubic-bezier(0.3, 0, 1, 1)` |

### Legacy aliases (backward compat)

| Token | Default |
|---|---|
| `--pdx-ease` | `var(--pdx-ease-standard)` |
| `--pdx-transition` | `var(--pdx-duration) var(--pdx-ease)` |

### J. Border, Opacity, Focus

Extracted from hardcoded values.

| Token | Default |
|---|---|
| `--pdx-border-width` | `1px` |
| `--pdx-border-width-focus` | `2px` |

### State layer opacities (Material 3 spec): hover 8%, focus 10%, pressed 10%, dragged 16%

| Token | Default |
|---|---|
| `--pdx-opacity-disabled` | `0.5` |

### The one focus indicator: an outline of --pdx-color-focus, this wide, this far off the control

| Token | Default |
|---|---|
| `--pdx-focus-width` | `2px` |
| `--pdx-focus-offset` | `2px` |

### The ring drawn INSIDE an element whose outside is clipped or packed (a row, a cell, a tab in a

| Token | Default |
|---|---|
| `--pdx-focus-inset-width` | `calc(var(--pdx-focus-width) + 1px)` |

### Input

| Token | Default |
|---|---|
| `--pdx-input-style` | `outlined` |
| `--pdx-input-focus` | `ring` |
| `--pdx-input-border-color` | `initial` |
| `--pdx-input-border-color-focus` | `initial` |
| `--pdx-input-border-color-invalid` | `initial` |
| `--pdx-input-border-color-success` | `initial` |
| `--pdx-input-border-color-warning` | `initial` |
| `--pdx-input-min-height` | `2.5rem` |
| `--pdx-input-border-width` | `var(--pdx-border-width)` |

### Control

The height and corner shared by the controls beside a button (#514).

| Token | Default |
|---|---|
| `--pdx-control-min-height` | `initial` |
| `--pdx-control-radius` | `initial` |

### The line between filled controls joined edge to edge: a button group's buttons and a split

| Token | Default |
|---|---|
| `--pdx-control-divider` | `initial` |

### Form field

The space a pdx-form-field leaves below itself, in any container.

| Token | Default |
|---|---|
| `--pdx-form-field-gap` | `var(--pdx-space-md)` |

### The marker after a required field's label. Inherited: a form or one field can set its own,

| Token | Default |
|---|---|
| `--pdx-field-required-marker` | `' *'` |

### Optional field

The words after a native optional label, `<label class="pdx-field-optional">`. Inherited.

| Token | Default |
|---|---|
| `--pdx-field-optional-text` | `' (optional)'` |

### Button

Shape is expressed by --pdx-button-radius (what the CSS actually reads);.

| Token | Default |
|---|---|
| `--pdx-button-min-height` | `2.5rem` |
| `--pdx-button-bg` | `initial` |
| `--pdx-button-bg-hover` | `initial` |
| `--pdx-button-color` | `initial` |

### Floating elements (popover, tooltip, dropdown, select, autocomplete)

| Token | Default |
|---|---|
| `--pdx-float-offset` | `4px` |
| `--pdx-float-radius` | `var(--pdx-radius-md)` |
| `--pdx-float-shadow` | `var(--pdx-shadow-lg)` |

### Tabs

| Token | Default |
|---|---|
| `--pdx-tab-indicator` | `underline` |
| `--pdx-tab-indicator-size` | `2px` |
| `--pdx-tab-radius` | `initial` |

### Disclosure

The arrow of everything that expands, one primitive (#1491, disclosure.css).

| Token | Default |
|---|---|
| `--pdx-disclosure-shape` | `chevron` |
| `--pdx-disclosure-size` | `0.5rem` |
| `--pdx-disclosure-stroke` | `2px` |
| `--pdx-disclosure-rotation` | `90deg` |

### Spinner

The loading indicator's shape, a behaviour like the disclosure's (#1618, spinner.css).

| Token | Default |
|---|---|
| `--pdx-spinner-shape` | `spinner` |

### Cards

`--pdx-card-style` picks the STRUCTURE; these carry the VALUES, the border's width and colour included.

| Token | Default |
|---|---|
| `--pdx-card-style` | `bordered` |
| `--pdx-card-radius` | `var(--pdx-radius-lg)` |
| `--pdx-card-shadow` | `var(--pdx-shadow-sm)` |
| `--pdx-card-border-width` | `var(--pdx-border-width)` |
| `--pdx-card-border-color` | `var(--pdx-color-border)` |

### Card accent

The edge `.pdx-card-accent` draws, and the one the pragmatic themes put on every card.

| Token | Default |
|---|---|
| `--pdx-card-accent-width` | `initial` |
| `--pdx-card-accent-color` | `initial` |

### App layout

The ground of pdx-app-layout. Unset: --pdx-color-bg (#1996).

| Token | Default |
|---|---|
| `--pdx-app-layout-bg` | `initial` |

### Accordion

The disclosure mark of both tiers, a behaviour (#1937).

| Token | Default |
|---|---|
| `--pdx-accordion-icon` | `chevron` |
| `--pdx-accordion-icon-color` | `var(--pdx-color-muted)` |

### Breadcrumb

Single source of truth for the separator glyph, read by BOTH.

| Token | Default |
|---|---|
| `--pdx-breadcrumb-separator` | `'/'` |

### Table header

The most theme-specific surface in a table. Tokenized so a theme.

| Token | Default |
|---|---|
| `--pdx-table-header-font` | `inherit` |
| `--pdx-table-header-weight` | `var(--pdx-weight-semibold)` |
| `--pdx-table-header-size` | `var(--pdx-text-xs)` |
| `--pdx-table-header-color` | `var(--pdx-color-muted)` |
| `--pdx-table-header-bg` | `transparent` |
| `--pdx-table-header-transform` | `uppercase` |
| `--pdx-table-header-letter-spacing` | `0.03em` |
| `--pdx-table-header-border-width` | `2px` |
| `--pdx-table-header-border-color` | `var(--pdx-color-border)` |

### Decorative leves

OPT-IN, neutral by default (no JS, no attributes). A theme sets.

| Token | Default |
|---|---|
| `--pdx-primary-gradient` | `initial` |
| `--pdx-button-transform-hover` | `initial` |
| `--pdx-button-shadow-hover` | `initial` |
| `--pdx-button-hover-transform` | `initial` |
| `--pdx-button-hover-shadow` | `initial` |

### Toggle/Switch

| Token | Default |
|---|---|
| `--pdx-toggle-width` | `2.75rem` |
| `--pdx-toggle-height` | `1.5rem` |

### Checkbox/Radio

| Token | Default |
|---|---|
| `--pdx-check-size` | `1.25rem` |
| `--pdx-check-radius` | `var(--pdx-radius-sm)` |

### Tokens themes declare with no default here: the components read them with a fallback

| Token | Default |
|---|---|
| `--pdx-button-radius` | `initial` |
| `--pdx-select-caret-size` | `initial` |
| `--pdx-select-caret-stroke` | `initial` |
| `--pdx-weight-heading` | `initial` |

### Each control falls back to the local shape or target size of its theme

| Token | Default |
|---|---|
| `--pdx-otp-radius` | `initial` |
| `--pdx-switch-radius` | `initial` |
| `--pdx-select-option-height` | `initial` |

### Fluid type scale

| Token | Default |
|---|---|
| `--pdx-text-xs` | `0.75rem` |
| `--pdx-text-sm` | `clamp(0.875rem, 0.825rem + 0.25vw, 0.9375rem)` |
| `--pdx-text-base` | `clamp(0.925rem, 0.875rem + 0.25vw, 1rem)` |
| `--pdx-text-lg` | `clamp(1.05rem, 1rem + 0.25vw, 1.125rem)` |
| `--pdx-text-xl` | `clamp(1.15rem, 1.05rem + 0.5vw, 1.25rem)` |
| `--pdx-text-2xl` | `clamp(1.35rem, 1.2rem + 0.75vw, 1.5rem)` |
| `--pdx-text-3xl` | `clamp(1.6rem, 1.4rem + 1vw, 1.875rem)` |
| `--pdx-text-display` | `clamp(2rem, 1.7rem + 1.5vw, 2.5rem)` |
| `--pdx-text-hero` | `clamp(6rem, 4rem + 10vw, 10rem)` |

### G. Z-index scale

| Token | Default |
|---|---|
| `--pdx-z-dropdown` | `100` |
| `--pdx-z-popover` | `150` |
| `--pdx-z-sticky` | `200` |
| `--pdx-z-tooltip` | `250` |
| `--pdx-z-overlay` | `300` |
| `--pdx-z-modal` | `400` |
| `--pdx-z-toast` | `500` |

### H. Max-width (for pdx-center)

| Token | Default |
|---|---|
| `--pdx-max-xs` | `20rem` |
| `--pdx-max-sm` | `30rem` |
| `--pdx-max-md` | `48rem` |
| `--pdx-max-lg` | `64rem` |
| `--pdx-max-xl` | `80rem` |
| `--pdx-max-2xl` | `96rem` |

### Durations. Scaled by --pdx-motion-scale (default 1), which is what makes it a lever instead

| Token | Default |
|---|---|
| `--pdx-duration-fast` | `calc(100ms * var(--pdx-motion-scale, 1))` |
| `--pdx-duration-base` | `calc(200ms * var(--pdx-motion-scale, 1))` |
| `--pdx-duration-slow` | `calc(350ms * var(--pdx-motion-scale, 1))` |
| `--pdx-duration` | `var(--pdx-duration-base)` |

### Motion scale

0 = no motion, 1 = normal.

| Token | Default |
|---|---|
| `--pdx-motion-scale` | `1` |

### Touch target

The smallest area in which a command inside a component takes the pointer: a menu item, an option, a ✕.

| Token | Default |
|---|---|
| `--pdx-target-min-fine` | `24px` |
| `--pdx-target-min-coarse` | `44px` |
| `--pdx-target-min` | `var(--pdx-target-min-fine)` |

<!-- END GENERATED token-reference -->
