// The English defaults of 'bulk-actions', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `selected` is the count's text; a locale pluralises it with an ICU block:
// `{count, plural, one {# selezionato} other {# selezionati}}`.
// The result of an action's `run` (#1917): its summary, a failed item, and the retry.
registerComponentStrings('bulk-actions', {
    label: 'Bulk actions', clearSelection: 'Clear selection', selected: '{count} selected',
    succeeded: '{count} succeeded', failed: '{count} failed', failedItem: '{id}: {reason}', retryFailed: 'Retry failed',
});
