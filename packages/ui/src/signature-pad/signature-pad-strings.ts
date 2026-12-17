// The English defaults of 'signature-pad', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `empty` / `signed` name the drawing surface with its state, `{label}` being the field's name;
// `draw` / `type` are the two ways to sign, `type` the one a keyboard reaches; `cleared` is announced.
registerComponentStrings('signature-pad', {
    label: 'Signature', placeholder: 'Sign here', empty: '{label}, empty', signed: '{label}, signed',
    draw: 'Draw', type: 'Type', typeLabel: 'Type your name', clear: 'Clear', undo: 'Undo',
    cleared: 'Signature cleared',
});
