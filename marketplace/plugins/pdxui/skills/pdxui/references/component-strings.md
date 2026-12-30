# Component strings — every key, its English default, where it is declared

> Generated from the sources. 1708 keys in 121 translation namespaces.

Override any of them with **one** call, **before the app mounts** — see the recipe "An app that is not in
English":

```js
import { setLocaleStrings } from '@pdxui/core';
setLocaleStrings({ dialog: { close: 'Chiudi' }, pagination: { previous: 'Precedente' } });
```

There is one registry. The last column only says where the English default is written: each component
declares its own, in a `<name>-strings.ts` beside it that loads with it; the grid in
`data-grid/grid-i18n.ts`, the router in its outlet. An override reaches every one the same way. `{n}`
and the other `{name}`s are placeholders, filled at render: keep them in the translation.

| component | key | English default | declared in |
|---|---|---|---|
| `alert-dialog` | `cancel` | `Cancel` | `@pdxui/ui/src/alert-dialog/alert-dialog-strings.ts` |
| `alert-dialog` | `confirm` | `Confirm` | `@pdxui/ui/src/alert-dialog/alert-dialog-strings.ts` |
| `alert-dialog` | `title` | `Are you sure?` | `@pdxui/ui/src/alert-dialog/alert-dialog-strings.ts` |
| `alert-dialog` | `typeToConfirm` | `Type {text} to confirm:` | `@pdxui/ui/src/alert-dialog/alert-dialog-strings.ts` |
| `app-layout` | `aside` | `Secondary` | `@pdxui/ui/src/app-layout/app-layout-strings.ts` |
| `app-layout` | `mainNav` | `Main navigation` | `@pdxui/ui/src/app-layout/app-layout-strings.ts` |
| `app-shell` | `all` | `All` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `close` | `Close` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `collapse` | `Collapse navigation` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `expand` | `Expand navigation` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `favourites` | `Favourites` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `menu` | `Menu` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `nav` | `Main navigation` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `noMatch` | `Nothing matches “{query}”` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `pin` | `Pin {name}` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `recent` | `Recent` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `app-shell` | `search` | `Search` | `@pdxui/ui/src/app-shell/app-shell-strings.ts` |
| `auto-form` | `reset` | `Reset` | `@pdxui/ui/src/auto-form/auto-form-strings.ts` |
| `auto-form` | `submit` | `Save` | `@pdxui/ui/src/auto-form/auto-form-strings.ts` |
| `autocomplete` | `clear` | `Clear` | `@pdxui/ui/src/autocomplete/autocomplete-strings.ts` |
| `autocomplete` | `noResults` | `No results` | `@pdxui/ui/src/autocomplete/autocomplete-strings.ts` |
| `autocomplete` | `resultsAvailable` | `{n, plural, one {# result available} other {# results available}}` | `@pdxui/ui/src/autocomplete/autocomplete-strings.ts` |
| `avatar-group` | `member` | `Member {n}` | `@pdxui/ui/src/avatar-group/avatar-group-strings.ts` |
| `avatar-group` | `more` | `{count} more` | `@pdxui/ui/src/avatar-group/avatar-group-strings.ts` |
| `badge` | `indicator` | `{variant} indicator` | `@pdxui/ui/src/badge/badge-strings.ts` |
| `banner` | `close` | `Close` | `@pdxui/ui/src/banner/banner-strings.ts` |
| `barcode` | `invalid` | `Invalid barcode` | `@pdxui/ui/src/barcode/barcode-strings.ts` |
| `block-editor` | `actions` | `Block actions` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `add` | `Add block` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `bullet` | `Bullet` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `change` | `Turn into` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `check` | `Complete task {index}` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `close` | `Close` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `code` | `Code` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `count` | `{count} blocks` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `down` | `Move down` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `duplicate` | `Duplicate` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `edit` | `Edit` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `empty` | `No matching commands` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `field` | `{type} {index}` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `heading` | `Heading` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `hint` | `Write, or type / for commands` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `image` | `Image caption` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `insert` | `Insert below` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `invalid` | `Unable to open the document. Check the format and block IDs.` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `jump` | `Go to block` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `missing` | `Media unavailable · {ref}` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `next` | `Next blocks` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `preview` | `Preview` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `previous` | `Previous blocks` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `quote` | `Quote` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `range` | `{first}–{last} of {total}` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `redo` | `Redo` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `remove` | `Delete` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `search` | `Find a command` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `shortcut` | `Type / on an empty line to choose a block type.` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `single` | `{count} block` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `task` | `Checklist` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `text` | `Paragraph` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `title` | `Document` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `unavailable` | `Dragging is unavailable. Use Move up and Move down instead.` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `undo` | `Undo` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `block-editor` | `up` | `Move up` | `@pdxui/ui/src/block-editor/block-editor-strings.ts` |
| `bottom-nav` | `badge` | `{badge} {label}` | `@pdxui/ui/src/bottom-nav/bottom-nav-strings.ts` |
| `bottom-nav` | `label` | `Bottom navigation` | `@pdxui/ui/src/bottom-nav/bottom-nav-strings.ts` |
| `bottom-sheet` | `close` | `Close` | `@pdxui/ui/src/bottom-sheet/bottom-sheet-strings.ts` |
| `bottom-sheet` | `handle` | `Sheet height` | `@pdxui/ui/src/bottom-sheet/bottom-sheet-strings.ts` |
| `bottom-sheet` | `height` | `{percent}% of the screen` | `@pdxui/ui/src/bottom-sheet/bottom-sheet-strings.ts` |
| `bottom-sheet` | `label` | `Bottom sheet` | `@pdxui/ui/src/bottom-sheet/bottom-sheet-strings.ts` |
| `breadcrumb` | `expand` | `Show path` | `@pdxui/ui/src/breadcrumb/breadcrumb-strings.ts` |
| `breadcrumb` | `label` | `Breadcrumb` | `@pdxui/ui/src/breadcrumb/breadcrumb-strings.ts` |
| `bulk-actions` | `clearSelection` | `Clear selection` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `failed` | `{count} failed` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `failedItem` | `{id}: {reason}` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `label` | `Bulk actions` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `retryFailed` | `Retry failed` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `selected` | `{count} selected` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `bulk-actions` | `succeeded` | `{count} succeeded` | `@pdxui/ui/src/bulk-actions/bulk-actions-strings.ts` |
| `calendar` | `label` | `Calendar` | `@pdxui/ui/src/calendar/calendar-strings.ts` |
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
| `captcha` | `cancel` | `Cancel` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `expired` | `Response expired. Try again.` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `failed` | `Verification failed. Try again.` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `idle` | `Choose a verification method.` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `pending` | `Verification in progress…` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `ready` | `Response ready to submit.` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `reset` | `Reset` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `captcha` | `unavailable` | `Verification unavailable.` | `@pdxui/ui/src/captcha/captcha-strings.ts` |
| `carousel` | `goToSlide` | `Go to slide {n}` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `label` | `Carousel` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `next` | `Next slide` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `previous` | `Previous slide` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `slide` | `{n} of {total}` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `startRotation` | `Start slide rotation` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `carousel` | `stopRotation` | `Stop slide rotation` | `@pdxui/ui/src/carousel/carousel-strings.ts` |
| `cascader` | `clear` | `Clear` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `level` | `Level {n}` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `loading` | `Loading...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `noData` | `No data` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `noMatch` | `No match` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `placeholder` | `Select...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `results` | `Search results` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `search` | `Search...` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `cascader` | `searchLabel` | `Search options` | `@pdxui/ui/src/cascader/cascader-strings.ts` |
| `chart` | `bullet` | `{label}: {measure} of target {target}, in band {band}` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `category` | `Category` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `dataRows` | `View chart data ({n} rows)` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `gauge` | `{label}: {value} of {min}–{max}` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `gaugeLabel` | `Gauge` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `incoming` | `in` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `legend` | `Legend` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `noTarget` | `none` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `outgoing` | `out` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `points` | `, {n} data points` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `selected` | `selected` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `summary` | `{type} chart` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `treemapPath` | `Treemap levels` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chart` | `treemapRoot` | `All` | `@pdxui/ui/src/chart/chart-strings.ts` |
| `chat` | `agent` | `Support` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `assistant` | `Assistant` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `empty` | `Start a conversation` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `failed` | `Could not finish the reply.` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `historyFailed` | `Could not load messages.` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `input` | `Message` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `latest` | `Latest messages` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `loading` | `Loading messages…` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `pending` | `Replying…` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `placeholder` | `Write a message…` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `regenerate` | `Regenerate` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `retry` | `Try again` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `send` | `Send message` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `stop` | `Stop reply` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `stopped` | `Reply stopped` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `suggestions` | `Suggested messages` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `system` | `Update` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `title` | `Conversation` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chat` | `user` | `You` | `@pdxui/ui/src/chat/chat-strings.ts` |
| `chip` | `remove` | `Remove {label}` | `@pdxui/ui/src/chip/chip-strings.ts` |
| `code-editor` | `all` | `Replace all` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `analysis` | `Unable to check this version of the file.` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `code` | `Source code` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `cursor` | `Ln {line}, Col {column}` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `find` | `Find` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `go` | `Go to line` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `issues` | `Diagnostics` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `lines` | `{count} lines` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `load` | `The editor could not load.` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `missing` | `No matches` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `next` | `Next` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `noHints` | `No matching suggestions` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `previous` | `Previous` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `readonly` | `Read only` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `redo` | `Redo` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `replace` | `Replace` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `retry` | `Try again` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `undo` | `Undo` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-editor` | `with` | `Replace with` | `@pdxui/ui/src/code-editor/code-editor-strings.ts` |
| `code-scanner` | `camera` | `Camera unavailable.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `choose` | `Choose image` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `decode` | `Cannot read the code.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `denied` | `Camera permission denied.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `found` | `Code read` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `image` | `Cannot open this image.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `none` | `No matching code found.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `reading` | `Scanning…` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `start` | `Start camera` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `stop` | `Stop` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-scanner` | `unsupported` | `Code scanning is unavailable for this format.` | `@pdxui/ui/src/code-scanner/scanner-strings.ts` |
| `code-viewer` | `close` | `Close search` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `code` | `Source code` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `collapse` | `Exit full screen` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `expand` | `Full screen` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `files` | `Source files` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `find` | `Find in file` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `missing` | `No matches` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `more` | `Show more lines` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `next` | `Next match` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `plain` | `Showing plain text` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `previous` | `Previous match` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `previousLines` | `Show previous lines` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `code-viewer` | `wrap` | `Wrap lines` | `@pdxui/ui/src/code-viewer/code-viewer-strings.ts` |
| `color-gradient` | `add` | `Add stop` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `angle` | `Angle` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `gradient` | `Gradient` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `invalid` | `Unsupported gradient.` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `position` | `Position` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `remove` | `Remove stop` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `reset` | `Reset` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `reverse` | `Reverse` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-gradient` | `stop` | `Color stop` | `@pdxui/ui/src/color-gradient/color-gradient-strings.ts` |
| `color-picker` | `area` | `Saturation {s}%, brightness {v}%, {color}` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `clear` | `Clear color` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `color` | `Color` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `dialog` | `Color picker` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `hex` | `Hex color` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `hue` | `Hue` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `opacity` | `Opacity` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `pick` | `Pick color` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `color-picker` | `presets` | `Color presets` | `@pdxui/ui/src/color-picker/color-picker-strings.ts` |
| `command` | `close` | `Close` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `commands` | `Commands` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `commandsAvailable` | `{n, plural, one {# command available} other {# commands available}}` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `empty` | `No results found.` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `navigate` | `Navigate` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `noResults` | `No results` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `palette` | `Command palette` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `placeholder` | `Type a command...` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `primaryShortcut` | `Ctrl / ⌘` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `search` | `Search commands` | `@pdxui/ui/src/command/command-strings.ts` |
| `command` | `select` | `Select` | `@pdxui/ui/src/command/command-strings.ts` |
| `context-menu` | `label` | `Context menu` | `@pdxui/ui/src/context-menu/context-menu-strings.ts` |
| `copy-button` | `copied` | `Copied` | `@pdxui/ui/src/copy-button/copy-button-strings.ts` |
| `copy-button` | `copy` | `Copy` | `@pdxui/ui/src/copy-button/copy-button-strings.ts` |
| `copy-button` | `failed` | `Copy failed` | `@pdxui/ui/src/copy-button/copy-button-strings.ts` |
| `data-error` | `retry` | `Retry` | `@pdxui/ui/src/shared/data-error-strings.ts` |
| `data-error` | `title` | `The data could not be loaded.` | `@pdxui/ui/src/shared/data-error-strings.ts` |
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
| `data-grid` | `error.retry` | `Retry` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `error.title` | `The data could not be loaded.` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.addFilter` | `+ Add Filter` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.addFilterMenu` | `Add a filter on` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.after` | `After` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.all` | `All` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.apply` | `Apply` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.before` | `Before` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.between` | `Between` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.blanks` | `(Blanks)` | `@pdxui/ui/src/shared/filter-strings.ts` |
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
| `data-grid` | `filter.no` | `No` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.notin` | `Not in` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.notOn` | `Not on` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.on` | `On` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.onOrAfter` | `On or after` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.onOrBefore` | `On or before` | `@pdxui/ui/src/shared/filter-strings.ts` |
| `data-grid` | `filter.operatorFor` | `{column} filter: {operator}` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `filter.operatorMenu` | `{column} filter operator` | `@pdxui/ui/src/shared/filter-strings.ts` |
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
| `data-grid` | `filter.yes` | `Yes` | `@pdxui/ui/src/shared/filter-strings.ts` |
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
| `data-grid` | `toolbar.exportPdf` | `PDF` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.exportXlsx` | `Excel (.xlsx)` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.filter` | `Filter` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.label` | `Table tools` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.reload` | `Reload` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.search` | `Search` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.sort` | `Sort` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `toolbar.sortMenu` | `Sort by` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `tree.collapse` | `Hide child rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `tree.expand` | `Show child rows` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `width.all` | `Reset all column widths` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `width.hint` | `Drag to resize. Double-click to reset. Right-click for width options.` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `width.menu` | `Column widths` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `width.one` | `Reset this column` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
| `data-grid` | `width.pair` | `Reset these two columns` | `@pdxui/ui/src/data-grid/grid-i18n.ts` |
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
| `diagram` | `board` | `Whiteboard` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `failed` | `Could not open this document.` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `fit` | `Fit` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `label` | `Diagram` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `larger` | `Zoom in` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `map` | `Board overview` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `next` | `Next section` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `note` | `New note` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `pen` | `Pen` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `redo` | `Redo` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `smaller` | `Zoom out` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `stroke` | `Sketch` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `text` | `Item text` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram` | `undo` | `Undo` | `@pdxui/ui/src/diagram/diagram-strings.ts` |
| `diagram-resize` | `ne` | `Resize {name}, top right` | `@pdxui/ui/src/diagram/resize-strings.ts` |
| `diagram-resize` | `nw` | `Resize {name}, top left` | `@pdxui/ui/src/diagram/resize-strings.ts` |
| `diagram-resize` | `se` | `Resize {name}, bottom right` | `@pdxui/ui/src/diagram/resize-strings.ts` |
| `diagram-resize` | `sw` | `Resize {name}, bottom left` | `@pdxui/ui/src/diagram/resize-strings.ts` |
| `dialog` | `close` | `Close dialog` | `@pdxui/ui/src/dialog/dialog-strings.ts` |
| `dialog` | `label` | `Dialog` | `@pdxui/ui/src/dialog/dialog-strings.ts` |
| `diff-viewer` | `add` | `Added` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `after` | `After` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `all` | `Show full file` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `before` | `Before` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `changes` | `{count} changes` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `coarse` | `Extensive changes. Some edits are grouped together.` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `collapse` | `Changes only` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `empty` | `No changes` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `expand` | `Show {count} unchanged lines` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `file` | `Review file` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `find` | `Find in both versions` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `layout` | `Layout` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `missing` | `No matches` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `newLine` | `Updated line {line}` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `next` | `Next match` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `nextChange` | `Next change` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `nextPage` | `Next page` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `noBreak` | `No final newline` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `oldLine` | `Original line {line}` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `one` | `1 change` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `position` | `Change {position} of {count}` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `prevChange` | `Previous change` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `previous` | `Previous match` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `previousPage` | `Previous page` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `range` | `{first}–{last} of {total}` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `remove` | `Removed` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `spaces` | `Ignore whitespace` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `split` | `Split` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `title` | `Changes` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `diff-viewer` | `unified` | `Unified` | `@pdxui/ui/src/diff-viewer/diff-viewer-strings.ts` |
| `drawer` | `close` | `Close` | `@pdxui/ui/src/drawer/drawer-strings.ts` |
| `drawer` | `label` | `Drawer` | `@pdxui/ui/src/drawer/drawer-strings.ts` |
| `dropdown-menu` | `label` | `Menu` | `@pdxui/ui/src/dropdown-menu/dropdown-menu-strings.ts` |
| `edit-drawer` | `cancel` | `Cancel` | `@pdxui/ui/src/edit-drawer/edit-drawer-strings.ts` |
| `edit-drawer` | `edit` | `Edit` | `@pdxui/ui/src/edit-drawer/edit-drawer-strings.ts` |
| `edit-drawer` | `new` | `New` | `@pdxui/ui/src/edit-drawer/edit-drawer-strings.ts` |
| `edit-drawer` | `save` | `Save` | `@pdxui/ui/src/edit-drawer/edit-drawer-strings.ts` |
| `empty-state` | `title` | `No data` | `@pdxui/ui/src/empty-state/empty-state-strings.ts` |
| `entity-grid` | `actions` | `Actions` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `add` | `New` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `bulkDelete` | `Delete` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `confirm` | `Delete` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `confirmMany` | `{count, plural, one {Delete # record?} other {Delete # records?}}` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `confirmOne` | `Delete {label}?` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `delete` | `Delete {label}` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `entity-grid` | `edit` | `Edit {label}` | `@pdxui/ui/src/entity-grid/entity-grid-strings.ts` |
| `error-boundary` | `maxRetries` | `Max retries reached` | `@pdxui/ui/src/error-boundary/error-boundary-strings.ts` |
| `error-boundary` | `message` | `Something went wrong.` | `@pdxui/ui/src/error-boundary/error-boundary-strings.ts` |
| `error-boundary` | `retry` | `Retry` | `@pdxui/ui/src/error-boundary/error-boundary-strings.ts` |
| `fab` | `label` | `Actions` | `@pdxui/ui/src/fab/fab-strings.ts` |
| `field` | `optional` | `(optional)` | `@pdxui/ui/src/shared/field-strings.ts` |
| `field-group` | `edit` | `Edit` | `@pdxui/ui/src/field-group/field-group-strings.ts` |
| `field-group` | `toggle` | `Show or hide section` | `@pdxui/ui/src/field-group/field-group-strings.ts` |
| `field-list` | `add` | `+ Add` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `addItem` | `Add Item` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `cellHint` | `Click to edit` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `done` | `Done` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `edit` | `Edit` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `editItem` | `Edit Item` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `editItemN` | `Edit Item #{n}` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `empty` | `No items` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `field-list` | `remove` | `Remove` | `@pdxui/ui/src/field-list/field-list-strings.ts` |
| `fieldset` | `toggle` | `Show or hide section` | `@pdxui/ui/src/fieldset/fieldset-strings.ts` |
| `file-manager` | `choose` | `Choose` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `closePreview` | `Close preview` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `copied` | `{n, plural, one {# item copied} other {# items copied}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `copy` | `Copy` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `cut` | `Cut` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `delete` | `Delete` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `deleted` | `{n, plural, one {# item deleted} other {# items deleted}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `deleteMessage` | `This cannot be undone.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `deleteTitle` | `{n, plural, one {Delete # item?} other {Delete # items?}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `details` | `Details` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `dropHint` | `Drop files here to upload` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `empty` | `This folder is empty` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `errorConflict` | `That name is already taken.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `errorFailed` | `That did not work. Try again.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `errorForbidden` | `You are not allowed to do that.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `errorInvalid` | `That name cannot be used.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `errorNotFound` | `It is no longer there.` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `folder` | `Folder` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `folders` | `Folders` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `icons` | `Icons` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `label` | `Files` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `modified` | `Modified` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `moved` | `{n, plural, one {# item moved} other {# items moved}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `name` | `Name` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `newFolder` | `New folder` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `newFolderName` | `New folder` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `noMatch` | `Nothing here matches` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `open` | `Open` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `openNewTab` | `Open in a new tab` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `paste` | `Paste` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `preview` | `Preview` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `previewEmpty` | `Select a file to preview it` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `previewNone` | `No preview available` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `rename` | `Rename` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `renameLabel` | `New name for {name}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `root` | `Files` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `search` | `Search in this folder` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `selectedCount` | `{n, plural, one {# selected} other {# selected}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `size` | `Size` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `sortedAscending` | `{column}, sorted ascending` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `sortedDescending` | `{column}, sorted descending` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `toolbar` | `File actions` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `upload` | `Upload` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `uploaded` | `{n, plural, one {# file uploaded} other {# files uploaded}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `uploading` | `{n, plural, one {Uploading # file…} other {Uploading # files…}}` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-manager` | `view` | `View` | `@pdxui/ui/src/file-manager/file-manager-strings.ts` |
| `file-upload` | `drop` | `Drop files here or click to browse` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `dropFolder` | `Drop a folder here or click to browse` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `editApply` | `Apply` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `editCancel` | `Cancel` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `editTitle` | `Edit {name}` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `maxSize` | `Max {size}` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `networkError` | `Network error` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `notAccepted` | `File type not accepted` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `preview` | `Preview` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `previewName` | `Preview {name}` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `rejected` | `{name}: {reason}` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `remove` | `Remove {name}` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `tooLarge` | `File too large (max {size})` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `tooMany` | `Too many files (max {n})` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `unreadable` | `Could not be read` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `file-upload` | `uploadFailed` | `Upload failed ({status})` | `@pdxui/ui/src/file-upload/file-upload-strings.ts` |
| `filter-builder` | `addFilter` | `+ Add Filter` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `cancel` | `Cancel` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `clearAll` | `Clear all` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `delete` | `Delete {name}` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `deleteShort` | `Delete` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `dialog` | `Add filter` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `editFilter` | `Edit filter: {filter}` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `name` | `Filter name` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `overwrite` | `“{name}” already exists. Overwrite it?` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `overwriteYes` | `Overwrite` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `removeFilter` | `Remove filter: {filter}` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `rename` | `Rename {name}` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `renameShort` | `Rename` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `save` | `Save` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `saveAs` | `Save as…` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `saved` | `Saved filters` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `savedEmpty` | `No saved filters` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `savedReload` | `Reload the page to use saved filters` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `filter-builder` | `selectField` | `Select field...` | `@pdxui/ui/src/filter-builder/filter-builder-strings.ts` |
| `form` | `invalid` | `{count, plural, one {# field to fix} other {# fields to fix}}` | `@pdxui/ui/src/form/form-strings.ts` |
| `form` | `unsavedLeave` | `Leave` | `@pdxui/core/src/form/confirm-leave.ts` |
| `form` | `unsavedMessage` | `You have unsaved changes. Leave anyway?` | `@pdxui/core/src/form/confirm-leave.ts` |
| `form` | `unsavedStay` | `Stay` | `@pdxui/core/src/form/confirm-leave.ts` |
| `form` | `unsavedTitle` | `Unsaved changes` | `@pdxui/core/src/form/confirm-leave.ts` |
| `form-actions` | `reset` | `Reset` | `@pdxui/ui/src/form-actions/form-actions-strings.ts` |
| `form-actions` | `submit` | `Submit` | `@pdxui/ui/src/form-actions/form-actions-strings.ts` |
| `form-template` | `list.add` | `+ Add` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.cell` | `{label}, line {n}` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.empty` | `No items yet` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.remove` | `Remove` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `form-template` | `list.removeLine` | `Remove line {n}` | `@pdxui/ui/src/form-template/form-template-strings.ts` |
| `gantt` | `add` | `Add dependency` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `apply` | `Apply` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `baseline` | `Baseline` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `cancel` | `Cancel` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `changeParent` | `Change parent` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `childOf` | `Parent` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `choose` | `Choose a parent` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `chooseEnd` | `Choose a point on another task. Press Escape to cancel.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `close` | `Close` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `complete` | `Mark complete` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `connect` | `Drag between circular points to link tasks, or choose two points.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `create` | `Create` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `critical` | `Critical` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `cycle` | `Cycle in hierarchy` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `deadline` | `After the deadline` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `duplicate` | `These tasks are already linked.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `duration` | `Workdays` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `earlier` | `Move earlier` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `editLink` | `Edit dependency` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `empty` | `No tasks` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `failure` | `Could not load or save changes.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `FF` | `Finish to finish` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `findParent` | `Find parent` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `finish` | `Finish` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `FS` | `Finish to start` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `inspect` | `Task details` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `instructions` | `Select a task to inspect it. Use Alt and the left or right arrow to move one working day.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `invalid` | `Check the calendar, task hierarchy and dependencies.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `invalidOrder` | `Invalid task order` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `label` | `Project schedule` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `lag` | `Lag in workdays` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `later` | `Move later` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `loading` | `Loading` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `milestone` | `Milestone` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `missingParent` | `Unknown parent: {id}` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `missingTask` | `Unknown task` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `name` | `Task name` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `newTask` | `New task` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `outside` | `Outside the working calendar` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `parent` | `New parent` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `predecessor` | `Blocked by a predecessor` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `predecessors` | `Dependencies` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `progress` | `Progress` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `redo` | `Redo` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `rejected` | `Change refused. Check the dates, duration and dependencies.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `remove` | `Remove` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `rename` | `Rename task` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `reorder` | `Reorder` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `resource` | `Resource` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `retry` | `Retry` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `root` | `Top level` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `rowDown` | `Move row down` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `rowHint` | `Drag among siblings or use Up and Down. Click to change parent.` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `rowUp` | `Move row up` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `save` | `Save changes` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `search` | `Find predecessor` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `SF` | `Start to finish` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `short` | `At least one workday is required` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `SS` | `Start to start` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `start` | `Start` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `starts` | `Allowed start` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `subtask` | `Add subtask` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `successor` | `No room for dependent tasks` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `tasks` | `Tasks` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `timeline` | `Working days` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `type` | `Link type` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `undo` | `Undo` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `gantt` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/gantt/gantt-strings.ts` |
| `image` | `close` | `Close` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `counter` | `{current} / {total}` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `download` | `Download` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `image` | `image` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `newTab` | `Open in a new tab` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `next` | `Next image` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `previous` | `Previous image` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `view` | `View {alt}` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `zoom` | `Zoom {alt}` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/image/image-strings.ts` |
| `image` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/image/image-strings.ts` |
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
| `image-editor` | `fontFamily` | `Typeface` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `fontSize` | `Font size` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `free` | `Free` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `gamma` | `Gamma` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `height` | `Height` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `hidden` | `Hidden` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `hue` | `Hue` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `keepRatio` | `Keep the ratio` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `label` | `Image` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `layers` | `Layers` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `line` | `Line` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
| `image-editor` | `locked` | `Locked` | `@pdxui/ui/src/image-editor/image-editor-strings.ts` |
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
| `infinite-scroll` | `end` | `No more data` | `@pdxui/ui/src/infinite-scroll/infinite-scroll-strings.ts` |
| `infinite-scroll` | `loading` | `Loading...` | `@pdxui/ui/src/infinite-scroll/infinite-scroll-strings.ts` |
| `inline-edit` | `cancel` | `Cancel` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `edit` | `Edit {value}` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `empty` | `Click to edit` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `label` | `Edit value` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `no` | `No` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `save` | `Save` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `inline-edit` | `yes` | `Yes` | `@pdxui/ui/src/inline-edit/inline-edit-strings.ts` |
| `input` | `clear` | `Clear` | `@pdxui/ui/src/input/input-strings.ts` |
| `input` | `loading` | `Loading` | `@pdxui/ui/src/input/input-strings.ts` |
| `json-editor` | `addItem` | `＋ Add item` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `apply` | `Apply` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `cancel` | `Cancel` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `edit` | `Edit…` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `empty` | `No items — use "＋ Add item" below.` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `expectList` | `Expected a JSON array.` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `expectObject` | `Expected a JSON object.` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `invalidSource` | `Invalid JSON at line {line}, column {column}.` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `items` | `{n, plural, one {# item} other {# items}}` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `none` | `empty` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `removeItem` | `Remove item {n}` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `set` | `set` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `source` | `JSON source` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `json-editor` | `sourceFailed` | `The source editor could not be opened.` | `@pdxui/ui/src/json-editor/json-editor-strings.ts` |
| `kanban` | `bottom` | `Move to bottom` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `cancelled` | `Move cancelled. {title} is back in {column}.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `count` | `{count}` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `countLimit` | `{count} of {limit}` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `down` | `Move down` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `dropped` | `{title} dropped. {column}, position {position} of {total}.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `empty` | `No cards` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `instructions` | `Press Space or Enter to pick the card up, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel. The Move menu does the same.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `label` | `Board` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `lifted` | `{title} lifted. {column}, position {position} of {total}.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `move` | `Move {title}` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `moved` | `{column}, position {position} of {total}.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `moveTo` | `Move to {column}` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `refused` | `Move refused. {title} is back in {column}.` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `roleDescription` | `movable card` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `top` | `Move to top` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban` | `up` | `Move up` | `@pdxui/ui/src/kanban/kanban-strings.ts` |
| `kanban-tools` | `add` | `Add column` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `close` | `Close column` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `column` | `Column` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `columns` | `Columns` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `earlier` | `Earlier` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `label` | `Board actions` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `later` | `Later` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `rename` | `Rename` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `renameTo` | `New name` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `kanban-tools` | `title` | `Column title` | `@pdxui/ui/src/kanban/kanban-tools-strings.ts` |
| `knowledge-graph` | `all` | `All relationships` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `both` | `Both directions` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `cancel` | `Cancel load` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `clear` | `Clear trace` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `depth` | `Depth` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `edges` | `Links` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `empty` | `No notes to show.` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `error` | `Could not load notes.` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `expand` | `Load neighbours` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `explore` | `Explore a note` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `fit` | `Fit` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `focus` | `Show neighbours` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `hint` | `Select a note to see its connections and sources.` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `incoming` | `Incoming` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `label` | `Knowledge graph` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `larger` | `Zoom in` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `link` | `Link` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `list` | `List` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `loading` | `Loading notes…` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `locate` | `Locate selection` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `map` | `Map` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `more` | `Show more` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `next` | `Next` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `noMatches` | `No matches` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `none` | `No connections` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `noRoute` | `No path in the current data.` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `notes` | `Notes` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `outgoing` | `Outgoing` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `overview` | `Show all` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `partial` | `Partial view` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `path` | `Path` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `pin` | `Trace from here` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `previous` | `Previous` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `provenance` | `Source` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `related` | `Connections` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `retry` | `Try again` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `search` | `Find a note or source` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `similarity` | `Similarity` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `smaller` | `Zoom out` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `source` | `Origin` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph` | `target` | `Choose a destination` | `@pdxui/ui/src/knowledge-graph/knowledge-graph-strings.ts` |
| `knowledge-graph-3d` | `hand` | `Pan` | `@pdxui/ui/src/knowledge-graph-3d/space-strings.ts` |
| `knowledge-graph-3d` | `hint` | `Drag to orbit · Shift to pan · Ctrl/⌘ + wheel or pinch to zoom` | `@pdxui/ui/src/knowledge-graph-3d/space-strings.ts` |
| `knowledge-graph-3d` | `keys` | `Arrows rotate. Alt and drag orbits even in Pan mode. Shift and arrows pan. Plus and minus zoom. Home resets the view. Choose List to browse notes.` | `@pdxui/ui/src/knowledge-graph-3d/space-strings.ts` |
| `knowledge-graph-3d` | `open` | `3D` | `@pdxui/ui/src/knowledge-graph-3d/space-strings.ts` |
| `knowledge-graph-3d` | `unavailable` | `The 3D view is unavailable. Use the list, open the map or try 3D again.` | `@pdxui/ui/src/knowledge-graph-3d/space-strings.ts` |
| `list` | `empty` | `No items` | `@pdxui/ui/src/list/list-strings.ts` |
| `listbox` | `listbox` | `Options` | `@pdxui/ui/src/listbox/listbox-strings.ts` |
| `listbox` | `noResults` | `No options` | `@pdxui/ui/src/listbox/listbox-strings.ts` |
| `listbox` | `search` | `Filter options` | `@pdxui/ui/src/listbox/listbox-strings.ts` |
| `localized-input` | `allLanguages` | `All languages` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `localized-input` | `field` | `{label} ({language})` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `localized-input` | `label` | `Text` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `localized-input` | `language` | `Language: {language}` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `localized-input` | `languages` | `Languages` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `localized-input` | `missing` | `missing` | `@pdxui/ui/src/localized-input/localized-input-strings.ts` |
| `map` | `data` | `Cannot load places.` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `empty` | `No places found.` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `failed` | `Map unavailable. Use the list or try again.` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `fit` | `Fit all` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `hide` | `Hide map` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `in` | `Zoom in` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `loading` | `Loading…` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `map` | `Map` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `next` | `Next` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `out` | `Zoom out` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `places` | `Places` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `previous` | `Previous` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `retry` | `Retry` | `@pdxui/ui/src/map/map-strings.ts` |
| `map` | `show` | `Show map` | `@pdxui/ui/src/map/map-strings.ts` |
| `mention` | `label` | `Mentions` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `loading` | `Loading...` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `noResults` | `No results` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `placeholder` | `Type @ to mention someone` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `mention` | `suggestions` | `{n, plural, one {# suggestion} other {# suggestions}}` | `@pdxui/ui/src/mention/mention-strings.ts` |
| `menubar` | `label` | `Menu` | `@pdxui/ui/src/menubar/menubar-strings.ts` |
| `nav-menu` | `badge` | `{label}, {badge} new` | `@pdxui/ui/src/nav-menu/nav-menu-strings.ts` |
| `nav-menu` | `label` | `Navigation` | `@pdxui/ui/src/nav-menu/nav-menu-strings.ts` |
| `nav-menu` | `noResults` | `No results` | `@pdxui/ui/src/nav-menu/nav-menu-strings.ts` |
| `nav-menu` | `resultsAvailable` | `{n, plural, one {# result available} other {# results available}}` | `@pdxui/ui/src/nav-menu/nav-menu-strings.ts` |
| `navbar` | `mainNav` | `Main navigation` | `@pdxui/ui/src/navbar/navbar-strings.ts` |
| `navbar` | `toggle` | `Toggle menu` | `@pdxui/ui/src/navbar/navbar-strings.ts` |
| `notification-center` | `all` | `All` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `arrived` | `New notification: {title}` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `bellUnread` | `Notifications, {n} unread` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `empty` | `No notifications` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `emptyUnread` | `No unread notifications` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `filter` | `Show` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `label` | `Notifications` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `loading` | `Loading…` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `markAll` | `Mark all as read` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `remove` | `Remove {title}` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `today` | `Today` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `unread` | `Unread` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `notification-center` | `yesterday` | `Yesterday` | `@pdxui/ui/src/notification-center/notification-center-strings.ts` |
| `number-input` | `caretHint` | `The arrow keys change the digit before the cursor` | `@pdxui/ui/src/number-input/number-input-strings.ts` |
| `number-input` | `decrease` | `Decrease` | `@pdxui/ui/src/number-input/number-input-strings.ts` |
| `number-input` | `increase` | `Increase` | `@pdxui/ui/src/number-input/number-input-strings.ts` |
| `number-input` | `negative` | `Negative` | `@pdxui/ui/src/number-input/number-input-strings.ts` |
| `org-chart` | `add` | `Add report` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `cancel` | `Cancel` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `chart` | `Chart` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `collapse` | `Collapse` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `create` | `Create` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `empty` | `No people` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `expand` | `Expand` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `export` | `Export CSV` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `failed` | `Could not load or save the directory.` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `fit` | `Fit to view` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `horizontal` | `Horizontal` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `inspect` | `Select` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `invalid` | `Check the IDs and reporting lines. Include all managers in the loaded rows.` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `label` | `Organization chart` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `larger` | `Zoom in` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `loading` | `Loading` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `locate` | `Locate selection` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `manager` | `Manager` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `more` | `Load more` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `move` | `Move` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `moveHere` | `Move here` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `moving` | `Select a new manager for` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `name` | `Name` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `newRoot` | `Add root` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `none` | `No matches` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `outline` | `Outline` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `pan` | `Pan` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `panHint` | `Pan (hold Space and drag)` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `redo` | `Redo` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `refused` | `This change is not allowed.` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `reports` | `Direct reports` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `retry` | `Retry` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `role` | `Role` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `root` | `Move to root` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `save` | `Save changes` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `search` | `Find a colleague` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `smaller` | `Zoom out` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `undo` | `Undo` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `org-chart` | `vertical` | `Vertical` | `@pdxui/ui/src/org-chart/org-strings.ts` |
| `otp-input` | `digit` | `Digit {n} of {total}` | `@pdxui/ui/src/otp-input/otp-input-strings.ts` |
| `otp-input` | `label` | `Verification code` | `@pdxui/ui/src/otp-input/otp-input-strings.ts` |
| `otp-input` | `maskedLabel` | `PIN` | `@pdxui/ui/src/otp-input/otp-input-strings.ts` |
| `overlay` | `close` | `Close` | `@pdxui/ui/src/overlay/overlay-strings.ts` |
| `overlay` | `ok` | `OK` | `@pdxui/ui/src/overlay/overlay-strings.ts` |
| `page-header` | `breadcrumb` | `Breadcrumb` | `@pdxui/ui/src/page-header/page-header-strings.ts` |
| `pagination` | `all` | `All` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `first` | `First page` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `label` | `Pagination` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `last` | `Last page` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `next` | `Next page` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `none` | `0 of 0` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `page` | `Page {n}` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `pageSize` | `Rows per page` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `previous` | `Previous page` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `pagination` | `range` | `{from}–{to} of {total}` | `@pdxui/ui/src/pagination/pagination-strings.ts` |
| `password-input` | `fair` | `Fair` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `password-input` | `good` | `Good` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `password-input` | `hide` | `Hide password` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `password-input` | `show` | `Show password` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `password-input` | `strong` | `Strong` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `password-input` | `weak` | `Weak` | `@pdxui/ui/src/password-input/password-input-strings.ts` |
| `pdf-viewer` | `apply` | `Apply` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `cancel` | `Cancel` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `closeFind` | `Close find` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `date` | `Date` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `download` | `Download` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `error` | `The document could not be opened.` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fieldInstructions` | `Arrow keys move the field; with Shift, further. Alt with the arrow keys resizes it. Delete removes it.` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fieldName` | `{kind}, page {page}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fieldOf` | `Field {n} of {count}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fields` | `Signature fields` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fieldsCount` | `Fields: {count}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `filled` | `filled in` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `find` | `Find in document` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `findNext` | `Next match` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `findPrevious` | `Previous match` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `finish` | `Finish` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fitPage` | `Fit page` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `fitWidth` | `Fit width` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `initials` | `Initials` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `initialsTitle` | `Your initials` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `isRequired` | `required` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `label` | `PDF document` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `match` | `{n} of {count}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `movableField` | `movable field` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `next` | `Next page` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `nextField` | `Next field` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `noMatches` | `No matches` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `of` | `of {n}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `outline` | `Outline` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `page` | `Page {n} of {count}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `pageNumber` | `Page number` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `panel` | `Side panel` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `preparingPrint` | `Preparing to print…` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `previous` | `Previous page` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `previousField` | `Previous field` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `print` | `Print` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `printError` | `The document could not be printed.` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `readyToFinish` | `Every required field is filled in` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `removeField` | `Remove field` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `required` | `Required` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `requiredLeft` | `Required fields left: {n}` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `rotate` | `Rotate clockwise` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `signature` | `Signature` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `signatureTitle` | `Your signature` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `signing` | `Signing` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `text` | `Text` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `thumbnails` | `Thumbnails` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `toolbar` | `Document tools` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `zoom` | `Zoom` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `zoomIn` | `Zoom in` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pdf-viewer` | `zoomOut` | `Zoom out` | `@pdxui/ui/src/pdf-viewer/pdf-viewer-strings.ts` |
| `pivot-grid` | `add` | `Add measure` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `asc` | `Sort ascending` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `avg` | `Average` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `clearColumn` | `Clear column filters` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `clearGroup` | `Clear group filter` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `clearGroups` | `Clear group filters` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `clearSort` | `Clear sorting` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `close` | `Close details` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `columns` | `Columns` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `copy` | `Copy value` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `count` | `Count` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `desc` | `Sort descending` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `detail` | `Contributing records` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `earlier` | `Move earlier` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `editFilter` | `Filter` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `empty` | `No records` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `export` | `Export CSV` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `failure` | `Could not load the report.` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `fields` | `Arrange fields` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `filters` | `Filters` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `freeze` | `Freeze column` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `group` | `Filter groups by` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `hide` | `Hide column` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `keep` | `Keep only` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `label` | `Pivot table` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `loaded` | `Loaded` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `loading` | `Loading` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `max` | `Maximum` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `measures` | `Measures` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `menu` | `Column menu for` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `min` | `Minimum` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `range` | `Copy selection` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `remove` | `Remove measure` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `removeSort` | `Remove sort` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `reset` | `Reset these two columns` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `resetAll` | `Reset column widths` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `resize` | `Drag to resize. Double-click to reset. On the heading use Alt + Left, Right or Home.` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `retry` | `Retry` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `rows` | `Rows` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `search` | `Search` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `showAll` | `Show all columns` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `sort` | `Sort by` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `sum` | `Sum` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `thenAsc` | `Then sort ascending` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `thenDesc` | `Then sort descending` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `toColumn` | `Move to columns` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `toRow` | `Move to rows` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `total` | `Total` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `unfreeze` | `Unfreeze column` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `pivot-grid` | `view` | `View records` | `@pdxui/ui/src/pivot-grid/pivot-grid-strings.ts` |
| `popconfirm` | `cancel` | `Cancel` | `@pdxui/ui/src/popconfirm/popconfirm-strings.ts` |
| `popconfirm` | `confirm` | `Confirm` | `@pdxui/ui/src/popconfirm/popconfirm-strings.ts` |
| `popconfirm` | `title` | `Are you sure?` | `@pdxui/ui/src/popconfirm/popconfirm-strings.ts` |
| `popover` | `label` | `Popover` | `@pdxui/ui/src/popover/popover-strings.ts` |
| `progress` | `label` | `Progress` | `@pdxui/ui/src/progress/progress-strings.ts` |
| `qr-code` | `invalid` | `Cannot encode this QR code` | `@pdxui/ui/src/qr-code/qr-code-strings.ts` |
| `qr-code` | `label` | `QR code` | `@pdxui/ui/src/qr-code/qr-code-strings.ts` |
| `rating` | `label` | `Rating` | `@pdxui/ui/src/rating/rating-strings.ts` |
| `recurrence-editor` | `customRule` | `Custom rule` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `endsAfter` | `After` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `endsOn` | `On` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `every` | `Every` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `everyDay` | `Every day` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `everyMonth` | `Every month` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `everyWeek` | `Every week` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `everyYear` | `Every year` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `label` | `Repeat` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `monthlyOn` | `On` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `nth1` | `first` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `nth2` | `second` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `nth3` | `third` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `nth4` | `fourth` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `nthLast` | `last` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `onDays` | `On` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `onLastMonthDay` | `The last day` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `onMonthDay` | `Day {day}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `onNthWeekday` | `The {nth} {weekday}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `repeatEnds` | `Ends` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `repeatNever` | `Never` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `repeats` | `Repeats` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `repeatUntil` | `End repeat` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryCount` | `{rule}, {n, plural, one {once} other {# times}}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryCustom` | `Custom rule` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryDaily` | `{n, plural, one {Every day} other {Every # days}}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryMonthly` | `{n, plural, one {Every month} other {Every # months}}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryNone` | `Does not repeat` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryOnDays` | `{rule} on {days}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryOnLastMonthDay` | `{rule} on the last day` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryOnMonthDay` | `{rule} on day {day}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryOnNthWeekday` | `{rule} on the {nth} {weekday}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryUntil` | `{rule}, until {date}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryWeekly` | `{n, plural, one {Every week} other {Every # weeks}}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `summaryYearly` | `{n, plural, one {Every year} other {Every # years}}` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `times` | `Times` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `unitDays` | `days` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `unitMonths` | `months` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `unitWeeks` | `weeks` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `recurrence-editor` | `unitYears` | `years` | `@pdxui/ui/src/recurrence-editor/recurrence-editor-strings.ts` |
| `relation-picker` | `add` | `Add selected` | `@pdxui/ui/src/relation-picker/relation-picker-strings.ts` |
| `relation-picker` | `selected` | `{n} selected` | `@pdxui/ui/src/relation-picker/relation-picker-strings.ts` |
| `rich-text` | `addColumnAfter` | `Insert column after` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `addColumnBefore` | `Insert column before` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `addRowAfter` | `Insert row below` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `addRowBefore` | `Insert row above` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `align` | `Text alignment` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `alignCenter` | `Align center` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `alignFull` | `Align full` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `alignLeft` | `Align left` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `alignRight` | `Align right` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `altRequired` | `Describe the image, or mark it decorative` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `apply` | `Apply` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `bold` | `Bold` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `bulletList` | `Bullet list` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `cancel` | `Cancel` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `cancelUpload` | `Cancel upload` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `cellAboveBelow` | `Cell above or below` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `cellBackground` | `Cell background` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `clearCells` | `Clear selected cells` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `clearFormatting` | `Clear formatting` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `closeFind` | `Close` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `code` | `Code` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `codeblock` | `Code block` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `codeLanguage` | `Code language` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorAccent` | `Accent` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorDanger` | `Danger` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorInfo` | `Info` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorMuted` | `Muted` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorPrimary` | `Primary` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorSuccess` | `Success` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `colorWarning` | `Warning` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `customColor` | `Custom color` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `deleteColumn` | `Delete column` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `deleteRow` | `Delete row` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `deleteTable` | `Delete table` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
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
| `rich-text` | `find` | `Find` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `findCount` | `{current} of {total}` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `findNext` | `Next match` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `findPrevious` | `Previous match` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `findReplace` | `Find and replace` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontFamily` | `Font` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontFamilyDefault` | `Default` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontFamilyHeading` | `Heading` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontFamilyMono` | `Monospace` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontSize` | `Font size` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontSizeLarge` | `Large` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontSizeNormal` | `Normal` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fontSizeSmall` | `Small` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `fullscreen` | `Full screen` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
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
| `rich-text` | `groupBlocks` | `Blocks` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `groupEditing` | `Editing` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `groupLists` | `Lists` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `groupText` | `Text` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `hardBreak` | `Line break` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading` | `Heading` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading1` | `Heading 1` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading2` | `Heading 2` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading3` | `Heading 3` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading4` | `Heading 4` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading5` | `Heading 5` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `heading6` | `Heading 6` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `highlight` | `Highlight` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `highlightColor` | `Highlight color` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `hr` | `Horizontal rule` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `image` | `Insert image` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageAlt` | `Alt text` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageBrowse` | `Browse` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageDecorative` | `Decorative (no alt text)` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageDrop` | `or drop an image here` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageFile` | `Image file` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageFileRequired` | `Choose an image file` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageFromUrl` | `From URL` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageTooLarge` | `{name} is larger than {size} and was not inserted` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageUpload` | `Upload` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageUploadFailed` | `Could not upload {name}: {reason}` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageUploading` | `Uploading {name}` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageUrl` | `Image URL` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `imageWidth` | `Width (px)` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `indent` | `Increase indent` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `insert` | `Insert` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `insertSymbol` | `Special characters` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `insertTable` | `Insert table` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `insertVariable` | `Insert variable` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `invalidUrl` | `Enter a valid address` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `invalidWidth` | `Enter a width in whole pixels` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `italic` | `Italic` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `label` | `Rich text editor` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `latinAe` | `Latin small letter ae` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinCapital` | `Latin capital letter {letter} with {mark}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinOe` | `Latin small ligature oe` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinSharpS` | `Latin small letter sharp s` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `latinSmall` | `Latin small letter {letter} with {mark}` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `limitReached` | `Character limit reached: {max}` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `lineHeight` | `Line height` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `lineHeightDefault` | `Default` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `lineHeightLoose` | `Loose` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `lineHeightNormal` | `Normal` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `lineHeightTight` | `Tight` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `link` | `Link` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `linkNewTab` | `Open in a new tab` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `linkText` | `Text` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `linkUrl` | `Link URL` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `list` | `List` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listCircle` | `Circle` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listDisc` | `Disc` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listSquare` | `Square` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listStartAt` | `Start at…` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listStartInvalid` | `Enter a whole number from 1.` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listStartNumber` | `Start number` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `listStyle` | `List style` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `markAcute` | `acute` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCaron` | `caron` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCedilla` | `cedilla` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markCircumflex` | `circumflex` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markDiaeresis` | `diaeresis` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markGrave` | `grave` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markRing` | `ring above` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markStroke` | `stroke` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `markTilde` | `tilde` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `matchCase` | `Match case` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `mergeCells` | `Merge cells` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `more` | `More` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `nextCell` | `Next cell` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `noResults` | `No results` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `orderedList` | `Ordered list` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `outdent` | `Decrease indent` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `paragraph` | `Paragraph` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `pasteText` | `Paste as plain text` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `plainText` | `Plain text` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `previousCell` | `Previous cell` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `print` | `Print` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `quote` | `Blockquote` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `recentSymbols` | `Recently used` | `@pdxui/ui/src/rich-text/symbol-strings.ts` |
| `rich-text` | `redo` | `Redo` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `removeColor` | `Remove color` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `removeImage` | `Remove image` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `removeLink` | `Remove link` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `removeVideo` | `Remove video` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `replace` | `Replace` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `replaceAll` | `Replace all` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `replaceWith` | `Replace with` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `selectAll` | `Select all` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `selectCells` | `Select cells` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `shortcuts` | `Keyboard shortcuts` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `source` | `View HTML source` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `sourceEditor` | `HTML source` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `splitCell` | `Split cell` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `strike` | `Strikethrough` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `subscript` | `Subscript` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `suggestionClose` | `Close suggestions` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `suggestionInsert` | `Insert suggestion` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `suggestionNext` | `Next suggestion` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `suggestionPrevious` | `Previous suggestion` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `superscript` | `Superscript` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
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
| `rich-text` | `table` | `Table` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `tableSize` | `{rows} × {cols}` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `taskList` | `Task list` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `textColor` | `Text color` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `toggleHeaderColumn` | `Header column` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `toggleHeaderRow` | `Header row` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `toggleReplace` | `Toggle replace` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `toolbar` | `Text formatting` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `underline` | `Underline` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `undo` | `Undo` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `undoInputRule` | `Undo automatic formatting` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `variables` | `Variables` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `video` | `Insert video` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `videoTitle` | `{provider} video` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `videoUnsupported` | `Enter a YouTube or Vimeo link` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `videoUrl` | `Video URL` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `rich-text` | `wholeWord` | `Whole word` | `@pdxui/ui/src/rich-text/rich-text-strings.ts` |
| `router` | `backHome` | `← Back to home` | `@pdxui/router/src/outlet.ts` |
| `router` | `error` | `Error {code}` | `@pdxui/router/src/outlet.ts` |
| `router` | `loaderFailed` | `This page could not load its data` | `@pdxui/router/src/outlet.ts` |
| `router` | `loadFailed` | `Failed to load page: {message}` | `@pdxui/router/src/outlet.ts` |
| `router` | `loading` | `Loading...` | `@pdxui/router/src/outlet.ts` |
| `router` | `notFound` | `Page not found` | `@pdxui/router/src/outlet.ts` |
| `router` | `retry` | `Try again` | `@pdxui/router/src/outlet.ts` |
| `scheduler` | `agenda` | `Agenda` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `allDay` | `All day` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `applyTo` | `Apply to` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `cancel` | `Cancel` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `cancelled` | `Move cancelled. {title} is back.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `created` | `{title} created` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `createInstructions` | `Shift and the arrow keys select empty slots, Enter creates an event over them, and Escape cancels.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `day` | `Day` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `dayName` | `{date}, {count, plural, =0 {no events} one {# event} other {# events}}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `daysView` | `{count} days` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `delete` | `Delete` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `deleted` | `{title} deleted` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `editEvent` | `Edit event` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `endBeforeStart` | `The end must come after the start.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `endColumn` | `End` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `endDate` | `End date` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `endsField` | `Ends` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `endTime` | `End time` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `eventName` | `{title}, {when}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `eventNameTimeFirst` | `{time} {title}, {when}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `export` | `Export` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `exportCsv` | `CSV (.csv)` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `exportIcs` | `iCalendar (.ics)` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `exportXlsx` | `Excel (.xlsx)` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `instructions` | `Press Space to pick the event up, the arrow keys to move it, Shift and the arrow keys to move its end, Alt, Shift and the arrow keys to move its start, Space or Enter to drop it, and Escape to cancel.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `label` | `Scheduler` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `lifted` | `{title} lifted. {when}.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `menu` | `Change {title}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `month` | `Month` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `more` | `+{count} more` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `moreName` | `{count, plural, one {# more event} other {# more events}}, {date}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `moved` | `{title} moved` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `moveItem` | `Move` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `newEvent` | `New event` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `next` | `Next period` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `noEvents` | `No events in this period` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `notesField` | `Notes` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `overlapRefused` | `{title} not changed: it would overlap {count, plural, one {# event} other {# events}}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `picked` | `{title} picked up. Choose the slot to move it to, or press Escape.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `pickedResize` | `{title} picked up. Choose the slot it should end in, or press Escape.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `previous` | `Previous period` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `print` | `Print` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `refused` | `{title} not changed` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `resized` | `{title} resized` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `resizeItem` | `Resize` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `resource` | `Resource` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `save` | `Save` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `saved` | `{title} saved` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `selectCancelled` | `Selection cancelled.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `selected` | `{when} selected.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `startColumn` | `Start` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `startDate` | `Start date` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `startsField` | `Starts` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `startTime` | `Start time` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `thisOccurrence` | `This occurrence` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `time` | `Time` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `timeline` | `Timeline` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `titleField` | `Title` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `titleRequired` | `Give the event a title.` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `today` | `Today` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `toolbar` | `Calendar` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `viewMenu` | `View: {view}` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `views` | `View` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `week` | `Week` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `wholeSeries` | `The whole series` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `scheduler` | `year` | `Year` | `@pdxui/ui/src/scheduler/scheduler-strings.ts` |
| `search-input` | `clear` | `Clear search` | `@pdxui/ui/src/search-input/search-input-strings.ts` |
| `search-input` | `placeholder` | `Search...` | `@pdxui/ui/src/search-input/search-input-strings.ts` |
| `search-input` | `searching` | `Searching` | `@pdxui/ui/src/search-input/search-input-strings.ts` |
| `select` | `clear` | `Clear` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `create` | `Create "{query}"` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `listbox` | `Options` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `loading` | `Loading` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `noResults` | `No results` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `optionsAvailable` | `{n, plural, one {# option available} other {# options available}}` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `remove` | `Remove {label}` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `search` | `Search...` | `@pdxui/ui/src/select/select-strings.ts` |
| `select` | `selected` | `{n} selected` | `@pdxui/ui/src/select/select-strings.ts` |
| `share` | `cancelled` | `Sharing cancelled` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `copied` | `Copied` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `copy` | `Copy link` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `email` | `Email` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `failed` | `Copy the link manually.` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `invalid` | `Invalid link` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `label` | `Share this page` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `native` | `Share` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `shared` | `Sent to share sheet` | `@pdxui/ui/src/share/share-strings.ts` |
| `share` | `unavailable` | `Sharing unavailable. Copy the link below.` | `@pdxui/ui/src/share/share-strings.ts` |
| `shared` | `addCondition` | `+ Add condition` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `and` | `AND` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `apply` | `Apply` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `clear` | `Clear` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `columns` | `Columns` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `date` | `Date...` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `from` | `From…` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `loading` | `Loading…` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `noMatches` | `No matches` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `or` | `OR` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `removeCondition` | `- Remove condition` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `search` | `Search…` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `select` | `Select…` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `selectAll` | `Select all` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `to` | `To…` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `shared` | `value` | `Value...` | `@pdxui/ui/src/shared/shared-strings.ts` |
| `sidebar` | `label` | `Sidebar` | `@pdxui/ui/src/sidebar/sidebar-strings.ts` |
| `signature-pad` | `clear` | `Clear` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `cleared` | `Signature cleared` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `draw` | `Draw` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `empty` | `{label}, empty` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `label` | `Signature` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `placeholder` | `Sign here` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `signed` | `{label}, signed` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `type` | `Type` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `typeLabel` | `Type your name` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `signature-pad` | `undo` | `Undo` | `@pdxui/ui/src/signature-pad/signature-pad-strings.ts` |
| `slider` | `maximum` | `Maximum` | `@pdxui/ui/src/slider/slider-strings.ts` |
| `slider` | `maximumOf` | `{label}, maximum` | `@pdxui/ui/src/slider/slider-strings.ts` |
| `slider` | `minimum` | `Minimum` | `@pdxui/ui/src/slider/slider-strings.ts` |
| `slider` | `minimumOf` | `{label}, minimum` | `@pdxui/ui/src/slider/slider-strings.ts` |
| `slider` | `value` | `Value` | `@pdxui/ui/src/slider/slider-strings.ts` |
| `sortable-list` | `cancelled` | `Reorder cancelled.` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `draggable` | `draggable` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `dropped` | `{label} dropped.` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `instructions` | `Press Space or Enter to lift the item, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel.` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `lifted` | `{label} lifted.` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `position` | `Position {position} of {total}.` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sortable-list` | `reorder` | `Reorder {label}` | `@pdxui/ui/src/sortable-list/sortable-list-strings.ts` |
| `sparkline` | `empty` | `No data` | `@pdxui/ui/src/chart/sparkline-strings.ts` |
| `sparkline` | `separator` | `, ` | `@pdxui/ui/src/chart/sparkline-strings.ts` |
| `sparkline` | `summary` | `Trend: {values}, last {last}` | `@pdxui/ui/src/chart/sparkline-strings.ts` |
| `sparkline` | `summaryLong` | `Trend of {n} values from {first} to {last}, low {min}, high {max}` | `@pdxui/ui/src/chart/sparkline-strings.ts` |
| `speech-button` | `cancel` | `Cancel dictation` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `cancelled` | `Dictation cancelled` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `changed` | `Field changed. No text inserted.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `complete` | `Dictation complete` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `denied` | `Microphone access denied. You can still type.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `failed` | `Dictation failed. Try again or type instead.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `inserted` | `Text inserted` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `limit` | `The result exceeds the character limit.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `listening` | `Listening…` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `silent` | `No speech detected. Try again.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `start` | `Dictate` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `stop` | `Finish` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `stopping` | `Finishing…` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `unavailable` | `Choose an editable text field first.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `speech-button` | `unsupported` | `Dictation unavailable. Type instead.` | `@pdxui/ui/src/speech-button/speech-strings.ts` |
| `spinner` | `loading` | `Loading` | `@pdxui/ui/src/spinner/spinner-strings.ts` |
| `split-button` | `menu` | `More actions` | `@pdxui/ui/src/split-button/split-button-strings.ts` |
| `splitter` | `label` | `Resize panels` | `@pdxui/ui/src/splitter/splitter-strings.ts` |
| `switch` | `label` | `Toggle` | `@pdxui/ui/src/switch-toggle/switch-strings.ts` |
| `tabs` | `add` | `Add tab` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tabs` | `close` | `Close` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tabs` | `closeAfter` | `Close tabs after this one` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tabs` | `closeOthers` | `Close other tabs` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tabs` | `more` | `More tabs` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tabs` | `moved` | `{label}, position {position} of {total}.` | `@pdxui/ui/src/tabs/tabs-strings.ts` |
| `tag-input` | `add` | `Add tag` | `@pdxui/ui/src/tag-input/tag-input-strings.ts` |
| `tag-input` | `added` | `{tag} added` | `@pdxui/ui/src/tag-input/tag-input-strings.ts` |
| `tag-input` | `label` | `Tag input` | `@pdxui/ui/src/tag-input/tag-input-strings.ts` |
| `tag-input` | `remove` | `Remove {tag}` | `@pdxui/ui/src/tag-input/tag-input-strings.ts` |
| `tag-input` | `removed` | `{tag} removed` | `@pdxui/ui/src/tag-input/tag-input-strings.ts` |
| `textarea` | `words` | `{count, plural, one {# word} other {# words}}` | `@pdxui/ui/src/textarea/textarea-strings.ts` |
| `time-picker` | `apply` | `Apply` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `back` | `Back` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `cancel` | `Cancel` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `choose` | `Choose a time` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `decrement` | `Decrement` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `empty` | `No time` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `hour` | `Hour` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `increment` | `Increment` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `label` | `Time picker` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `minute` | `Minute` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `period` | `AM/PM` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `time-picker` | `second` | `Second` | `@pdxui/ui/src/time-picker/time-picker-strings.ts` |
| `timeline` | `error` | `error` | `@pdxui/ui/src/timeline/timeline-strings.ts` |
| `timeline` | `info` | `info` | `@pdxui/ui/src/timeline/timeline-strings.ts` |
| `timeline` | `pending` | `In progress...` | `@pdxui/ui/src/timeline/timeline-strings.ts` |
| `timeline` | `success` | `success` | `@pdxui/ui/src/timeline/timeline-strings.ts` |
| `timeline` | `warning` | `warning` | `@pdxui/ui/src/timeline/timeline-strings.ts` |
| `toast` | `dismiss` | `Dismiss` | `@pdxui/ui/src/toast/toast-strings.ts` |
| `toolbar` | `label` | `Toolbar` | `@pdxui/ui/src/toolbar/toolbar-strings.ts` |
| `transfer` | `label` | `Transfer` | `@pdxui/ui/src/transfer/transfer-strings.ts` |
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
| `tree-select` | `clear` | `Clear` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `collapse` | `Collapse {label}` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `expand` | `Expand {label}` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `noData` | `No data` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `noMatch` | `No match` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `placeholder` | `Select...` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `tree-select` | `search` | `Search...` | `@pdxui/ui/src/tree-select/tree-select-strings.ts` |
| `validation` | `email` | `Invalid email address` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `integer` | `Must be a whole number` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `max` | `Maximum value is {max}` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `maxLength` | `Maximum {max} characters` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `min` | `Minimum value is {min}` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `minLength` | `Minimum {min} characters` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `pattern` | `Invalid format` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `required` | `This field is required` | `@pdxui/core/src/form/validators.ts` |
| `validation` | `url` | `Invalid URL` | `@pdxui/core/src/form/validators.ts` |
| `video-editor` | `cancel` | `Cancel export` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `end` | `End (s)` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `export` | `Export selection` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `failed` | `Export failed. Try again.` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `in` | `Mark in` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `invalid` | `Choose a start before the end, within the video.` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `larger` | `Zoom in` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `live` | `Trimming requires a video with a known duration.` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `load` | `Load timeline` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `move` | `Move selection with arrows, hold Shift for whole seconds` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `out` | `Mark out` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `preview` | `Play selection` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `ready` | `File ready.` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `redo` | `Redo` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `reset` | `Reset` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `samples` | `Frame preview unavailable. You can still trim by time.` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `select` | `Select range` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `selection` | `Selection` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `smaller` | `Zoom out` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `start` | `Start (s)` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `undo` | `Undo` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-editor` | `working` | `Preparing file…` | `@pdxui/ui/src/video-editor/editor-strings.ts` |
| `video-player` | `blocked` | `Playback was interrupted. Press Play to retry.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `captions` | `Captions` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `captionsKey` | `CC` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `decode` | `Cannot open this video. Check the file or retry.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `embedded` | `Playback was blocked. Press Play in the embedded player.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `expand` | `Full screen` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `finished` | `Playback finished.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `fullscreen` | `Full screen unavailable.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `interval` | `Invalid video interval.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `label` | `Video` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `loading` | `Loading video…` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `metadata` | `Wait for video metadata.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `mute` | `Mute` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `pause` | `Pause` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `play` | `Play` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `retry` | `Retry` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `seek` | `Seek` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `source` | `Choose a supported video source.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `speed` | `Playback speed` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `timeline` | `Timeline unavailable. Use the seek bar to continue.` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `transcript` | `Transcript` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `unmute` | `Unmute` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `video-player` | `volume` | `Volume` | `@pdxui/ui/src/video-player/video-strings.ts` |
| `wizard` | `back` | `Back` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `complete` | `Complete` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `navigation` | `Wizard navigation` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `next` | `Next` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `stepAnnounce` | `Step {current} of {total}: {label}` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `stepOf` | `Step {current} of {total}` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `wizard` | `steps` | `Wizard steps` | `@pdxui/ui/src/wizard/wizard-strings.ts` |
| `workflow` | `cancel` | `Cancelled` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `cancelled` | `Cancelled` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `completed` | `Completed` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `empty` | `Choose a workflow.` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `fail` | `Attempt failed` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `failed` | `Failed` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `fit` | `Fit` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `history` | `Event history` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `invalid` | `Check the workflow steps and event order.` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `label` | `Workflow` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `larger` | `Zoom in` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `latest` | `Live` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `loadError` | `Could not load history.` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `loading` | `Loading history…` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `locate` | `Current step` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `next` | `Next event` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `partial` | `Provide the complete run in execution order.` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `previous` | `Previous event` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `retry` | `Retry` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `retryLoad` | `Try again` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `running` | `In progress` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `smaller` | `Zoom out` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `transition` | `Transition` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow` | `visits` | `Visits` | `@pdxui/ui/src/workflow/workflow-strings.ts` |
| `workflow-editor` | `addDecision` | `Add decision` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `addStep` | `Add step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `back` | `Back one step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `blank` | `Start with a step or decision.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `both` | `Port` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `cancel` | `Cancel run` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `cancelled` | `Run cancelled` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `choice-label` | `Name each outcome of this decision.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `choices` | `Outcomes` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `clear` | `Clear selection` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `completed` | `Path complete` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `connect` | `Connect the ports by dragging, or activate two ports in sequence.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `decision` | `Decision` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `direction` | `Replace the connection with a one-way arrow.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `duplicate-choice` | `Use a distinct outcome name.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `end` | `This step ends the path.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `entry` | `Choose one starting step by connecting the other steps.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `fail` | `Mark failed` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `failed` | `Step failed` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `frame-transition` | `Connect steps instead of frames.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `help` | `Select a step to edit it or add its next step.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `hidden-step` | `Make the step visible.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `hidden-transition` | `Make the connection visible.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `input` | `Input` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `invalid` | `Could not open this workflow.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `issues` | `Needs attention` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `label` | `Workflow editor` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `leave` | `Back to editing` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `multiple` | `Multiple steps selected` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `name` | `Step name` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `newDecision` | `Decision` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `newStep` | `New step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `next` | `Continue` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `no-exit` | `Add a path to an end step.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `noSelection` | `Choose a step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `outcome` | `Outcome` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `output` | `Output` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `publish` | `Publish` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `refused` | `This change is protected.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `remove` | `Remove step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `reset` | `Restart` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `retry` | `Retry` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `running` | `Choose an outcome` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `save` | `Save draft` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `selection` | `Selected step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `simulate` | `Try path` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `step` | `Step` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `step-label` | `Name this step.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `unlink` | `Remove connection` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `unreachable` | `Connect this step to the main path.` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
| `workflow-editor` | `valid` | `Ready to publish` | `@pdxui/ui/src/workflow-editor/workflow-editor-strings.ts` |
