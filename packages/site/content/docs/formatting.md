---
title: Formatting numbers and dates
description: "$n, $d and $r, the Intl options they take, the locale they format in, named formats an app declares once, and how each component formats a number, an amount or a date."
order: 21.5
---

# Formatting numbers and dates

Numbers, amounts and dates are formatted with the platform's `Intl`, in the active locale, and again
when the locale changes. An app writes the options of a format once and uses its name everywhere: in a
template, on a number input, on a grid column, on a date picker.

## The helpers: `$n`, `$d`, `$r`

Auto-imported in a `.pdx`, like `$t`; from TypeScript, import them from `@pdxui/core`.

```pdx
<template>
  <span>{{ $n(total) }}</span>                                       <!-- 1,234.5 -->
  <span>{{ $n(ratio, { style: 'percent' }) }}</span>                 <!-- 75% -->
  <span>{{ $n(price, { style: 'currency', currency: 'EUR' }) }}</span>  <!-- €1,234.50 -->
  <span>{{ $d(order.createdAt) }}</span>                             <!-- 3/29/2026 -->
  <span>{{ $d(order.createdAt, { dateStyle: 'long' }) }}</span>      <!-- March 29, 2026 -->
  <span>{{ $r(-3, 'day') }}</span>                                   <!-- 3 days ago -->
</template>
<script>
const total = 1234.5;
const ratio = 0.75;
const price = 1234.5;
const order = { createdAt: new Date(2026, 2, 29) };
</script>
```

- `$n(value, format?)` — a number. `format` is a set of
  [`Intl.NumberFormat` options](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#options)
  (`style`, `currency`, `minimumFractionDigits`, `maximumFractionDigits`, `notation`, `unit`, …) or the
  name of a [named format](#named-formats).
- `$d(value, format?)` — a date: a `Date`, an ISO string or a timestamp. `format` is a set of
  [`Intl.DateTimeFormat` options](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#options)
  (`dateStyle`, `timeStyle`, `year`, `month`, `day`, `weekday`, `timeZone`, …) or a named format's name.
- `$r(value, unit)` — relative time from a signed amount and a unit: `$r(-1, 'day')` is "yesterday",
  `$r(2, 'hour')` "in 2 hours". It takes the amount, not a date.

A formatter is built once per locale and set of options and kept, so a list of a thousand rows pays
for it once.

## The locale they format in

The helpers format in the app's locale, `getLocale()`: the one `initI18n` chose and `setLocale` changes
([Internationalization](/docs/i18n)). They read it as a signal, so a template that calls them formats
again when the locale changes, with nothing to subscribe to. With no `initI18n`, it is `en`.

A component formats in its own `locale` prop when it has one set, else in the app's locale when the
app called `initI18n`, else in the `lang` of the nearest element that declares one, else in the
browser's language. An Italian page (`<html lang="it">`) gets Italian numbers in its inputs and grids
with no attribute on each.

## Named formats

An app that shows prices in euros writes `{ style: 'currency', currency: 'EUR' }` once, gives it a name,
and uses the name:

```ts
import { initI18n } from '@pdxui/core';

initI18n({
    locales: ['en', 'it'],
    default: 'en',
    numberFormats: {
        money: { style: 'currency', currency: 'EUR' },
        percent: { style: 'percent', maximumFractionDigits: 1 },
    },
    dateFormats: {
        long: { dateStyle: 'long' },
        stamp: { dateStyle: 'short', timeStyle: 'short' },
    },
});
```

```pdx
<template>
  <span>{{ $n(order.total, 'money') }}</span>   <!-- €1,234.50 in en, 1234,50 € in it -->
  <span>{{ $d(order.createdAt, 'long') }}</span>
</template>
<script>
const order = { total: 1234.5, createdAt: new Date(2026, 2, 29) };
</script>
```

A format holds no locale: `money` is euros in every language, written the way each language writes them.
Changing the currency is one line.

An app that declares its locales with the `@i18n` rune names its formats there, in the same block:

```pdx
@i18n {
  locales: ['en', 'it'];
  default: 'en';
  numberFormats: { money: { style: 'currency', currency: 'EUR' } };
  dateFormats: { long: { dateStyle: 'long' } };
}
```

A key the block does not take — a misspelt `numberFormat` — is a compile warning,
[`PDX_I18N_UNKNOWN_OPTION`](/docs/diagnostics#pdx_i18n_unknown_option), naming it.

**Formatting without translating.** `initI18n` also fixes the app's locales, and from then on every
component formats in the app's locale rather than the page's `lang`. An app that only wants named
formats registers them with `defineFormats`:

```ts
import { defineFormats } from '@pdxui/core';

defineFormats({
    numberFormats: { money: { style: 'currency', currency: 'USD' } },
    dateFormats: { long: { dateStyle: 'long' } },
});
```

`defineFormats` adds to what is registered, and a name given again replaces the earlier one. Code of
your own that takes a format's name — a component that formats with its own `Intl` formatter — reads
the options with `numberFormatOptions(name)` and `dateFormatOptions(name)`, the lookup the library's
components use. A name no
format has is a dev warning, [`PDX_UNKNOWN_FORMAT`](/docs/diagnostics#pdx_unknown_format), said once per
name, and the value is formatted with the defaults.

## Currency

A currency is an ISO 4217 code (`EUR`, `USD`, `JPY`). `Intl` places the symbol where the language puts
it and draws the decimals the currency has: two for euros, none for yen. Nothing assumes a currency: a
component asked for an amount with none named shows a plain number.

## How each component formats

| Component | What it formats | How you choose the format |
|---|---|---|
| `pdx-number-input` | The value, as it is shown and as it is read back when typed | `format="money"` (a number format's name), `currency="EUR"`, `precision="2"`, `locale` |
| `pdx-data-grid` column | A cell's value | `format: 'money'` (a date format's name on a `date` column, a number format's on any other), `currency: 'EUR'` on a `currency` column, or a function `format: (value, row) => …` |
| `pdx-date-picker` | The date the field shows | `format="long"` (a date format's name); with none, the locale's medium date |
| `pdx-statistic` | The value | `currency`, `precision`, `locale` |
| `pdx-relative-time` | "3 days ago", from a date | `format-style` (`long`, `short`, `narrow`), `numeric`, `locale` |

On the number input, `currency` and `precision` win over the named format's: `format="money"
precision="0"` is whole euros. A typed value is read in the input's locale, whatever its format writes:
in Italian `1.234,50 €` is 1234.5.

```pdx
<template>
  <pdx-number-input :value="price" format="money"></pdx-number-input>
  <pdx-date-picker :value="due" format="long"></pdx-date-picker>
</template>
<script>
const price = 1234.5;
const due = '2026-03-29';
</script>
```

```ts
const columns: ColumnDef<Order>[] = [
    { field: 'total', type: 'currency', format: 'money' },
    { field: 'createdAt', type: 'date', format: 'long' },
];
```

A grid column's string `format` is a format's name and nothing else; an unknown name is said once in
development and the column's type formats the value.
