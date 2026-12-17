// The English defaults of 'carousel', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `label` names the region; `slide` names each slide; the rotation control's two states.
registerComponentStrings('carousel', {
    next: 'Next slide', previous: 'Previous slide', goToSlide: 'Go to slide {n}',
    label: 'Carousel', slide: '{n} of {total}',
    stopRotation: 'Stop slide rotation', startRotation: 'Start slide rotation',
});
