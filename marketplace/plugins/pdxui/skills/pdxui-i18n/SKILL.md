---
name: pdxui-i18n
description: "PDX (@pdxui) internationalization: $t, $n, $d and $r, setting up and switching locales, translating the strings the built-in components render, reacting to a locale change, right-to-left. Use when a .pdx app is not English-only."
---

# PDX · Internationalization

Translations and locale-aware formatting that update when the locale changes.

## Decide

| You want… | Use | Read |
| --- | --- | --- |
| a translated string, a number, a date, a relative time | `$t` · `$n` · `$d` · `$r` | [i18n](references/i18n.md) § The helpers |
| a currency or a date style written once and used by name | `initI18n({ numberFormats, dateFormats })`, or `defineFormats()` without translating; then `$n(x, 'money')`, `format="money"` | [formatting](references/formatting.md) § Named formats |
| how a component formats (number input, grid column, date picker, statistic) | its `format`, `currency`, `locale` | [formatting](references/formatting.md) § How each component formats |
| locales loaded and one active | set up locales, then switch | [i18n](references/i18n.md) § Set up locales · Switch the locale |
| a language picker the user switches with | `npx pdx add app-frame`, whose bar switches the interface's and the data's language, each a menu with its flag and own name, calling `setLocale` | `pdxui` skill, `references/blocks.md` |
| the components' own strings in a language the library ships (Italian) | nothing: an `@i18n` app installs it; by hand, `installUiLocales()` | [i18n](references/i18n.md) § The library in other languages |
| the components' own strings ("Close dialog", pagination) in any other language | `setLocaleStrings(…)`, once, at startup | [i18n](references/i18n.md) § Translating the built-in components |
| every key the components register, with its English default | the table | `pdxui` skill, `references/component-strings.md` |
| a right-to-left layout | | [i18n](references/i18n.md) § Right-to-left |

The `pdx i18n` command extracts keys, generates typed keys and validates dictionaries: `pdxui-setup`.

## Traps

- **Two registries, and `$t` cannot reach the second.** `$t('router.notFound')` renders the raw key:
  the components' strings are read with `getComponentString(…)` and written with
  `setComponentStrings` / `setLocaleStrings`. ([i18n](references/i18n.md) § Translating the built-in components)

From [i18n](references/i18n.md) § Gotchas:

- **A missing key falls back** to the fallback locale, then to the key itself: a typo shows the key,
  not an error. Watch the console in dev.
- **Format, don't concatenate.** `"{count} items"` is one translation with a placeholder; word order
  and plurals differ per language.
- **Currency and locale are separate.** The locale decides separators and symbol position; the
  currency is the one you pass.

## References

Copies of the site's docs pages, regenerated with them: [i18n](references/i18n.md),
[formatting](references/formatting.md).
