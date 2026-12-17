// The English defaults of 'localized-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `field` names one culture's field, `{label}` the field's and `{language}` the culture's own name;
// `missing` follows a culture's name, in its tab, while it has no text.
// `language` names the flag layout's prefix, the menu of the cultures; `{language}` is the active one's name.
// `allLanguages` names the `expandable` button that opens every culture in a dialog.
registerComponentStrings('localized-input', { label: 'Text', languages: 'Languages', field: '{label} ({language})', missing: 'missing', language: 'Language: {language}', allLanguages: 'All languages' });
