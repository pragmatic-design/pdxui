// The English defaults of 'image', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The zoom / lightbox trigger's name, `{alt}` the image's alt, else `image`; `close` is the
// lightbox dialog's close button. The rest is the lightbox's (#1612): a gallery's previous and
// next buttons and its counter, `{current}` of `{total}`; the toolbar's zoom, download and
// new-tab controls.
registerComponentStrings('image', {
    view: 'View {alt}', zoom: 'Zoom {alt}', image: 'image', close: 'Close',
    previous: 'Previous image', next: 'Next image', counter: '{current} / {total}',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', download: 'Download', newTab: 'Open in a new tab',
});
