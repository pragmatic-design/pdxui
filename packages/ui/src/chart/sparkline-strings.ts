// The English defaults of 'sparkline', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The sparkline's text alternative. A short series is read out; a long one is
// summarised. The separator is a string too: with a decimal comma, "4,1, 4,3" reads badly.
registerComponentStrings('sparkline', {
    summary: 'Trend: {values}, last {last}',
    summaryLong: 'Trend of {n} values from {first} to {last}, low {min}, high {max}',
    separator: ', ',
    empty: 'No data',
});
