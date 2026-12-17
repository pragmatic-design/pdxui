// The English defaults of 'tag-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `added` / `removed` are announced politely as tags come and go.
registerComponentStrings('tag-input', { label: 'Tag input', add: 'Add tag', remove: 'Remove {tag}', added: '{tag} added', removed: '{tag} removed' });
