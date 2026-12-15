# Component strings — every key, its English default, where it is declared

> Generated from the sources. 1081 keys in 93 components.

Override any of them with **one** call, **before the app mounts** — see the recipe "An app that is not in
English":

```js
import { setLocaleStrings } from '@pdxui/core';
setLocaleStrings({ dialog: { close: 'Chiudi' }, pagination: { previous: 'Precedente' } });
```

There is one registry. The last column only says where the English default is written: most live in
`@pdxui/ui/src/shared/i18n.ts`, and a component with many strings (the grid, the date picker, the
router) declares its own. An override reaches either the same way. `{n}` and the other `{name}`s are
placeholders, filled at render: keep them in the translation.

| component | key | English default | declared in |
|---|---|---|---|
| `alert-dialog` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `alert-dialog` | `confirm` | `Confirm` | `@pdxui/ui/src/shared/i18n.ts` |
| `alert-dialog` | `title` | `Are you sure?` | `@pdxui/ui/src/shared/i18n.ts` |
| `alert-dialog` | `typeToConfirm` | `Type {text} to confirm:` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-layout` | `aside` | `Secondary` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-layout` | `mainNav` | `Main navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `all` | `All` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `collapse` | `Collapse navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `expand` | `Expand navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `favourites` | `Favourites` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `menu` | `Menu` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `nav` | `Main navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `noMatch` | `Nothing matches “{query}”` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `pin` | `Pin {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `recent` | `Recent` | `@pdxui/ui/src/shared/i18n.ts` |
| `app-shell` | `search` | `Search` | `@pdxui/ui/src/shared/i18n.ts` |
| `auto-form` | `reset` | `Reset` | `@pdxui/ui/src/shared/i18n.ts` |
| `auto-form` | `submit` | `Save` | `@pdxui/ui/src/shared/i18n.ts` |
| `autocomplete` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `autocomplete` | `noResults` | `No results` | `@pdxui/ui/src/shared/i18n.ts` |
| `autocomplete` | `resultsAvailable` | `{n, plural, one {# result available} other {# results available}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `avatar-group` | `member` | `Member {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `avatar-group` | `more` | `{count} more` | `@pdxui/ui/src/shared/i18n.ts` |
| `badge` | `indicator` | `{variant} indicator` | `@pdxui/ui/src/shared/i18n.ts` |
| `banner` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-nav` | `badge` | `{badge} {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-nav` | `label` | `Bottom navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-sheet` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-sheet` | `handle` | `Sheet height` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-sheet` | `height` | `{percent}% of the screen` | `@pdxui/ui/src/shared/i18n.ts` |
| `bottom-sheet` | `label` | `Bottom sheet` | `@pdxui/ui/src/shared/i18n.ts` |
| `breadcrumb` | `expand` | `Show path` | `@pdxui/ui/src/shared/i18n.ts` |
| `breadcrumb` | `label` | `Breadcrumb` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `clearSelection` | `Clear selection` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `failed` | `{count} failed` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `failedItem` | `{id}: {reason}` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `label` | `Bulk actions` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `retryFailed` | `Retry failed` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `selected` | `{count} selected` | `@pdxui/ui/src/shared/i18n.ts` |
| `bulk-actions` | `succeeded` | `{count} succeeded` | `@pdxui/ui/src/shared/i18n.ts` |
| `calendar` | `label` | `Calendar` | `@pdxui/ui/src/shared/i18n.ts` |
| `calendar` | `nextMonth` | `Next month` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `nextYear` | `Next year` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `nextYears` | `Next years` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `prevMonth` | `Previous month` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `prevYear` | `Previous year` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `prevYears` | `Previous years` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `selectMonth` | `Select month` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `selectYear` | `Select year` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `today` | `Today` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `calendar` | `weekNumber` | `W` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
| `carousel` | `goToSlide` | `Go to slide {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `label` | `Carousel` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `next` | `Next slide` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `previous` | `Previous slide` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `slide` | `{n} of {total}` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `startRotation` | `Start slide rotation` | `@pdxui/ui/src/shared/i18n.ts` |
| `carousel` | `stopRotation` | `Stop slide rotation` | `@pdxui/ui/src/shared/i18n.ts` |
| `cascader` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `cascader` | `level` | `Level {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `cascader` | `loading` | `Loading...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `noData` | `No data` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `noMatch` | `No match` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `placeholder` | `Select...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `results` | `Search results` | `@pdxui/ui/src/shared/i18n.ts` |
| `cascader` | `search` | `Search...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `searchLabel` | `Search options` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `bullet` | `{label}: {measure} of target {target}, in band {band}` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `category` | `Category` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `gauge` | `{label}: {value} of {min}–{max}` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `gaugeLabel` | `Gauge` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `incoming` | `in` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `legend` | `Legend` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `noTarget` | `none` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `outgoing` | `out` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `points` | `, {n} data points` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `selected` | `selected` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `summary` | `{type} chart` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `treemapPath` | `Treemap levels` | `@pdxui/ui/src/shared/i18n.ts` |
| `chart` | `treemapRoot` | `All` | `@pdxui/ui/src/shared/i18n.ts` |
| `chip` | `remove` | `Remove {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `area` | `Saturation {s}%, brightness {v}%, {color}` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `clear` | `Clear color` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `color` | `Color` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `dialog` | `Color picker` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `hex` | `Hex color` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `hue` | `Hue` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `opacity` | `Opacity` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `pick` | `Pick color` | `@pdxui/ui/src/shared/i18n.ts` |
| `color-picker` | `presets` | `Color presets` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `commands` | `Commands` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `commandsAvailable` | `{n, plural, one {# command available} other {# commands available}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `empty` | `No results found.` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `navigate` | `Navigate` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `noResults` | `No results` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `palette` | `Command palette` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `placeholder` | `Type a command...` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `search` | `Search commands` | `@pdxui/ui/src/shared/i18n.ts` |
| `command` | `select` | `Select` | `@pdxui/ui/src/shared/i18n.ts` |
| `context-menu` | `label` | `Context menu` | `@pdxui/ui/src/shared/i18n.ts` |
| `copy-button` | `copied` | `Copied` | `@pdxui/ui/src/shared/i18n.ts` |
| `copy-button` | `copy` | `Copy` | `@pdxui/ui/src/shared/i18n.ts` |
| `copy-button` | `failed` | `Copy failed` | `@pdxui/ui/src/shared/i18n.ts` |
| `data-error` | `retry` | `Retry` | `@pdxui/ui/src/shared/i18n.ts` |
| `data-error` | `title` | `The data could not be loaded.` | `@pdxui/ui/src/shared/i18n.ts` |
| `data-grid` | `columns.title` | `Columns` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `detail.collapse` | `Collapse row` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `detail.column` | `Details` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `detail.expand` | `Expand row` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.addRow` | `Add` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.cancel` | `Cancel` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.delete` | `Delete` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.dialogTitle` | `Edit Record` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.edit` | `Edit` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.redo` | `Redo` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.revert` | `Revert` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.save` | `Save` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.saveAll` | `Save All` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `edit.undo` | `Undo` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `empty.title` | `No data` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `error.retry` | `Retry` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `error.title` | `The data could not be loaded.` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.addFilter` | `+ Add Filter` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.addFilterMenu` | `Add a filter on` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.after` | `After` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.all` | `All` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.apply` | `Apply` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.before` | `Before` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.between` | `Between` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.blanks` | `(Blanks)` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.clear` | `Clear` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.clearAll` | `Clear all filters` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.contains` | `Contains` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.datePlaceholder` | `Date...` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.endswith` | `Ends with` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.eq` | `Equals` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.forColumn` | `Filter {column}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.fromPlaceholder` | `From...` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.gt` | `Greater than` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.gte` | `Greater or equal` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.in` | `In` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.isnotnull` | `Is not empty` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.isnull` | `Is empty` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.last30days` | `Last 30 days` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.last7days` | `Last 7 days` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.lt` | `Less than` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.lte` | `Less or equal` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.minPlaceholder` | `Min...` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.neq` | `Not equals` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.no` | `No` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.notin` | `Not in` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.notOn` | `Not on` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.on` | `On` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.onOrAfter` | `On or after` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.onOrBefore` | `On or before` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.operatorFor` | `{column} filter: {operator}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.operatorMenu` | `{column} filter operator` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.placeholder` | `Filter...` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.remove` | `Remove filter {column}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.short.between` | `between` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.contains` | `contains` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.endswith` | `ends` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.in` | `in` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.isnotnull` | `any` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.isnull` | `empty` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.notin` | `not in` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.short.startswith` | `starts` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.startswith` | `Starts with` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.thismonth` | `This month` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.thisweek` | `This week` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.thisyear` | `This year` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.title` | `Filter: {field}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.today` | `Today` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.valuePlaceholder` | `Value...` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.yes` | `Yes` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.yesterday` | `Yesterday` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `group.by` | `Group by` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.chip` | `Group: {column}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.empty` | `(Empty)` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.none` | `None` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.remove` | `Remove group {column}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.toggle` | `{column}: {value}, {count} rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `group.toggleOne` | `{column}: {value}, {count} row` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `groupBar.dropHere` | `Drag columns here to group` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `logic.and` | `AND` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `logic.or` | `OR` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `pagination.row` | `{count} row` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `pagination.rows` | `{count} rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `pinned.bottom` | `Pinned rows, bottom` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `pinned.top` | `Pinned rows, top` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `row.actions` | `Row actions` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectAll` | `Select all` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selection.column` | `Selection` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectRow` | `Select row {n}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectScope.all` | `All {count} selected.` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectScope.clear` | `Clear selection` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectScope.page` | `{count} selected on this page.` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `selectScope.selectAll` | `Select all {total}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.asc` | `Ascending` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.desc` | `Descending` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.hint` | `{column} · Shift+click to add to the sort` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.option` | `{column}, {dir}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.position` | `Sort {n} of {total}, {dir}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `sort.remove` | `Remove sort {column}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.columns` | `Columns` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.export` | `Export` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.exportCsv` | `CSV (.csv)` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.exportMenu` | `Export as` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.exportXlsx` | `Excel (.xlsx)` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.filter` | `Filter` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.label` | `Table tools` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.reload` | `Reload` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.search` | `Search` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.sort` | `Sort` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.sortMenu` | `Sort by` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `tree.collapse` | `Hide child rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `tree.expand` | `Show child rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `date-picker` | `apply` | `Apply` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `cancel` | `Cancel` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `choose` | `Choose date` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `chooseTime` | `Choose time` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `clear` | `Clear` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `close` | `Close` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `compareToggle` | `Compare` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `done` | `Done` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `endDate` | `End date` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `nextMonth` | `Next month` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `placeholder` | `Select date` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `placeholderRange` | `Start — End` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `placeholderTime` | `Select time` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `prevMonth` | `Previous month` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `selectMonth` | `Select month` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `selectYear` | `Select year` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `startDate` | `Start date` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `today` | `Today` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `date-picker` | `weekNumber` | `W` | `@pdxui/ui/src/date-picker/date-picker-strings.ts` |
| `dialog` | `close` | `Close dialog` | `@pdxui/ui/src/shared/i18n.ts` |
| `dialog` | `label` | `Dialog` | `@pdxui/ui/src/shared/i18n.ts` |
| `drawer` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `drawer` | `label` | `Drawer` | `@pdxui/ui/src/shared/i18n.ts` |
| `dropdown-menu` | `label` | `Menu` | `@pdxui/ui/src/shared/i18n.ts` |
| `edit-drawer` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `edit-drawer` | `edit` | `Edit` | `@pdxui/ui/src/shared/i18n.ts` |
| `edit-drawer` | `new` | `New` | `@pdxui/ui/src/shared/i18n.ts` |
| `edit-drawer` | `save` | `Save` | `@pdxui/ui/src/shared/i18n.ts` |
| `empty-state` | `title` | `No data` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `actions` | `Actions` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `add` | `New` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `bulkDelete` | `Delete` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `confirm` | `Delete` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `confirmMany` | `{count, plural, one {Delete # record?} other {Delete # records?}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `confirmOne` | `Delete {label}?` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `delete` | `Delete {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `entity-grid` | `edit` | `Edit {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `error-boundary` | `maxRetries` | `Max retries reached` | `@pdxui/ui/src/shared/i18n.ts` |
| `error-boundary` | `message` | `Something went wrong.` | `@pdxui/ui/src/shared/i18n.ts` |
| `error-boundary` | `retry` | `Retry` | `@pdxui/ui/src/shared/i18n.ts` |
| `fab` | `label` | `Actions` | `@pdxui/ui/src/shared/i18n.ts` |
| `field-group` | `edit` | `Edit` | `@pdxui/ui/src/shared/i18n.ts` |
| `field-group` | `toggle` | `Show or hide section` | `@pdxui/ui/src/shared/i18n.ts` |
| `field-list` | `add` | `+ Add` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `addItem` | `Add Item` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `cellHint` | `Click to edit` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `done` | `Done` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `edit` | `Edit` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `editItem` | `Edit Item` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `editItemN` | `Edit Item #{n}` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `empty` | `No items` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `remove` | `Remove` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `fieldset` | `toggle` | `Show or hide section` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `choose` | `Choose` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `copied` | `{n, plural, one {# item copied} other {# items copied}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `copy` | `Copy` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `cut` | `Cut` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `delete` | `Delete` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `deleted` | `{n, plural, one {# item deleted} other {# items deleted}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `deleteMessage` | `This cannot be undone.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `deleteTitle` | `{n, plural, one {Delete # item?} other {Delete # items?}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `details` | `Details` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `dropHint` | `Drop files here to upload` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `empty` | `This folder is empty` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `errorConflict` | `That name is already taken.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `errorFailed` | `That did not work. Try again.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `errorForbidden` | `You are not allowed to do that.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `errorInvalid` | `That name cannot be used.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `errorNotFound` | `It is no longer there.` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `folder` | `Folder` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `folders` | `Folders` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `icons` | `Icons` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `label` | `Files` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `modified` | `Modified` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `moved` | `{n, plural, one {# item moved} other {# items moved}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `name` | `Name` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `newFolder` | `New folder` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `newFolderName` | `New folder` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `noMatch` | `Nothing here matches` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `open` | `Open` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `openNewTab` | `Open in a new tab` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `paste` | `Paste` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `preview` | `Preview` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `previewEmpty` | `Select a file to preview it` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `previewNone` | `No preview available` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `rename` | `Rename` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `renameLabel` | `New name for {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `root` | `Files` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `search` | `Search in this folder` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `selectedCount` | `{n, plural, one {# selected} other {# selected}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `size` | `Size` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `sortedAscending` | `{column}, sorted ascending` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `sortedDescending` | `{column}, sorted descending` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `toolbar` | `File actions` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `upload` | `Upload` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `uploaded` | `{n, plural, one {# file uploaded} other {# files uploaded}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `uploading` | `{n, plural, one {Uploading # file…} other {Uploading # files…}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-manager` | `view` | `View` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `drop` | `Drop files here or click to browse` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `dropFolder` | `Drop a folder here or click to browse` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `editApply` | `Apply` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `editCancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `editTitle` | `Edit {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `maxSize` | `Max {size}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `networkError` | `Network error` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `notAccepted` | `File type not accepted` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `rejected` | `{name}: {reason}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `remove` | `Remove {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `tooLarge` | `File too large (max {size})` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `tooMany` | `Too many files (max {n})` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `unreadable` | `Could not be read` | `@pdxui/ui/src/shared/i18n.ts` |
| `file-upload` | `uploadFailed` | `Upload failed ({status})` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `addFilter` | `+ Add Filter` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `clearAll` | `Clear all` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `delete` | `Delete {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `deleteShort` | `Delete` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `dialog` | `Add filter` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `editFilter` | `Edit filter: {filter}` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `name` | `Filter name` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `overwrite` | `“{name}” already exists. Overwrite it?` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `overwriteYes` | `Overwrite` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `removeFilter` | `Remove filter: {filter}` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `rename` | `Rename {name}` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `renameShort` | `Rename` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `save` | `Save` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `saveAs` | `Save as…` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `saved` | `Saved filters` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `savedEmpty` | `No saved filters` | `@pdxui/ui/src/shared/i18n.ts` |
| `filter-builder` | `selectField` | `Select field...` | `@pdxui/ui/src/shared/i18n.ts` |
| `form` | `invalid` | `{count, plural, one {# field to fix} other {# fields to fix}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `form-actions` | `reset` | `Reset` | `@pdxui/ui/src/shared/i18n.ts` |
| `form-actions` | `submit` | `Submit` | `@pdxui/ui/src/shared/i18n.ts` |
| `form-template` | `list.add` | `+ Add` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.cell` | `{label}, line {n}` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.empty` | `No items yet` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.remove` | `Remove` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.removeLine` | `Remove line {n}` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `image` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `counter` | `{current} / {total}` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `download` | `Download` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `image` | `image` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `newTab` | `Open in a new tab` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `next` | `Next image` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `previous` | `Previous image` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `view` | `View {alt}` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `zoom` | `Zoom {alt}` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/shared/i18n.ts` |
| `image` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/shared/i18n.ts` |
| `image-editor` | `add` | `Add {kind}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `addAnnotation` | `Add annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `addImage` | `Add image` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `addRedaction` | `Add redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `addSticker` | `Add {name}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `adjust` | `Adjust` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `angle` | `Angle` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `annotate` | `Annotate` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `annotation` | `annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `annotationInstructions` | `Arrow keys move the annotation; with Shift, further. Alt with the arrow keys resizes it. The square bracket keys turn it; with Shift, by 15 degrees. Enter edits a text, Delete removes the annotation, Escape clears the selection.` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `annotationText` | `Annotation text` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `arrow` | `Arrow` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `aspect` | `Aspect ratio` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `blur` | `Blur` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `bold` | `Bold` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `brightness` | `Brightness` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `bringForward` | `Bring forward` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `cancel` | `Cancel` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `contrast` | `Contrast` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `crop` | `Crop` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `cropArea` | `crop area` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `cropInstructions` | `Arrow keys move the crop area; with Shift, further. Alt with the arrow keys resizes it. Enter applies the crop, Escape puts it back.` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `cropSize` | `{width} by {height} pixels, from {x}, {y}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `deleteAnnotation` | `Delete annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `deleteRedaction` | `Delete redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `done` | `Done` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `duplicate` | `Duplicate` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `editAnnotation` | `Edit annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `ellipse` | `Ellipse` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `error` | `The image could not be opened.` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `exposure` | `Exposure` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `fill` | `Fill` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filledRegion` | `Filled region` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filter` | `Filter` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterBright` | `Bright` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterCool` | `Cool` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterFaded` | `Faded` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterInvert` | `Invert` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterMatte` | `Matte` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterMono` | `Mono` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterNoir` | `Noir` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterPastel` | `Pastel` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filters` | `Filters` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterSepia` | `Sepia` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterVintage` | `Vintage` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterVivid` | `Vivid` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `filterWarm` | `Warm` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `fit` | `Fit to view` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `flip` | `Flip` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `flipHorizontal` | `Flip horizontally` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `flipVertical` | `Flip vertically` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `fontSize` | `Font size` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `free` | `Free` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `gamma` | `Gamma` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `height` | `Height` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `hue` | `Hue` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `keepRatio` | `Keep the ratio` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `label` | `Image` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `line` | `Line` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `moveAnnotation` | `Move annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `moveRedaction` | `Move redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `none` | `None` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `opacity` | `Opacity` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `original` | `Original` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `pen` | `Pen` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `picture` | `Image` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `pixelate` | `Pixelate` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `pixelatedRegion` | `Pixelated region` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `rect` | `Rectangle` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redact` | `Redact` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redaction` | `redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redactionInstructions` | `Arrow keys move the region; with Shift, further. Alt with the arrow keys resizes it. Delete removes it, Escape clears the selection.` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redactMode` | `Change redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redo` | `Redo` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `redone` | `Redone: {step}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `reset` | `Reset` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `resetAdjustment` | `Reset {name}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `resetAdjustments` | `Reset adjustments` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `resize` | `Resize` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `resizeAnnotation` | `Resize annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `resizeRedaction` | `Resize redaction` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `rotate` | `Rotate` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `rotateLeft` | `Rotate left` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `rotateRight` | `Rotate right` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `saturation` | `Saturation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `saved` | `Saved` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `savedAs` | `Saved as {name}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `saveFailed` | `The image could not be saved.` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `select` | `Select` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `sendBackward` | `Send backward` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `sharpen` | `Sharpen` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `straighten` | `Straighten` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `stroke` | `Colour` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `strokeWidth` | `Stroke width` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `temperature` | `Temperature` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `text` | `Text` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `toolbar` | `Image tools` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `turnAnnotation` | `Turn annotation` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `undo` | `Undo` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `undone` | `Undone: {step}` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `vignette` | `Vignette` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `width` | `Width` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `infinite-scroll` | `end` | `No more data` | `@pdxui/ui/src/shared/i18n.ts` |
| `infinite-scroll` | `loading` | `Loading...` | `@pdxui/ui/src/shared/i18n.ts` |
| `inline-edit` | `cancel` | `Cancel` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `edit` | `Edit {value}` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `empty` | `Click to edit` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `label` | `Edit value` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `no` | `No` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `save` | `Save` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `yes` | `Yes` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `input` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `input` | `loading` | `Loading` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `addItem` | `＋ Add item` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `apply` | `Apply` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `edit` | `Edit…` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `empty` | `No items — use "＋ Add item" below.` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `items` | `{n, plural, one {# item} other {# items}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `none` | `empty` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `removeItem` | `Remove item {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `json-editor` | `set` | `set` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `bottom` | `Move to bottom` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `cancelled` | `Move cancelled. {title} is back in {column}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `count` | `{count}` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `countLimit` | `{count} of {limit}` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `down` | `Move down` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `dropped` | `{title} dropped. {column}, position {position} of {total}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `empty` | `No cards` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `instructions` | `Press Space or Enter to pick the card up, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel. The Move menu does the same.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `label` | `Board` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `lifted` | `{title} lifted. {column}, position {position} of {total}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `move` | `Move {title}` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `moved` | `{column}, position {position} of {total}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `moveTo` | `Move to {column}` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `refused` | `Move refused. {title} is back in {column}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `roleDescription` | `movable card` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `top` | `Move to top` | `@pdxui/ui/src/shared/i18n.ts` |
| `kanban` | `up` | `Move up` | `@pdxui/ui/src/shared/i18n.ts` |
| `list` | `empty` | `No items` | `@pdxui/ui/src/shared/i18n.ts` |
| `listbox` | `listbox` | `Options` | `@pdxui/ui/src/shared/i18n.ts` |
| `listbox` | `noResults` | `No options` | `@pdxui/ui/src/shared/i18n.ts` |
| `listbox` | `search` | `Filter options` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `allLanguages` | `All languages` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `field` | `{label} ({language})` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `label` | `Text` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `language` | `Language: {language}` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `languages` | `Languages` | `@pdxui/ui/src/shared/i18n.ts` |
| `localized-input` | `missing` | `missing` | `@pdxui/ui/src/shared/i18n.ts` |
| `mention` | `label` | `Mentions` | `@pdxui/ui/src/shared/i18n.ts` |
| `mention` | `loading` | `Loading...` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `noResults` | `No results` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `placeholder` | `Type @ to mention someone` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `suggestions` | `{n, plural, one {# suggestion} other {# suggestions}}` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `menubar` | `label` | `Menu` | `@pdxui/ui/src/shared/i18n.ts` |
| `nav-menu` | `badge` | `{label}, {badge} new` | `@pdxui/ui/src/shared/i18n.ts` |
| `nav-menu` | `label` | `Navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `nav-menu` | `noResults` | `No results` | `@pdxui/ui/src/shared/i18n.ts` |
| `nav-menu` | `resultsAvailable` | `{n, plural, one {# result available} other {# results available}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `navbar` | `mainNav` | `Main navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `navbar` | `toggle` | `Toggle menu` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `all` | `All` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `arrived` | `New notification: {title}` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `bellUnread` | `Notifications, {n} unread` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `empty` | `No notifications` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `emptyUnread` | `No unread notifications` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `filter` | `Show` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `label` | `Notifications` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `loading` | `Loading…` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `markAll` | `Mark all as read` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `remove` | `Remove {title}` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `today` | `Today` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `unread` | `Unread` | `@pdxui/ui/src/shared/i18n.ts` |
| `notification-center` | `yesterday` | `Yesterday` | `@pdxui/ui/src/shared/i18n.ts` |
| `number-input` | `caretHint` | `The arrow keys change the digit before the cursor` | `@pdxui/ui/src/shared/i18n.ts` |
| `number-input` | `decrease` | `Decrease` | `@pdxui/ui/src/shared/i18n.ts` |
| `number-input` | `increase` | `Increase` | `@pdxui/ui/src/shared/i18n.ts` |
| `number-input` | `negative` | `Negative` | `@pdxui/ui/src/shared/i18n.ts` |
| `otp-input` | `digit` | `Digit {n} of {total}` | `@pdxui/ui/src/shared/i18n.ts` |
| `otp-input` | `label` | `Verification code` | `@pdxui/ui/src/shared/i18n.ts` |
| `otp-input` | `maskedLabel` | `PIN` | `@pdxui/ui/src/shared/i18n.ts` |
| `overlay` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `overlay` | `ok` | `OK` | `@pdxui/ui/src/shared/i18n.ts` |
| `page-header` | `breadcrumb` | `Breadcrumb` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `all` | `All` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `first` | `First page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `label` | `Pagination` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `last` | `Last page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `next` | `Next page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `none` | `0 of 0` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `page` | `Page {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `pageSize` | `Rows per page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `previous` | `Previous page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pagination` | `range` | `{from}–{to} of {total}` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `fair` | `Fair` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `good` | `Good` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `hide` | `Hide password` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `show` | `Show password` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `strong` | `Strong` | `@pdxui/ui/src/shared/i18n.ts` |
| `password-input` | `weak` | `Weak` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `apply` | `Apply` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `closeFind` | `Close find` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `date` | `Date` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `download` | `Download` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `error` | `The document could not be opened.` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fieldInstructions` | `Arrow keys move the field; with Shift, further. Alt with the arrow keys resizes it. Delete removes it.` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fieldName` | `{kind}, page {page}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fieldOf` | `Field {n} of {count}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fields` | `Signature fields` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fieldsCount` | `Fields: {count}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `filled` | `filled in` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `find` | `Find in document` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `findNext` | `Next match` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `findPrevious` | `Previous match` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `finish` | `Finish` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fitPage` | `Fit page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `fitWidth` | `Fit width` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `initials` | `Initials` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `initialsTitle` | `Your initials` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `isRequired` | `required` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `label` | `PDF document` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `match` | `{n} of {count}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `movableField` | `movable field` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `next` | `Next page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `nextField` | `Next field` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `noMatches` | `No matches` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `of` | `of {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `outline` | `Outline` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `page` | `Page {n} of {count}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `pageNumber` | `Page number` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `panel` | `Side panel` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `preparingPrint` | `Preparing to print…` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `previous` | `Previous page` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `previousField` | `Previous field` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `print` | `Print` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `printError` | `The document could not be printed.` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `readyToFinish` | `Every required field is filled in` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `removeField` | `Remove field` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `required` | `Required` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `requiredLeft` | `Required fields left: {n}` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `rotate` | `Rotate clockwise` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `signature` | `Signature` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `signatureTitle` | `Your signature` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `signing` | `Signing` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `text` | `Text` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `thumbnails` | `Thumbnails` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `toolbar` | `Document tools` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `zoom` | `Zoom` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/shared/i18n.ts` |
| `pdf-viewer` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/shared/i18n.ts` |
| `popconfirm` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `popconfirm` | `confirm` | `Confirm` | `@pdxui/ui/src/shared/i18n.ts` |
| `popconfirm` | `title` | `Are you sure?` | `@pdxui/ui/src/shared/i18n.ts` |
| `popover` | `label` | `Popover` | `@pdxui/ui/src/shared/i18n.ts` |
| `progress` | `label` | `Progress` | `@pdxui/ui/src/shared/i18n.ts` |
| `rating` | `label` | `Rating` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `customRule` | `Custom rule` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `endsAfter` | `After` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `endsOn` | `On` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `every` | `Every` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `everyDay` | `Every day` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `everyMonth` | `Every month` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `everyWeek` | `Every week` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `everyYear` | `Every year` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `label` | `Repeat` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `monthlyOn` | `On` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `nth1` | `first` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `nth2` | `second` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `nth3` | `third` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `nth4` | `fourth` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `nthLast` | `last` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `onDays` | `On` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `onLastMonthDay` | `The last day` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `onMonthDay` | `Day {day}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `onNthWeekday` | `The {nth} {weekday}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `repeatEnds` | `Ends` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `repeatNever` | `Never` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `repeats` | `Repeats` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `repeatUntil` | `End repeat` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryCount` | `{rule}, {n, plural, one {once} other {# times}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryCustom` | `Custom rule` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryDaily` | `{n, plural, one {Every day} other {Every # days}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryMonthly` | `{n, plural, one {Every month} other {Every # months}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryNone` | `Does not repeat` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryOnDays` | `{rule} on {days}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryOnLastMonthDay` | `{rule} on the last day` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryOnMonthDay` | `{rule} on day {day}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryOnNthWeekday` | `{rule} on the {nth} {weekday}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryUntil` | `{rule}, until {date}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryWeekly` | `{n, plural, one {Every week} other {Every # weeks}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `summaryYearly` | `{n, plural, one {Every year} other {Every # years}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `times` | `Times` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `unitDays` | `days` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `unitMonths` | `months` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `unitWeeks` | `weeks` | `@pdxui/ui/src/shared/i18n.ts` |
| `recurrence-editor` | `unitYears` | `years` | `@pdxui/ui/src/shared/i18n.ts` |
| `relation-picker` | `add` | `Add selected` | `@pdxui/ui/src/shared/i18n.ts` |
| `relation-picker` | `selected` | `{n} selected` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `addColumnAfter` | `Insert column after` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `addColumnBefore` | `Insert column before` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `addRowAfter` | `Insert row below` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `addRowBefore` | `Insert row above` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `align` | `Text alignment` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `alignCenter` | `Align center` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `alignFull` | `Align full` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `alignLeft` | `Align left` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `alignRight` | `Align right` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `altRequired` | `Describe the image, or mark it decorative` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `apply` | `Apply` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `bold` | `Bold` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `bulletList` | `Bullet list` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `clearFormatting` | `Clear formatting` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `closeFind` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `code` | `Code` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `codeblock` | `Code block` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorAccent` | `Accent` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorDanger` | `Danger` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorInfo` | `Info` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorMuted` | `Muted` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorPrimary` | `Primary` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorSuccess` | `Success` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `colorWarning` | `Warning` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `customColor` | `Custom color` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `deleteColumn` | `Delete column` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `deleteRow` | `Delete row` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `deleteTable` | `Delete table` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `emojiActivities` | `Activities` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiAnimals` | `Animals and nature` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiFlags` | `Flags` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiFood` | `Food and drink` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiLoading` | `Loading emoji…` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiObjects` | `Objects` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiPeople` | `People and body` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiSmileys` | `Smileys and emotion` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiSymbols` | `Symbols` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiTab` | `Emoji` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `emojiTravel` | `Travel and places` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `find` | `Find` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `findCount` | `{current} of {total}` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `findNext` | `Next match` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `findPrevious` | `Previous match` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `findReplace` | `Find and replace` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `fullscreen` | `Full screen` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `greekAlpha` | `alpha` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekBeta` | `beta` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekCapital` | `Greek capital letter {name}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekChi` | `chi` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekDelta` | `delta` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekEpsilon` | `epsilon` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekEta` | `eta` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekGamma` | `gamma` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekIota` | `iota` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekKappa` | `kappa` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekLambda` | `lambda` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekMu` | `mu` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekNu` | `nu` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekOmega` | `omega` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekOmicron` | `omicron` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekPhi` | `phi` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekPi` | `pi` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekPsi` | `psi` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekRho` | `rho` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekSigma` | `sigma` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekSmall` | `Greek small letter {name}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekTau` | `tau` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekTheta` | `theta` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekUpsilon` | `upsilon` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekXi` | `xi` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `greekZeta` | `zeta` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `groupBlocks` | `Blocks` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `groupEditing` | `Editing` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `groupLists` | `Lists` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `groupText` | `Text` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `hardBreak` | `Line break` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading` | `Heading` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading1` | `Heading 1` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading2` | `Heading 2` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading3` | `Heading 3` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading4` | `Heading 4` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading5` | `Heading 5` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `heading6` | `Heading 6` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `highlight` | `Highlight` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `highlightColor` | `Highlight color` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `hr` | `Horizontal rule` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `image` | `Insert image` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `imageAlt` | `Alt text` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `imageDecorative` | `Decorative (no alt text)` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `imageFromUrl` | `From URL` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `imageUrl` | `Image URL` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `imageWidth` | `Width (px)` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `indent` | `Increase indent` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `insert` | `Insert` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `insertSymbol` | `Special characters` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `insertTable` | `Insert table` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `insertVariable` | `Insert variable` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `invalidUrl` | `Enter a valid address` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `invalidWidth` | `Enter a width in whole pixels` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `italic` | `Italic` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `label` | `Rich text editor` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `latinAe` | `Latin small letter ae` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinCapital` | `Latin capital letter {letter} with {mark}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinOe` | `Latin small ligature oe` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinSharpS` | `Latin small letter sharp s` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinSmall` | `Latin small letter {letter} with {mark}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `link` | `Link` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `linkNewTab` | `Open in a new tab` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `linkText` | `Text` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `linkUrl` | `Link URL` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `list` | `List` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `markAcute` | `acute` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCaron` | `caron` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCedilla` | `cedilla` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCircumflex` | `circumflex` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markDiaeresis` | `diaeresis` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markGrave` | `grave` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markRing` | `ring above` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markStroke` | `stroke` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markTilde` | `tilde` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `matchCase` | `Match case` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `more` | `More` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `noResults` | `No results` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `orderedList` | `Ordered list` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `outdent` | `Decrease indent` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `print` | `Print` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `quote` | `Blockquote` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `recentSymbols` | `Recently used` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `redo` | `Redo` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `removeColor` | `Remove color` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `removeImage` | `Remove image` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `removeLink` | `Remove link` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `replace` | `Replace` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `replaceAll` | `Replace all` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `replaceWith` | `Replace with` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `selectAll` | `Select all` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `shortcuts` | `Keyboard shortcuts` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `source` | `View HTML source` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `strike` | `Strikethrough` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `subscript` | `Subscript` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `suggestionClose` | `Close suggestions` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `suggestionInsert` | `Insert suggestion` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `suggestionNext` | `Next suggestion` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `suggestionPrevious` | `Previous suggestion` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `superscript` | `Superscript` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `symbolAlmostEqual` | `Almost equal to` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowDown` | `Downwards arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowLeft` | `Leftwards arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowLeftRight` | `Left right arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowRight` | `Rightwards arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowUp` | `Upwards arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolArrowUpDown` | `Up down arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolBitcoin` | `Bitcoin sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolBullet` | `Bullet` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolCent` | `Cent sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolCopyright` | `Copyright sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolCurrency` | `Currency sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDagger` | `Dagger` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDegree` | `Degree sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDivide` | `Division sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDoubleArrowLeftRight` | `Left right double arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDoubleArrowRight` | `Rightwards double arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolDoubleDagger` | `Double dagger` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolEllipsis` | `Ellipsis` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolEmDash` | `Em dash` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolEnDash` | `En dash` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolEuro` | `Euro sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolGreaterEqual` | `Greater-than or equal to` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolGuillemetLeft` | `Left-pointing double angle quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolGuillemetRight` | `Right-pointing double angle quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolHalf` | `One half` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolInfinity` | `Infinity` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolIntegral` | `Integral` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolInvertedExclamation` | `Inverted exclamation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolInvertedQuestion` | `Inverted question mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolLeftDoubleQuote` | `Left double quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolLeftSingleQuote` | `Left single quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolLessEqual` | `Less-than or equal to` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolLira` | `Turkish lira sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolLowQuote` | `Double low-9 quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolMiddleDot` | `Middle dot` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolMinus` | `Minus sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolNotEqual` | `Not equal to` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolPerMille` | `Per mille sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolPilcrow` | `Pilcrow sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolPlusMinus` | `Plus-minus sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolPound` | `Pound sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolQuarter` | `One quarter` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolRegistered` | `Registered sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolResults` | `{n, plural, one {# result} other {# results}}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolReturnArrow` | `Return arrow` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolRightDoubleQuote` | `Right double quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolRightSingleQuote` | `Right single quotation mark` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolRuble` | `Ruble sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolRupee` | `Indian rupee sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsArrows` | `Arrows` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsCurrency` | `Currency` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSearch` | `Search characters` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSection` | `Section sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsGreek` | `Greek letters` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsLatin` | `Latin letters` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsMath` | `Math` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsPunctuation` | `Punctuation and typography` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSquareRoot` | `Square root` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolsTab` | `Symbols` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSum` | `Summation` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSuperOne` | `Superscript one` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSuperThree` | `Superscript three` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolSuperTwo` | `Superscript two` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolThreeQuarters` | `Three quarters` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolTimes` | `Multiplication sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolTradeMark` | `Trade mark sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolWon` | `Won sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `symbolYen` | `Yen sign` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `table` | `Table` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `tableSize` | `{rows} × {cols}` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `taskList` | `Task list` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `textColor` | `Text color` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `toggleHeaderRow` | `Header row` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `toggleReplace` | `Toggle replace` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `toolbar` | `Text formatting` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `underline` | `Underline` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `undo` | `Undo` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `undoInputRule` | `Undo automatic formatting` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `variables` | `Variables` | `@pdxui/ui/src/shared/i18n.ts` |
| `rich-text` | `wholeWord` | `Whole word` | `@pdxui/ui/src/shared/i18n.ts` |
| `router` | `backHome` | `← Back to home` | `@pdxui/router/src/outlet.ts` |
| `router` | `error` | `Error {code}` | `@pdxui/router/src/outlet.ts` |
| `router` | `loaderFailed` | `This page could not load its data` | `@pdxui/router/src/outlet.ts` |
| `router` | `loadFailed` | `Failed to load page: {message}` | `@pdxui/router/src/outlet.ts` |
| `router` | `loading` | `Loading...` | `@pdxui/router/src/outlet.ts` |
| `router` | `notFound` | `Page not found` | `@pdxui/router/src/outlet.ts` |
| `router` | `retry` | `Try again` | `@pdxui/router/src/outlet.ts` |
| `scheduler` | `agenda` | `Agenda` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `allDay` | `All day` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `applyTo` | `Apply to` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `cancel` | `Cancel` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `cancelled` | `Move cancelled. {title} is back.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `created` | `{title} created` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `createInstructions` | `Shift and the arrow keys select empty slots, Enter creates an event over them, and Escape cancels.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `day` | `Day` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `dayName` | `{date}, {count, plural, =0 {no events} one {# event} other {# events}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `daysView` | `{count} days` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `delete` | `Delete` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `deleted` | `{title} deleted` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `editEvent` | `Edit event` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `endBeforeStart` | `The end must come after the start.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `endColumn` | `End` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `endDate` | `End date` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `endsField` | `Ends` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `endTime` | `End time` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `eventName` | `{title}, {when}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `eventNameTimeFirst` | `{time} {title}, {when}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `export` | `Export` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `exportCsv` | `CSV (.csv)` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `exportIcs` | `iCalendar (.ics)` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `exportXlsx` | `Excel (.xlsx)` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `instructions` | `Press Space to pick the event up, the arrow keys to move it, Shift and the arrow keys to move its end, Alt, Shift and the arrow keys to move its start, Space or Enter to drop it, and Escape to cancel.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `label` | `Scheduler` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `lifted` | `{title} lifted. {when}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `menu` | `Change {title}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `month` | `Month` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `more` | `+{count} more` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `moreName` | `{count, plural, one {# more event} other {# more events}}, {date}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `moved` | `{title} moved` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `moveItem` | `Move` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `newEvent` | `New event` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `next` | `Next period` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `noEvents` | `No events in this period` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `notesField` | `Notes` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `overlapRefused` | `{title} not changed: it would overlap {count, plural, one {# event} other {# events}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `picked` | `{title} picked up. Choose the slot to move it to, or press Escape.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `pickedResize` | `{title} picked up. Choose the slot it should end in, or press Escape.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `previous` | `Previous period` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `print` | `Print` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `refused` | `{title} not changed` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `resized` | `{title} resized` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `resizeItem` | `Resize` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `resource` | `Resource` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `save` | `Save` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `saved` | `{title} saved` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `selectCancelled` | `Selection cancelled.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `selected` | `{when} selected.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `startColumn` | `Start` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `startDate` | `Start date` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `startsField` | `Starts` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `startTime` | `Start time` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `thisOccurrence` | `This occurrence` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `time` | `Time` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `timeline` | `Timeline` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `titleField` | `Title` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `titleRequired` | `Give the event a title.` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `today` | `Today` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `toolbar` | `Calendar` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `viewMenu` | `View: {view}` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `views` | `View` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `week` | `Week` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `wholeSeries` | `The whole series` | `@pdxui/ui/src/shared/i18n.ts` |
| `scheduler` | `year` | `Year` | `@pdxui/ui/src/shared/i18n.ts` |
| `search-input` | `clear` | `Clear search` | `@pdxui/ui/src/shared/i18n.ts` |
| `search-input` | `placeholder` | `Search...` | `@pdxui/ui/src/shared/i18n.ts` |
| `search-input` | `searching` | `Searching` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `create` | `Create "{query}"` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `listbox` | `Options` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `loading` | `Loading` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `noResults` | `No results` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `optionsAvailable` | `{n, plural, one {# option available} other {# options available}}` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `remove` | `Remove {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `search` | `Search...` | `@pdxui/ui/src/shared/i18n.ts` |
| `select` | `selected` | `{n} selected` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `addCondition` | `+ Add condition` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `and` | `AND` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `apply` | `Apply` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `columns` | `Columns` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `date` | `Date...` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `from` | `From…` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `loading` | `Loading…` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `noMatches` | `No matches` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `or` | `OR` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `removeCondition` | `- Remove condition` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `search` | `Search…` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `select` | `Select…` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `selectAll` | `Select all` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `to` | `To…` | `@pdxui/ui/src/shared/i18n.ts` |
| `shared` | `value` | `Value...` | `@pdxui/ui/src/shared/i18n.ts` |
| `sidebar` | `label` | `Sidebar` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `cleared` | `Signature cleared` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `draw` | `Draw` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `empty` | `{label}, empty` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `label` | `Signature` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `placeholder` | `Sign here` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `signed` | `{label}, signed` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `type` | `Type` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `typeLabel` | `Type your name` | `@pdxui/ui/src/shared/i18n.ts` |
| `signature-pad` | `undo` | `Undo` | `@pdxui/ui/src/shared/i18n.ts` |
| `slider` | `maximum` | `Maximum` | `@pdxui/ui/src/shared/i18n.ts` |
| `slider` | `maximumOf` | `{label}, maximum` | `@pdxui/ui/src/shared/i18n.ts` |
| `slider` | `minimum` | `Minimum` | `@pdxui/ui/src/shared/i18n.ts` |
| `slider` | `minimumOf` | `{label}, minimum` | `@pdxui/ui/src/shared/i18n.ts` |
| `slider` | `value` | `Value` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `cancelled` | `Reorder cancelled.` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `draggable` | `draggable` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `dropped` | `{label} dropped.` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `instructions` | `Press Space or Enter to lift the item, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel.` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `lifted` | `{label} lifted.` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `position` | `Position {position} of {total}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `sortable-list` | `reorder` | `Reorder {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `sparkline` | `empty` | `No data` | `@pdxui/ui/src/shared/i18n.ts` |
| `sparkline` | `separator` | `, ` | `@pdxui/ui/src/shared/i18n.ts` |
| `sparkline` | `summary` | `Trend: {values}, last {last}` | `@pdxui/ui/src/shared/i18n.ts` |
| `sparkline` | `summaryLong` | `Trend of {n} values from {first} to {last}, low {min}, high {max}` | `@pdxui/ui/src/shared/i18n.ts` |
| `spinner` | `loading` | `Loading` | `@pdxui/ui/src/shared/i18n.ts` |
| `split-button` | `menu` | `More actions` | `@pdxui/ui/src/shared/i18n.ts` |
| `splitter` | `label` | `Resize panels` | `@pdxui/ui/src/shared/i18n.ts` |
| `switch` | `label` | `Toggle` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `add` | `Add tab` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `close` | `Close` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `closeAfter` | `Close tabs after this one` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `closeOthers` | `Close other tabs` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `more` | `More tabs` | `@pdxui/ui/src/shared/i18n.ts` |
| `tabs` | `moved` | `{label}, position {position} of {total}.` | `@pdxui/ui/src/shared/i18n.ts` |
| `tag-input` | `add` | `Add tag` | `@pdxui/ui/src/shared/i18n.ts` |
| `tag-input` | `added` | `{tag} added` | `@pdxui/ui/src/shared/i18n.ts` |
| `tag-input` | `label` | `Tag input` | `@pdxui/ui/src/shared/i18n.ts` |
| `tag-input` | `remove` | `Remove {tag}` | `@pdxui/ui/src/shared/i18n.ts` |
| `tag-input` | `removed` | `{tag} removed` | `@pdxui/ui/src/shared/i18n.ts` |
| `time-picker` | `choose` | `Choose a time` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `decrement` | `Decrement` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `empty` | `No time` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `hour` | `Hour` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `increment` | `Increment` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `label` | `Time picker` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `minute` | `Minute` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `period` | `AM/PM` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `second` | `Second` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `timeline` | `error` | `error` | `@pdxui/ui/src/shared/i18n.ts` |
| `timeline` | `info` | `info` | `@pdxui/ui/src/shared/i18n.ts` |
| `timeline` | `pending` | `In progress...` | `@pdxui/ui/src/shared/i18n.ts` |
| `timeline` | `success` | `success` | `@pdxui/ui/src/shared/i18n.ts` |
| `timeline` | `warning` | `warning` | `@pdxui/ui/src/shared/i18n.ts` |
| `toast` | `dismiss` | `Dismiss` | `@pdxui/ui/src/shared/i18n.ts` |
| `toolbar` | `label` | `Toolbar` | `@pdxui/ui/src/shared/i18n.ts` |
| `transfer` | `label` | `Transfer` | `@pdxui/ui/src/shared/i18n.ts` |
| `transfer` | `moveAllLeft` | `Move all to source` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `moveAllRight` | `Move all to target` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `moveLeft` | `Move to source` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `moveRight` | `Move to target` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `noData` | `No data` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `noMatch` | `No match` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `search` | `Search` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `searchIn` | `Search {list}` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `selectAll` | `Select all` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `source` | `Source` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `transfer` | `target` | `Target` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
| `tree-select` | `clear` | `Clear` | `@pdxui/ui/src/shared/i18n.ts` |
| `tree-select` | `collapse` | `Collapse {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `tree-select` | `expand` | `Expand {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `tree-select` | `noData` | `No data` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `noMatch` | `No match` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `placeholder` | `Select...` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `search` | `Search...` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `wizard` | `back` | `Back` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `complete` | `Complete` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `navigation` | `Wizard navigation` | `@pdxui/ui/src/shared/i18n.ts` |
| `wizard` | `next` | `Next` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `stepAnnounce` | `Step {current} of {total}: {label}` | `@pdxui/ui/src/shared/i18n.ts` |
| `wizard` | `stepOf` | `Step {current} of {total}` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `steps` | `Wizard steps` | `@pdxui/ui/src/shared/i18n.ts` |
