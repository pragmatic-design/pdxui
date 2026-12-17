// The English defaults of 'slider', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `minimumOf` / `maximumOf` name the range thumbs of a labelled slider.
registerComponentStrings('slider', { minimum: 'Minimum', maximum: 'Maximum', value: 'Value', minimumOf: '{label}, minimum', maximumOf: '{label}, maximum' });
