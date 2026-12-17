// The English defaults of 'color-picker', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `area` is the colour area's value text, `dialog` the popup's name.
registerComponentStrings('color-picker', {
    clear: 'Clear color', color: 'Color', presets: 'Color presets',
    hex: 'Hex color', hue: 'Hue', opacity: 'Opacity', pick: 'Pick color',
    area: 'Saturation {s}%, brightness {v}%, {color}', dialog: 'Color picker',
});
