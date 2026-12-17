// The English defaults of 'alert-dialog', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// Names and button texts here rather than as prop defaults, which no locale could reach. The
// prop still wins when it is set; these are what the component says when it is not.
// `typeToConfirm` holds the text to type as `{text}`: the component renders it in <strong>, so the
// sentence is split around the placeholder, never concatenated. The confirm service,
// `dialog.confirm()`, reads these same keys.
registerComponentStrings('alert-dialog', { confirm: 'Confirm', cancel: 'Cancel', title: 'Are you sure?', typeToConfirm: 'Type {text} to confirm:' });
