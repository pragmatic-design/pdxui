// The English defaults of 'data-error', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The error state of a data component (#1916), in the empty state's place when a load failed:
// pdx-list, pdx-chart, pdx-entity-grid, pdx-kanban and pdx-scheduler (shared/data-error.ts).
registerComponentStrings('data-error', { title: 'The data could not be loaded.', retry: 'Retry' });
