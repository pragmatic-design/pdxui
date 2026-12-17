// The English defaults of 'error-boundary', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('error-boundary', { retry: 'Retry', maxRetries: 'Max retries reached', message: 'Something went wrong.' });
